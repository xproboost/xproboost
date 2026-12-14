import { applyDiscordButtonOverridesToRows, applyTelegramButtonOverridesToKeyboard, getPublishedButtonOverrides, getPublishedCommandOverrides } from "./bot-ui-config.ts";

function fakeClient(platform: string, publishedConfig: Record<string, unknown>) {
  return {
    from(table: string) {
      if (table !== "bot_ui_configurations") throw new Error("Unexpected table");
      return {
        select(_columns: string) {
          return {
            eq(_column: string, value: string) {
              return {
                async maybeSingle() {
                  return value === platform ? { data: { published_config: publishedConfig }, error: null } : { data: null, error: null };
                },
              };
            },
          };
        },
      };
    },
  };
}

Deno.test("published Telegram buttons accept only existing callback actions", async () => {
  const client = fakeClient("telegram", { buttons: [
    { id: "menu_help", label: "مساعدة مخصصة", enabled: true, order: 4 },
    { id: "admin_panel", label: "إدارة مخصصة", enabled: false, order: 9 },
    { id: "arbitrary_callback", label: "غير مسموح", enabled: true },
    { id: "menu_chat", label: "x".repeat(65), enabled: true },
  ] });
  const result = await getPublishedButtonOverrides(client, "telegram");
  if (result.size !== 2 || result.get("menu_help")?.label !== "مساعدة مخصصة" || result.get("admin_panel")?.enabled !== false) {
    throw new Error("Telegram allowlist or validation failed");
  }
  if (result.has("arbitrary_callback") || result.has("menu_chat")) throw new Error("Unsafe Telegram action was accepted");
  if (result.get("menu_help")?.order !== 4 || result.get("admin_panel")?.order !== 9) throw new Error("Validated button order was not preserved");
});

Deno.test("published Discord commands accept only allowlisted commands", async () => {
  const client = fakeClient("discord", { commands: [
    { id: "menu", description: "قائمة مخصصة", enabled: true },
    { id: "help", description: "مساعدة", enabled: false },
    { id: "setup", description: "إعداد خطير", enabled: false },
  ] });
  const result = await getPublishedCommandOverrides(client, "discord");
  if (result.size !== 2 || result.get("menu")?.description !== "قائمة مخصصة" || result.get("help")?.enabled !== false) {
    throw new Error("Discord allowlist or validation failed");
  }
  if (result.has("setup")) throw new Error("Non-configurable Discord command was accepted");
});

Deno.test("missing or unavailable published configuration falls back safely", async () => {
  const client = {
    from() {
      return { select() { return { eq() { return { async maybeSingle() { return { data: null, error: { message: "offline" } }; } }; } }; } };
    },
  };
  const buttons = await getPublishedButtonOverrides(client, "telegram");
  const commands = await getPublishedCommandOverrides(client, "discord");
  if (buttons.size !== 0 || commands.size !== 0) throw new Error("Unavailable config must return empty overrides");
});

Deno.test("published button ordering rejects non-integer order values", async () => {
  const client = fakeClient("telegram", { buttons: [
    { id: "menu_help", label: "مساعدة", enabled: true, order: "first" },
  ] });
  const result = await getPublishedButtonOverrides(client, "telegram");
  if (result.get("menu_help")?.order !== undefined) throw new Error("Non-integer button order must be ignored");
});


Deno.test("Telegram menu applies labels, visibility, and order without changing callback identities", () => {
  const keyboard = { inline_keyboard: [[
    { callback_data: "menu_help", text: "Help" },
    { callback_data: "menu_chat", text: "Chat" },
  ], [
    { callback_data: "menu_services", text: "Services" },
  ]] };
  const overrides = new Map([
    ["menu_help", { id: "menu_help", label: "المساعدة", enabled: true, order: 2 }],
    ["menu_chat", { id: "menu_chat", label: "الدعم", enabled: false, order: 3 }],
    ["menu_services", { id: "menu_services", label: "الخدمات", enabled: true, order: 1 }],
  ]);
  const result = applyTelegramButtonOverridesToKeyboard(keyboard, overrides);
  const ids = result.inline_keyboard.flat().map((item) => item.callback_data);
  if (ids.join(",") !== "menu_services,menu_help") throw new Error("Telegram menu order or visibility was not applied");
  if (result.inline_keyboard.flat()[1].text !== "المساعدة") throw new Error("Telegram label override was not applied");
});

Deno.test("Discord menu reorders registered action rows and preserves external link rows", () => {
  const rows = [
    { components: [{ custom_id: "xpb_help", label: "Help" }] },
    { components: [{ custom_id: "xpb_catalog", label: "Catalog" }] },
    { components: [{ url: "https://example.com", label: "Website" }] },
  ];
  const overrides = new Map([
    ["xpb_help", { id: "xpb_help", label: "المساعدة", enabled: true, order: 2 }],
    ["xpb_catalog", { id: "xpb_catalog", label: "الكتالوج", enabled: true, order: 1 }],
  ]);
  const result = applyDiscordButtonOverridesToRows(rows, overrides);
  const first = result[0].components[0];
  if (first.custom_id !== "xpb_catalog" || first.label !== "الكتالوج") throw new Error("Discord action row order or label was not applied");
  if (result[2].components[0].url !== "https://example.com") throw new Error("External link row must remain intact");
});

Deno.test("Discord menu hides disabled registered buttons", () => {
  const rows = [
    { components: [{ custom_id: "xpb_help", label: "Help" }] },
    { components: [{ custom_id: "xpb_catalog", label: "Catalog" }] },
  ];
  const overrides = new Map([
    ["xpb_help", { id: "xpb_help", label: "Help", enabled: false, order: 1 }],
    ["xpb_catalog", { id: "xpb_catalog", label: "Catalog", enabled: true, order: 2 }],
  ]);
  const result = applyDiscordButtonOverridesToRows(rows, overrides);
  if (result.length !== 1 || result[0].components[0].custom_id !== "xpb_catalog") throw new Error("Disabled Discord button remained visible");
});
