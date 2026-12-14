import { getPublishedButtonOverrides, getPublishedCommandOverrides } from "./bot-ui-config.ts";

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
