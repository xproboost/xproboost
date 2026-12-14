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
    [...source.slice(requiredStart, requiredEnd).matchAll(/^\s{4}\{ type: 1, name:\s*["']([a-z-]+)["']/gm)].map((match) => match[1]),
  );
  const legacyCommands = ["admin", "announce", "audit", "catalog", "help", "link", "menu", "order", "orders", "preferences", "publish", "referral", "search", "setup", "stats", "unban", "vip", "workspace"];
  const missing = legacyCommands.filter((name) => !required.has(name));
  if (missing.length) throw new Error("Legacy commands removed from registry: " + missing.join(", "));
  const switchStart = source.indexOf("switch (interaction.data.name)");
  const routes = new Set(
    [...source.slice(switchStart).matchAll(/case\s*["']([a-z-]+)["']/g)].map((match) => match[1]),
  );
  const unrouted = [...required].filter((name) => !routes.has(name));
  if (unrouted.length) throw new Error("Registered commands without routes: " + unrouted.join(", "));
});

Deno.test("legacy /ticket alias remains routed and existing Discord commands are preserved", () => {
  if (!source.includes('case "support":\n      case "ticket":')) {
    throw new Error("Legacy /ticket alias must continue to use the support ticket flow");
  }
  const syncStart = source.indexOf("async function syncDiscordCommands");
  const syncEnd = source.indexOf("\nfunction ", syncStart);
  const syncBlock = source.slice(syncStart, syncEnd < 0 ? undefined : syncEnd);
  if (!syncBlock.includes("dedupeDiscordCommandDefinitions(current.map(toCommandDefinition))")) {
    throw new Error("Discord command sync must begin with existing commands, not replace them with a reduced list");
  }
  if (!syncBlock.includes("commands.push(command)")) {
    throw new Error("New required commands should be added without dropping legacy commands");
  }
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

Deno.test("setup cancellation is protected by server management permission", () => {
  const marker = 'if (customId === "xpb_setup_cancel")';
  const start = source.indexOf(marker);
  const end = source.indexOf('if (customId === "xpb_setup_confirm")', start);
  if (start < 0 || end < 0) throw new Error("Setup cancellation route not found");
  const route = source.slice(start, end);
  if (!route.includes("hasServerManagementPermission(interaction)")) {
    throw new Error("Setup cancellation must require server management permission");
  }
  if (!route.includes("!interaction.guild_id")) {
    throw new Error("Setup cancellation must require a guild context");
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

Deno.test("Discord support ticket creation reuses one open ticket and stops on ambiguous duplicates", () => {
  const start = source.indexOf("async function runCreateSupportTicket");
  const end = source.indexOf("\nasync function getTicketAccess", start);
  if (start < 0 || end < 0) throw new Error("Support ticket creation handler not found");
  const handler = source.slice(start, end);
  for (const marker of [
    "const ownedOpenTickets = channels.filter",
    "if (ownedOpenTickets.length > 1)",
    "const existing = ownedOpenTickets[0]",
    "if (existing)",
    '"xproboost-ticket:"',
  ]) {
    if (!handler.includes(marker)) throw new Error("Ticket duplicate protection missing: " + marker);
  }
  if (!handler.includes("return;")) throw new Error("Ambiguous duplicate tickets must stop creation");
});

Deno.test("Discord ticket close and reopen preserve unrelated permission overwrites", () => {
  const closeStart = source.indexOf("async function runCloseSupportTicket");
  const reopenStart = source.indexOf("async function runReopenSupportTicket");
  const afterClose = source.indexOf("\nfunction interactionMessage", closeStart);
  if (closeStart < 0 || reopenStart < 0 || afterClose < 0) {
    throw new Error("Ticket close/reopen handlers not found");
  }
  const closeHandler = source.slice(closeStart, afterClose);
  const reopenHandler = source.slice(reopenStart, closeStart);
  for (const [name, handler] of [["close", closeHandler], ["reopen", reopenHandler]] as const) {
    if (!handler.includes("access.channel.permission_overwrites.map((item: any) => ({ ...item }))")) {
      throw new Error(name + " must preserve existing channel permission overwrites");
    }
    if (!handler.includes("findIndex((item: any) => String(item.id) === access.ownerId && Number(item.type) === 1)")) {
      throw new Error(name + " must update only the ticket owner's member overwrite");
    }
  }
  if (!closeHandler.includes("!access.isOwner && !access.isSupport")) {
    throw new Error("Only the ticket owner or support staff may close a ticket");
  }
  if (!reopenHandler.includes("if (!access.isSupport)")) {
    throw new Error("Only support staff may reopen a ticket");
  }
});

Deno.test("Discord ticket priority controls require support staff and an open ticket", () => {
  const start = source.indexOf("async function runToggleTicketPriority");
  const end = source.indexOf("\nasync function runReopenSupportTicket", start);
  if (start < 0 || end < 0) throw new Error("Ticket priority handler not found");
  const handler = source.slice(start, end);
  if (!handler.includes("if (!access.isSupport)")) throw new Error("Priority must be staff-only");
  if (!handler.includes("if (access.isClosed)")) throw new Error("Closed tickets must not be reprioritized");
});

Deno.test("Discord channel lock and unlock actions reject channels from another guild", () => {
  const start = source.indexOf("async function runChannelPermissionAction");
  const end = source.indexOf("\nasync function runModerationAction", start);
  if (start < 0 || end < 0) throw new Error("Channel permission action handler not found");
  const handler = source.slice(start, end);
  if (!handler.includes('String(channel.guild_id ?? "") !== guildId')) {
    throw new Error("Channel permission changes must be bound to the interaction server");
  }
  if (!handler.includes('String(interaction.guild_id ?? "")')) {
    throw new Error("Expected guild must come from the signed interaction context");
  }
});

Deno.test("server setup reuses existing resources without renaming them", () => {
  const roleStart = source.indexOf("async function ensureRole");
  const categoryStart = source.indexOf("async function ensureCategory");
  const channelStart = source.indexOf("async function ensureChannel");
  const setupStart = source.indexOf("async function provisionServer");
  const onboardingStart = source.indexOf("type OnboardingOption");
  if ([roleStart, categoryStart, channelStart, setupStart, onboardingStart].some((value) => value < 0)) {
    throw new Error("Server setup resource handlers not found");
  }
  const role = source.slice(roleStart, categoryStart);
  const category = source.slice(categoryStart, source.indexOf("function hasPermissionBit", categoryStart));
  const channel = source.slice(channelStart, source.indexOf("async function provisionServer", channelStart));
  const setup = source.slice(setupStart, onboardingStart);
  for (const [name, block] of [["role", role], ["category", category], ["channel", channel]] as const) {
    if (/discordApi\([^\n]*,\s*"PATCH"[^\n]*\{\s*name:/.test(block)) {
      throw new Error("Existing " + name + " names must never be changed by setup");
    }
  }
  if (setup.includes("normalizeLegacyServerNames(")) {
    throw new Error("Provisioning must not invoke legacy resource renaming");
  }
});

Deno.test("Discord setup cannot call the removed legacy resource renamer", () => {
  if (source.includes("normalizeLegacyServerNames")) {
    throw new Error("Existing Discord role and channel renaming helper must remain removed");
  }
  const setupStart = source.indexOf("async function provisionServer");
  const setupEnd = source.indexOf("\nasync function runServerSetup", setupStart);
  if (setupStart < 0 || setupEnd < 0) throw new Error("Server provisioning flow not found");
  const setup = source.slice(setupStart, setupEnd);
  if (setup.includes('discordApi("/channels/" +') && setup.includes('"PATCH", { name:')) {
    throw new Error("Server setup must not rename existing channels");
  }
  if (setup.includes('"/roles/" +') && setup.includes('"PATCH", { name:')) {
    throw new Error("Server setup must not rename existing roles");
  }
});

Deno.test("server setup status messages accurately describe non-destructive behavior", () => {
  const start = source.indexOf("async function runServerSetup");
  const end = source.indexOf("\nfunction interactionMessage", start);
  if (start < 0 || end < 0) throw new Error("Server setup handler not found");
  const handler = source.slice(start, end);
  if (!handler.includes("دون حذفها أو إعادة تسميتها أو تعديل صلاحياتها")) {
    throw new Error("Successful setup must not claim existing resources were renamed");
  }
  if (!handler.includes("لم تُعدّل أسماء أو صلاحيات العناصر الموجودة")) {
    throw new Error("Setup failure message must accurately describe preserved existing resources");
  }
  if (handler.includes("توحيد أسماء العناصر") || handler.includes("قد تكون أسماء بعض العناصر")) {
    throw new Error("Setup status must not imply that existing resource names may be changed");
  }
});

Deno.test("Discord API helper retries only explicit short rate limits", () => {
  const start = source.indexOf("async function discordApi(");
  const end = source.indexOf("\nasync function ensureRole", start);
  if (start < 0 || end < 0) throw new Error("Discord API helper not found");
  const helper = source.slice(start, end);
  for (const marker of [
    "const maxRateLimitRetries = 2",
    "response.status === 429",
    "payload?.retry_after",
    'response.headers.get("retry-after")',
    "delayMs <= 5000",
    "await new Promise((resolve) => setTimeout(resolve, delayMs))",
    "attempt < maxRateLimitRetries",
    "never replay ambiguous network errors or 5xx writes",
  ]) {
    if (!helper.includes(marker)) throw new Error("Discord API resilience contract missing: " + marker);
  }
  if (helper.includes("response.status >= 500 && attempt")) {
    throw new Error("Discord 5xx responses must not be blindly retried");
  }
});

Deno.test("Discord health diagnostics recognize every supported admin command", () => {
  const start = source.indexOf("async function runBotHealthCheck");
  const end = source.indexOf("\nasync function runAdminOverview", start);
  if (start < 0 || end < 0) throw new Error("Bot health handler not found");
  const handler = source.slice(start, end);
  const handledStart = handler.indexOf("const handled = new Set(");
  const expectedStart = handler.indexOf("const expected = [");
  if (handledStart < 0 || expectedStart < 0) throw new Error("Health command diagnostics registry not found");
  const handled = handler.slice(handledStart, handler.indexOf(");", handledStart));
  const expected = handler.slice(expectedStart, handler.indexOf("];", expectedStart));
  if (!handled.includes('"organize"')) throw new Error("/organize must not be reported as unhandled");
  if (!expected.includes('"organize"')) throw new Error("/organize must be included in required command checks");
  if (!source.includes('case "organize"')) throw new Error("/organize command route is missing");
});

Deno.test("Discord bot health uses inherited everyone and administrator permissions", () => {
  const start = source.indexOf("async function runBotHealthCheck");
  const end = source.indexOf("\nasync function runAdminOverview", start);
  if (start < 0 || end < 0) throw new Error("Bot health handler not found");
  const handler = source.slice(start, end);
  for (const marker of [
    'String(role.id) === guildId',
    "const effectiveRoles =",
    "const rawPermissionBits = effectiveRoles.reduce(",
    "const hasAdministrator = (rawPermissionBits & 8n) !== 0n",
    'String(guild.owner_id ?? "") === String(botUser.id)',
    "(1n << 53n) - 1n",
  ]) {
    if (!handler.includes(marker)) throw new Error("Effective Discord permission calculation missing: " + marker);
  }
  if (!handler.includes("const topRole = botRoles.sort(")) {
    throw new Error("Role hierarchy must continue to use assignable bot roles, not @everyone");
  }
});



Deno.test("canonical production Discord bot registers and routes the support slash command", () => {
  const requiredStart = source.indexOf("const required: DiscordCommand[]");
  const requiredEnd = source.indexOf("];", requiredStart);
  if (requiredStart < 0 || requiredEnd < 0) throw new Error("Canonical Discord command registry not found");
  const required = source.slice(requiredStart, requiredEnd);
  if (!required.includes('name: "support"')) throw new Error("Canonical /support command is not registered");
  if (!source.includes('case "support":')) throw new Error("Canonical /support command has no interaction route");
});


Deno.test("Discord support tickets grant access to both existing staff roles", () => {
  const start = source.indexOf("async function runCreateSupportTicket");
  const end = source.indexOf("\nasync function getTicketAccess", start);
  if (start < 0 || end < 0) throw new Error("Support ticket creation handler not found");
  const handler = source.slice(start, end);
  if (!handler.includes("const supportRoles = roles.filter")) {
    throw new Error("Ticket creation must collect every matching support role");
  }
  for (const roleName of ["Xpro Support | الدعم", "Xpro Staff | الإدارة"]) {
    if (!handler.includes(roleName)) throw new Error("Missing ticket access role: " + roleName);
  }
  if (!handler.includes("...supportRoles.map((role: any) => ({")) {
    throw new Error("Every matching staff role must receive a channel overwrite");
  }
  if (handler.includes("String(role.permissions ??")) {
    throw new Error("Known support roles must not be excluded because of unrelated server permissions");
  }
});


Deno.test("Discord dynamic component custom IDs stay within the 100-character platform limit", () => {
  const snowflake = "18446744073709551615";
  const uuid = "ffffffff-ffff-4fff-bfff-ffffffffffff";
  const dynamicIds = [
    "xpb_catalog_page:" + "999999",
    "xpb_catalog_refresh:" + "999999",
    "xpb_game_services_page:" + uuid + ":" + "999999",
    "xpb_game_services_refresh:" + uuid + ":" + "999999",
    "xpb_mod_timeout10:" + snowflake,
    "xpb_mod_kick:" + snowflake,
    "xpb_mod_ban:" + snowflake,
    "xpb_mod_execute:" + "timeout10" + ":" + snowflake,
    "xpb_role_assign_user:" + snowflake,
    "xpb_role_action:" + "assign" + ":" + snowflake + ":" + snowflake,
  ];
  const tooLong = dynamicIds.filter((id) => id.length > 100);
  if (tooLong.length) throw new Error("Discord component custom_id exceeds 100 characters: " + tooLong.join(", "));
  for (const prefix of [
    'customId.startsWith("xpb_catalog_page:")',
    'customId.startsWith("xpb_catalog_refresh:")',
    'customId.startsWith("xpb_game_services_page:")',
    'customId.startsWith("xpb_game_services_refresh:")',
    'customId.startsWith("xpb_mod_timeout10:")',
    'customId.startsWith("xpb_mod_kick:")',
    'customId.startsWith("xpb_mod_ban:")',
    'customId.startsWith("xpb_mod_execute:")',
    'customId.startsWith("xpb_role_assign_user:")',
    'customId.startsWith("xpb_role_action:")',
  ]) {
    if (!source.includes(prefix)) throw new Error("Missing dynamic component handler: " + prefix);
  }
});

Deno.test("Discord ticket duplicate guard is explicit about its non-atomic limitation", () => {
  const start = source.indexOf("async function runCreateSupportTicket");
  const end = source.indexOf("\nasync function getTicketAccess", start);
  if (start < 0 || end < 0) throw new Error("Support ticket creation handler not found");
  const handler = source.slice(start, end);
  if (!handler.includes("const ownedOpenTickets = channels.filter")) {
    throw new Error("Ticket creation must inspect existing owner-tagged channels");
  }
  if (!handler.includes("if (ownedOpenTickets.length > 1)")) {
    throw new Error("Ambiguous existing tickets must stop another ticket from being created");
  }
  if (handler.includes("new Map(") || handler.includes("inFlightTicket") || handler.includes("ticketCreationLock")) {
    throw new Error("Process-local locks are not an acceptable cross-instance ticket idempotency mechanism");
  }
});


Deno.test("Discord ticket ownership parser distinguishes open, priority, and closed tickets", () => {
  const ownerId = "18446744073709551615";
  const isOwnedOpenTicket = (topic: string) =>
    /^xproboost-ticket:([0-9]{17,20})(?::[0-9]+)?(?::priority)?$/.exec(topic)?.[1] === ownerId;
  const validOpenTopics = [
    "xproboost-ticket:" + ownerId,
    "xproboost-ticket:" + ownerId + ":0",
    "xproboost-ticket:" + ownerId + ":0:priority",
  ];
  for (const topic of validOpenTopics) {
    if (!isOwnedOpenTicket(topic)) throw new Error("Expected an open ticket to be recognized: " + topic);
  }
  const closedTopic = "xproboost-ticket-closed:" + ownerId + ":1730000000000";
  if (isOwnedOpenTicket(closedTopic)) throw new Error("Closed tickets must not block opening a new support ticket");
  if (isOwnedOpenTicket("xproboost-ticket:12345")) throw new Error("Malformed owner IDs must not match a ticket");
  const otherOwnerTopic = "xproboost-ticket:123456789012345678";
  if (isOwnedOpenTicket(otherOwnerTopic)) throw new Error("A different member's ticket must not match this owner");
});

Deno.test("closing and reopening a priority ticket preserves its priority marker", () => {
  const ownerId = "18446744073709551615";
  const timestamp = "1796846400000";
  const closedPriorityTopic = "xproboost-ticket-closed:" + ownerId + ":" + timestamp + ":priority";
  const closedNormalTopic = "xproboost-ticket-closed:" + ownerId + ":" + timestamp;
  const parser = /^xproboost-ticket(-closed)?:([0-9]{17,20})(?::([0-9]+))?(?::(priority))?$/;
  const priorityMatch = parser.exec(closedPriorityTopic);
  const normalMatch = parser.exec(closedNormalTopic);
  if (priorityMatch?.[1] !== "-closed" || priorityMatch?.[4] !== "priority") {
    throw new Error("Closed priority tickets must retain their priority marker");
  }
  if (normalMatch?.[1] !== "-closed" || normalMatch?.[4] !== undefined) {
    throw new Error("Closed normal tickets must not gain a priority marker");
  }
  if (!source.includes('topic: "xproboost-ticket-closed:" + access.ownerId + ":" + Date.now() + (access.isPriority ? ":priority" : "")')) {
    throw new Error("Close handler must persist priority state");
  }
  if (!source.includes('topic: "xproboost-ticket:" + access.ownerId + ":0" + (access.isPriority ? ":priority" : "")')) {
    throw new Error("Reopen handler must restore priority state");
  }
});

Deno.test("reopening a priority ticket preserves its priority marker", () => {
  const ownerId = "18446744073709551615";
  const buildReopenedTopic = (isPriority: boolean) =>
    "xproboost-ticket:" + ownerId + ":0" + (isPriority ? ":priority" : "");
  const priorityTopic = buildReopenedTopic(true);
  const normalTopic = buildReopenedTopic(false);
  const priorityMatch = /^xproboost-ticket(-closed)?:([0-9]{17,20})(?::([0-9]+))?(?::(priority))?$/.exec(priorityTopic);
  const normalMatch = /^xproboost-ticket(-closed)?:([0-9]{17,20})(?::([0-9]+))?(?::(priority))?$/.exec(normalTopic);
  if (priorityMatch?.[4] !== "priority") throw new Error("Reopening must preserve the priority marker");
  if (normalMatch?.[4] !== undefined) throw new Error("Normal tickets must not gain a priority marker");
  if (!source.includes('topic: "xproboost-ticket:" + access.ownerId + ":0" + (access.isPriority ? ":priority" : "")')) {
    throw new Error("Reopen handler must persist the existing priority state");
  }
});

Deno.test("Discord generated moderation and role component IDs fit the 100-character limit", () => {
  const snowflake = "18446744073709551615";
  const ids = [
    "xpb_mod_timeout10:" + snowflake,
    "xpb_mod_kick:" + snowflake,
    "xpb_mod_ban:" + snowflake,
    "xpb_mod_execute:timeout10:" + snowflake,
    "xpb_mod_execute:kick:" + snowflake,
    "xpb_mod_execute:ban:" + snowflake,
    "xpb_role_assign_user:" + snowflake,
    "xpb_role_action:assign:" + snowflake + ":" + snowflake,
    "xpb_role_action:remove:" + snowflake + ":" + snowflake,
  ];
  const tooLong = ids.filter((id) => id.length > 100);
  if (tooLong.length) throw new Error("Generated Discord custom_id exceeds 100 characters: " + tooLong.join(", "));
  for (const marker of [
    '"xpb_mod_timeout10:" + userId',
    '"xpb_mod_kick:" + userId',
    '"xpb_mod_ban:" + userId',
    '"xpb_mod_execute:" + action + ":" + userId',
    '"xpb_role_assign_user:" + String(communityRole.id)',
    '"xpb_role_action:assign:" + roleId + ":" + selectedValue',
    '"xpb_role_action:remove:" + roleId + ":" + selectedValue',
  ]) {
    if (!source.includes(marker)) throw new Error("Missing generated component ID path: " + marker);
  }
});


Deno.test("restored admin slash commands are registered and routed", () => {
  const requiredStart = source.indexOf("const required: DiscordCommand[]");
  const requiredEnd = source.indexOf("];", requiredStart);
  const registry = source.slice(requiredStart, requiredEnd);
  const switchStart = source.indexOf("switch (interaction.data.name)");
  const routes = source.slice(switchStart);
  for (const name of ["admin", "stats", "vip", "unban", "announce"]) {
    if (!registry.includes('name: "' + name + '"')) throw new Error("Missing command registration: " + name);
    if (!routes.includes('case "' + name + '"')) throw new Error("Missing command route: " + name);
  }
  for (const marker of [
    'default_member_permissions: "268435456"',
    'default_member_permissions: "4"',
    'default_member_permissions: "32"',
    'hasPermission(interaction, 268435456n)',
    'hasPermission(interaction, 4n)',
    'allowed_mentions: { parse: [] }',
  ]) {
    if (!source.includes(marker)) throw new Error("Missing security contract: " + marker);
  }
});

Deno.test("VIP management refuses ambiguous, managed, or elevated roles", () => {
  const start = source.indexOf("async function runVipRoleAction");
  const end = source.indexOf("\nasync function runUnbanMember", start);
  const block = source.slice(start, end);
  for (const marker of [
    'matches.length !== 1',
    'role.managed',
    '(8n | 16n | 32n | 4n | 268435456n | 536870912n)',
    'runRoleMembershipAction(interaction, action, String(role.id), userId)',
  ]) {
    if (!block.includes(marker)) throw new Error("VIP safety check missing: " + marker);
  }
});

Deno.test("announcement publishing disables all mention parsing and targets the private staff-updates channel", () => {
  const start = source.indexOf("async function runAnnouncement");
  const end = source.indexOf("\nfunction adminMenu", start);
  const block = source.slice(start, end);
  for (const marker of [
    'normalizeDiscordResourceName(channel.name) === "staffupdates"',
    'allowed_mentions: { parse: [] }',
    '"/channels/" + String(target.id) + "/messages"',
    '.slice(0, 1800)',
  ]) {
    if (!block.includes(marker)) throw new Error("Announcement safety check missing: " + marker);
  }
});


Deno.test("server setup configures the native welcome channel only when none is already set", () => {
  const start = source.indexOf("async function ensureWelcomeSystemChannel");
  const end = source.indexOf("\nasync function runServerSetup", start);
  const block = source.slice(start, end);
  for (const marker of [
    'guild.system_channel_id',
    'if (isSnowflake(String(guild.system_channel_id ?? "")))',
    'matches.length !== 1',
    '{ system_channel_id: String(matches[0].id) }',
  ]) {
    if (!block.includes(marker)) throw new Error("Welcome channel safety contract missing: " + marker);
  }
});


Deno.test("unban requires a confirmation button bound to the requesting moderator", () => {
  for (const marker of [
    'customId.startsWith("xpb_unban_confirm:")',
    'currentUserId !== requesterId',
    '"xpb_unban_confirm:" + userId + ":" + requesterId',
    'hasPermission(interaction, 4n)',
  ]) {
    if (!source.includes(marker)) throw new Error("Unban confirmation guard missing: " + marker);
  }
  const snowflake = "18446744073709551615";
  const customId = "xpb_unban_confirm:" + snowflake + ":" + snowflake;
  if (customId.length > 100) throw new Error("Unban confirmation custom_id exceeds Discord limit");
});


Deno.test("command synchronization updates stale legacy option schemas while preserving unrelated commands", () => {
  const start = source.indexOf("async function syncDiscordCommands");
  const end = source.indexOf("\ntype Button", start);
  const block = source.slice(start, end);
  for (const marker of [
    "stableCommandJson(commands[existingIndex]) !== stableCommandJson(updated)",
    "commands[existingIndex] = updated",
    "stableCommandJson(guildCommands[existingIndex]) !== stableCommandJson(updated)",
    "guildCommands[existingIndex] = updated",
    "dedupeDiscordCommandDefinitions(current.map(toCommandDefinition))",
    "dedupeDiscordCommandDefinitions(guildCurrent.map(toCommandDefinition))",
  ]) {
    if (!block.includes(marker)) throw new Error("Command reconciliation contract missing: " + marker);
  }
});


Deno.test("admin search routes only to centrally authorized website orders or users pages", () => {
  const start = source.indexOf('case "search":');
  const end = source.indexOf('\n      case "link":', start);
  const block = source.slice(start, end);
  for (const marker of [
    'scope !== "orders" && scope !== "users"',
    'scope === "orders" ? "orders" : scope === "users" ? "users" : null',
    'hasXproAdminPermission(interaction, permission)',
    'scope === "orders" ? "/dashboard/orders" : "/dashboard/users"',
    '"?search=" + encodeURIComponent(query)',
    'linkButton("فتح نتائج البحث الآمنة", searchUrl)',
  ]) {
    if (!block.includes(marker)) throw new Error("Admin search safety contract missing: " + marker);
  }
  if (block.includes('hasServerManagementPermission(interaction)')) {
    throw new Error("Business search must use central Xpro BOOST scopes, not Discord guild permissions.");
  }
  if (block.includes('supabase.from("orders")') || block.includes('supabase.from("bot_users")')) {
    throw new Error("Discord search must not return private customer/order data directly.");
  }
});


Deno.test("server setup publishes one persistent welcome panel without duplicates", () => {
  const start = source.indexOf("async function ensureWelcomePanel");
  const end = source.indexOf("\nasync function runServerSetup", start);
  const block = source.slice(start, end);
  for (const marker of [
    'messages.some((message: any)',
    'embed.footer?.text === "XPRO BOOST • WELCOME PANEL • V1"',
    '"/channels/" + channelId + "/messages?limit=100"',
    'welcomeEmbed.footer = { text: "XPRO BOOST • WELCOME PANEL • V1" }',
    'if (exists) return',
    '"/channels/" + channelId + "/messages", "POST"',
    'allowed_mentions: { parse: [] }',
  ]) {
    if (!block.includes(marker)) throw new Error("Welcome panel safety contract missing: " + marker);
  }
});


Deno.test("Discord /referral hands the member to their existing Telegram referral profile", () => {
  const start = source.indexOf('case "referral":');
  const end = source.indexOf("\n      default:", start);
  const block = source.slice(start, end);
  for (const marker of [
    'linkButton("فتح بوت Xpro BOOST على Telegram", "https://t.me/XproBOOST_Bot")',
    'اكتب /referral',
    'allowed_mentions: { parse: [] }',
  ]) {
    if (!block.includes(marker)) throw new Error("Discord referral handoff contract missing: " + marker);
  }
  if (block.includes('supabase.from("referral_codes")')) {
    throw new Error("Discord must not read referral records without a verified Xpro account link.");
  }
});


Deno.test("canonical production Discord main menu and catalog link to the live XPRO BOOST shop", () => {
  const mainMenuStart = source.indexOf("function mainMenu(");
  const mainMenuEnd = source.indexOf("\nfunction helpTopicMessage", mainMenuStart);
  const catalogStart = source.indexOf("async function getCatalogMessage(");
  const catalogEnd = source.indexOf("\nasync function getGameMessage", catalogStart);
  if (mainMenuStart < 0 || mainMenuEnd < 0 || catalogStart < 0 || catalogEnd < 0) {
    throw new Error("Canonical Discord shop navigation sections were not found");
  }
  const menu = source.slice(mainMenuStart, mainMenuEnd);
  const catalog = source.slice(catalogStart, catalogEnd);
  if (!menu.includes('SITE_URL + "/shop"')) throw new Error("Canonical Discord main menu is missing the shop link");
  if (!catalog.includes('SITE_URL + "/shop"')) throw new Error("Canonical Discord catalog is missing the shop link");
});

Deno.test("canonical Discord bot uses environment configuration and has no hard-coded guild target", () => {
  if (!source.includes('Deno.env.get("DISCORD_GUILD_ID")')) {
    throw new Error("Canonical Discord bot must use DISCORD_GUILD_ID");
  }
  if (source.includes("1483786269208346644")) {
    throw new Error("Canonical Discord bot must not contain a hard-coded guild ID");
  }
  if (!source.includes('Deno.env.get("XPRO_SITE_URL")')) {
    throw new Error("Canonical Discord bot must use XPRO_SITE_URL");
  }
});


Deno.test("Discord account linking command is registered, routed, and responds privately", () => {
  const requiredStart = source.indexOf("const required: DiscordCommand[]");
  const requiredEnd = source.indexOf("];", requiredStart);
  const registry = source.slice(requiredStart, requiredEnd);
  if (!registry.includes('name: "link"') || !registry.includes('name: "token"') || !registry.includes("contexts: [1]")) {
    throw new Error("The /link command must require a one-time token option");
  }
  const routeStart = source.indexOf('case "link":');
  const routeEnd = source.indexOf('case "referral":', routeStart);
  if (routeStart < 0 || routeEnd < 0) throw new Error("The /link command route is missing");
  const route = source.slice(routeStart, routeEnd);
  for (const marker of [
    'if (interaction.guild_id)',
    'getCommandOption(interaction, "token")',
    'interaction.member?.user?.id ?? interaction.user?.id',
    'getSupabaseServiceRole()',
    'supabase.rpc("consume_discord_link_challenge"',
    "p_token: token",
    "p_discord_id: discordId",
    "flags: EPHEMERAL",
  ]) {
    if (!route.includes(marker)) throw new Error("Discord account-linking security contract missing: " + marker);
  }
  if (!source.includes('SITE_URL + "/account/link-discord"')) {
    throw new Error("The authenticated Discord-linking page must be reachable from member preferences");
  }
});


Deno.test("Discord health diagnostics include the new account-linking command", () => {
  const start = source.indexOf("async function runBotHealthCheck");
  const end = source.indexOf("\nasync function runAdminOverview", start);
  const handler = source.slice(start, end);
  if (!handler.includes('"referral", "link"')) {
    throw new Error("Health diagnostics must list /link as an expected handled command");
  }
});


Deno.test("Discord challenge consumption requires the service-role secret", () => {
  const helperStart = source.indexOf("async function getSupabaseServiceRole");
  const helperEnd = source.indexOf("\n}", helperStart);
  const helper = source.slice(helperStart, helperEnd);
  if (helperStart < 0 || !helper.includes('Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")')) {
    throw new Error("Discord account linking must use the service-role secret");
  }
});


Deno.test("Discord /orders is registered for private bot DMs and is routed", () => {
  const registryStart = source.indexOf("const required: DiscordCommand[]");
  const registryEnd = source.indexOf("];", registryStart);
  const registry = source.slice(registryStart, registryEnd);
  if (!registry.includes('name: "orders"') || !registry.includes('contexts: [1]')) {
    throw new Error("/orders must be registered for bot DMs only");
  }
  const routeStart = source.indexOf('case "orders":');
  const routeEnd = source.indexOf('case "referral":', routeStart);
  if (routeStart < 0 || routeEnd < 0) throw new Error("/orders route is missing");
  const route = source.slice(routeStart, routeEnd);
  const listStart = source.indexOf("async function getDiscordOrderList");
  const listEnd = source.indexOf("\nasync function getDiscordOrderDetail", listStart);
  if (listStart < 0 || listEnd < 0) throw new Error("Private order list helper is missing");
  const list = source.slice(listStart, listEnd);
  for (const marker of [
    "if (interaction.guild_id)",
    'from("bot_users").select("id").eq("discord_id", discordId).maybeSingle()',
    'from("orders")',
    '.eq("bot_user_id", botUser.id)',
    '.order("created_at", { ascending: false })',
    '.range(',
    "flags: EPHEMERAL",
    'SITE_URL + "/account/link-discord"',
    'allowed_mentions: { parse: [] }',
  ]) {
    if (!route.includes(marker) && !list.includes(marker)) throw new Error("Private order tracking contract missing: " + marker);
  }
  for (const forbidden of ["payment_proof_url", "guest_contact", "guest_name", "service_role_key"]) {
    if (route.includes(forbidden) || list.includes(forbidden)) throw new Error("/orders must not expose private field: " + forbidden);
  }
  if (list.includes('.from("orders").insert') || list.includes('.from("orders").update')) {
    throw new Error("/orders must remain read-only");
  }
});

Deno.test("Discord health diagnostics include the private order tracking command", () => {
  const start = source.indexOf("async function runBotHealthCheck");
  const end = source.indexOf("async function runAdminOverview", start);
  const handler = source.slice(start, end);
  if (!handler.includes('"referral", "link", "orders"')) {
    throw new Error("Health diagnostics must include /orders");
  }
});


Deno.test("Discord customer order center paginates with an exact count and owner-bound controls", () => {
  const helperStart = source.indexOf("async function getDiscordOrderList");
  const helperEnd = source.indexOf("\nasync function getDiscordOrderDetail", helperStart);
  if (helperStart < 0 || helperEnd < 0) throw new Error("Paginated order-list helper is missing");
  const helper = source.slice(helperStart, helperEnd);
  for (const marker of [
    'select("id,status,created_at,final_price,quantity,packages(name),services(name)", { count: "exact" })',
    '.eq("bot_user_id", botUser.id)',
    '.range(requestedPage * DISCORD_ORDER_PAGE_SIZE, (requestedPage + 1) * DISCORD_ORDER_PAGE_SIZE - 1)',
    '"xpb_orders_page:" + discordId + ":"',
    '"xpb_orders_select:" + discordId + ":"',
    'selectMenu(',
  ]) {
    if (!helper.includes(marker)) throw new Error("Order pagination contract missing: " + marker);
  }
  if (!source.includes("const DISCORD_ORDER_PAGE_SIZE = 5")) throw new Error("Order page size must be five");
});

Deno.test("Discord order detail revalidates component owner and scopes the selected order to that owner", () => {
  const routerStart = source.indexOf('if (customId.startsWith("xpb_orders_page:")');
  const routerEnd = source.indexOf('if (customId === "xpb_preferences")', routerStart);
  if (routerStart < 0 || routerEnd < 0) throw new Error("Private order component router is missing");
  const router = source.slice(routerStart, routerEnd);
  for (const marker of [
    'currentUserId !== ownerId',
    'if (interaction.guild_id)',
    'getDiscordOrderDetail(interaction, selectedValue, page)',
    'getDiscordOrderList(interaction, page)',
  ]) {
    if (!router.includes(marker)) throw new Error("Order component owner guard missing: " + marker);
  }
  const helperStart = source.indexOf("async function getDiscordOrderDetail");
  const helperEnd = source.indexOf("\nconst DISCORD_CHECKOUT_PAGE_SIZE", helperStart);
  if (helperStart < 0 || helperEnd < 0) throw new Error("Order detail helper is missing");
  const helper = source.slice(helperStart, helperEnd);
  for (const marker of [
    '.from("orders")',
    '.eq("id", orderId)',
    '.eq("bot_user_id", botUser.id)',
    '{ name: "الكمية", value: cleanText(order.quantity, 12), inline: true }',
  ]) {
    if (!helper.includes(marker)) throw new Error("Order detail ownership query missing: " + marker);
  }
  for (const forbidden of ["payment_proof_url", "guest_contact", "guest_name", "commission", "booster_profit", "notes"]) {
    if (helper.includes(forbidden)) throw new Error("Order detail must not expose private field: " + forbidden);
  }
});

Deno.test("Discord order center handles stale pages, stale order selections, and retains DM-only read-only behavior", () => {
  const listStart = source.indexOf("async function getDiscordOrderList");
  const detailStart = source.indexOf("async function getDiscordOrderDetail", listStart);
  const detailEnd = source.indexOf("\nfunction interactionMessage", detailStart);
  const list = source.slice(listStart, detailStart);
  const detail = source.slice(detailStart, detailEnd);
  for (const marker of ["Math.max(0", "Math.min(", "لا توجد طلبات"]) {
    if (!list.includes(marker)) throw new Error("Stale/empty page handling missing: " + marker);
  }
  if (!detail.includes("لم يعد هذا الطلب متاحاً")) throw new Error("Stale order selection must be handled safely");
  if (detail.includes('.from("orders").insert') || detail.includes('.from("orders").update')) {
    throw new Error("Order center must remain read-only");
  }
  const routeStart = source.indexOf('case "orders":');
  const routeEnd = source.indexOf('case "referral":', routeStart);
  const route = source.slice(routeStart, routeEnd);
  if (!route.includes("getDiscordOrderList(interaction, 0)")) throw new Error("/orders must open the first page");
  if (!route.includes("interaction.guild_id")) throw new Error("/orders must remain DM-only");
});


Deno.test("Discord /order creates checkout only through the protected shared order RPC", () => {
  const commandStart = source.indexOf('name: "order", description: "إنشاء طلب خدمة من داخل Discord"');
  const routeStart = source.indexOf('case "order":');
  if (commandStart < 0 || routeStart < 0) throw new Error("Discord /order registration or route is missing");
  for (const marker of [
    'customId.startsWith("xpo_select:")',
    'customId.startsWith("xpo_page:")',
    'customId.startsWith("xpo:")',
    'admin.rpc("create_order_from_discord"',
    'p_discord_id: ownerId',
    'p_request_id: requestId',
    'currentUserId !== ownerId',
    'linked_auth_user_id',
    'crypto.randomUUID()',
  ]) {
    if (!source.includes(marker)) throw new Error("Missing secure Discord checkout contract: " + marker);
  }
  const checkoutStart = source.indexOf("async function createDiscordCheckoutOrder");
  const checkoutEnd = source.indexOf("\nfunction interactionMessage", checkoutStart);
  const checkout = source.slice(checkoutStart, checkoutEnd);
  if (checkout.includes('.from("orders").insert') || checkout.includes('.from("orders").upsert')) {
    throw new Error("Discord checkout must never write directly to orders");
  }
});

Deno.test("Discord checkout confirmation custom IDs remain within Discord's 100-character limit", () => {
  const marker = 'const customId = "xpo:" + discordId + ":" + serviceId + ":" + requestId;';
  if (!source.includes(marker)) throw new Error("Checkout confirmation ID format changed unexpectedly");
  // Maximum Discord snowflake (20) + two UUIDs (36 each) + three separators/prefix = 98.
  if (4 + 20 + 1 + 36 + 1 + 36 > 100) throw new Error("Checkout confirmation custom_id exceeds Discord's limit");
});


Deno.test("Discord central admin identity fails closed for unlinked or blocked accounts", () => {
  const start = source.indexOf("async function getLinkedDiscordAdminUserId");
  const end = source.indexOf("async function hasXproAdminPermission", start);
  if (start < 0 || end < 0) throw new Error("Central Discord identity resolver not found");
  const block = source.slice(start, end);
  for (const marker of [
    '.from("bot_users")',
    '.select("linked_auth_user_id,is_blocked")',
    '.eq("discord_id", discordId)',
    "data.is_blocked",
    "!data.linked_auth_user_id",
    "return null",
  ]) {
    if (!block.includes(marker)) throw new Error("Central identity resolver missing fail-closed guard: " + marker);
  }
});

Deno.test("Discord Xpro business actions use canonical scoped admin RPC checks", () => {
  const helperStart = source.indexOf("async function hasXproAdminPermission");
  const helperEnd = source.indexOf("async function getXproAdminControlMessage", helperStart);
  const helper = source.slice(helperStart, helperEnd);
  for (const marker of [
    'rpc("has_admin_permission"',
    "p_permission: permission",
    "p_user_id: userId",
    "return !error && data === true",
  ]) {
    if (!helper.includes(marker)) throw new Error("Central permission RPC contract missing: " + marker);
  }
  const announceStart = source.indexOf('case "announce": {');
  const announceEnd = source.indexOf('case "search": {', announceStart);
  const announce = source.slice(announceStart, announceEnd);
  if (!announce.includes('hasXproAdminPermission(interaction, "broadcast")')) {
    throw new Error("/announce must require the central broadcast scope");
  }
  const searchStart = source.indexOf('case "search": {');
  const searchEnd = source.indexOf('case "link": {', searchStart);
  const search = source.slice(searchStart, searchEnd);
  if (!search.includes('hasXproAdminPermission(interaction, permission)')) {
    throw new Error("/search must require the matching central orders/users scope");
  }
});

Deno.test("Discord central admin control command is registered and routed", () => {
  const requiredStart = source.indexOf("const required: DiscordCommand[]");
  const requiredEnd = source.indexOf("];", requiredStart);
  const required = source.slice(requiredStart, requiredEnd);
  if (!required.includes('name: "control"')) throw new Error("/control is not registered");
  if (!source.includes('case "control":')) throw new Error("/control has no interaction route");
  if (!source.includes("getXproAdminControlMessage(interaction)")) {
    throw new Error("/control does not load the central admin control view");
  }
});

Deno.test("Discord announcement execution rechecks the central broadcast scope", () => {
  const start = source.indexOf("async function runAnnouncement");
  const end = source.indexOf("\nasync function runCreateCommunityRole", start);
  if (start < 0 || end < 0) throw new Error("Announcement worker not found");
  const worker = source.slice(start, end);
  if (!worker.includes('await hasXproAdminPermission(interaction, "broadcast")')) {
    throw new Error("Announcement worker must reauthorize the linked Xpro account at execution time");
  }
  if (worker.includes("hasServerManagementPermission(interaction)")) {
    throw new Error("Discord server-management roles must not override or replace central Xpro broadcast scope");
  }
});
