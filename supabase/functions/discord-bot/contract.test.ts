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
