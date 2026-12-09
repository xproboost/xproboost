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
