const source = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("every literal button custom ID has a matching interaction handler", () => {
  const buttonIds = new Set(
    [...source.matchAll(/button\([^,\n]*,\s*["'](xpb_[A-Za-z0-9_:-]+)["']/g)].map((match) => match[1]),
  );
  const exactHandlers = new Set(
    [...source.matchAll(/customId\s*===?\s*["'](xpb_[A-Za-z0-9_:-]+)["']/g)].map((match) => match[1]),
  );
  const prefixHandlers = [
    ...source.matchAll(/customId\.startsWith\(["'](xpb_[A-Za-z0-9_:-]+)["']\)/g),
  ].map((match) => match[1]);
  const unhandled = [...buttonIds].filter((id) =>
    !exactHandlers.has(id) && !prefixHandlers.some((prefix) => id.startsWith(prefix))
  );
  if (unhandled.length) throw new Error("Buttons without handlers: " + unhandled.join(", "));
});

Deno.test("legacy production slash commands remain registered and routed", () => {
  const requiredStart = source.indexOf("const required: DiscordCommand[]");
  const requiredEnd = source.indexOf("];", requiredStart);
  if (requiredStart < 0 || requiredEnd < 0) throw new Error("Required command registry not found");
  const required = new Set(
    [...source.slice(requiredStart, requiredEnd).matchAll(/name:\s*["']([a-z-]+)["']/g)].map((match) => match[1]),
  );
  const legacyCommands = ["audit", "catalog", "help", "menu", "preferences", "publish", "setup", "workspace"];
  const missing = legacyCommands.filter((name) => !required.has(name));
  if (missing.length) throw new Error("Legacy commands removed from registry: " + missing.join(", "));
  const switchStart = source.indexOf("switch (interaction.data.name)");
  const routes = new Set(
    [...source.slice(switchStart).matchAll(/case\s*["']([a-z-]+)["']/g)].map((match) => match[1]),
  );
  const unrouted = [...required].filter((name) => !routes.has(name));
  if (unrouted.length) throw new Error("Registered commands without routes: " + unrouted.join(", "));
});

Deno.test("new help topics, health, and support actions are actually routed", () => {
  for (const id of ["xpb_help_orders", "xpb_help_account", "xpb_help_safety", "xpb_admin_health"]) {
    if (!source.includes(id)) throw new Error("Missing button: " + id);
  }
  for (const name of ["support", "health", "organize"]) {
    if (!source.includes('name: "' + name + '"') || !source.includes('case "' + name + '"')) {
      throw new Error("Missing command registration or route: " + name);
    }
  }
});

Deno.test("Discord catalog and service selectors have safe paginated navigation", () => {
  for (const marker of [
    'async function getCatalogMessage(locale: "ar" | "en" = "ar", requestedPage = 0)',
    'async function getGameMessage(gameId: string, locale: "ar" | "en" = "ar", requestedPage = 0)',
    'range(requestedPage * pageSize, (requestedPage + 1) * pageSize - 1)',
    'customId.startsWith("xpb_catalog_page:")',
    'customId.startsWith("xpb_game_services_page:")',
    'customId.startsWith("xpb_catalog_refresh:")',
    'customId.startsWith("xpb_game_services_refresh:")',
    '"xpb_catalog_refresh:" + page',
    '"xpb_game_services_refresh:" + gameId + ":" + page',
    'return getCatalogMessage(locale, page)',
    'return getGameMessage(gameId, locale, page)',
  ]) {
    if (!source.includes(marker)) throw new Error("Missing Discord pagination contract: " + marker);
  }
});

Deno.test("Discord admin overview reports channel types and ticket metrics with quick-action navigation", () => {
  const start = source.indexOf("async function runAdminOverview");
  const end = source.indexOf("\nasync function runChannelPermissionAction", start);
  const block = source.slice(start, end);
  for (const marker of [
    'if (!isSnowflake(guildId))',
    'const textChannels = countType(0)',
    'const voiceChannels = countType(2) + countType(13)',
    'const categories = countType(4)',
    'const announcementChannels = countType(5)',
    'const forumChannels = countType(15)',
    '⭐ تذاكر الأولوية',
    '"xpb_admin_health"',
    '"xpb_admin_moderation"',
    '"xpb_admin_overview"',
  ]) {
    if (!block.includes(marker)) throw new Error("Missing admin overview control or metric: " + marker);
  }
});

Deno.test("Discord admin overview errors retain safe retry and admin navigation", () => {
  const start = source.indexOf("async function runAdminOverview");
  const end = source.indexOf("\nasync function runChannelPermissionAction", start);
  const block = source.slice(start, end);
  if (!block.includes('components: [row(button("🔄 إعادة المحاولة", "xpb_admin_overview", 1), button("↩️ لوحة الإدارة", "xpb_admin"))]')) {
    throw new Error("Admin overview failure path must retain retry and admin navigation");
  }
});

Deno.test("moderation cancel action is protected by server management permission", () => {
  const marker = 'if (customId === "xpb_mod_cancel")';
  const start = source.indexOf(marker);
  const end = source.indexOf("\n      if (customId.startsWith(\"xpb_mod_timeout10:\")", start);
  if (start < 0 || end < 0) throw new Error("Moderation cancel route not found");
  const route = source.slice(start, end);
  if (!route.includes("hasServerManagementPermission(interaction)")) {
    throw new Error("Moderation cancel route must enforce admin authorization");
  }
  if (!route.includes("غير مصرح لك بالوصول إلى أدوات إدارة الأعضاء")) {
    throw new Error("Moderation cancel route must reject unauthorized users");
  }
});

Deno.test("Discord ticket access is bound to the interaction guild", () => {
  const start = source.indexOf("async function getTicketAccess");
  const end = source.indexOf("\nasync function runToggleTicketPriority", start);
  if (start < 0 || end < 0) throw new Error("Ticket access function not found");
  const block = source.slice(start, end);
  if (!block.includes('String(channel.guild_id ?? "") !== guildId')) {
    throw new Error("Ticket actions must reject channels from another server");
  }
  if (!block.includes('String(interaction.guild_id ?? "")')) {
    throw new Error("Ticket access must derive the expected server from the interaction");
  }
});
