const source = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("Telegram game and service lists use bounded database pagination", () => {
  for (const marker of [
    'select("id, name", { count: "exact" })',
    '.range(requested * pageSize, (requested + 1) * pageSize - 1)',
    'const totalPages = Math.ceil(total / pageSize)',
    'svc_games_page_${action}_${page - 1}',
    'svc_page_${gameId}_${page - 1}',
    '.order("sort_order").order("id")',
    'إجمالي الألعاب:',
    'إجمالي الخدمات:',
  ]) {
    if (!source.includes(marker)) throw new Error("Missing Telegram database pagination contract: " + marker);
  }
});

Deno.test("Telegram game catalog pagination buttons have matching callback routes", () => {
  const checks = [
    ["game page callback prefix", /svc_games_page_\$\{action\}_/],
    ["game page route", /data\.startsWith\("svc_games_page_"\)/],
    ["game page parser", source.includes(String.raw`svc_games_page_(svc_game|game_order)_(\d+)`)],
    ["service page callback prefix", /svc_page_\$\{gameId\}_/],
    ["service page route", /data\.startsWith\("svc_page_"\)/],
    ["service page parser", /lastIndexOf\("_"\)/],
  ] as const;
  for (const [label, pattern] of checks) {
    if (typeof pattern === "boolean" ? !pattern : !pattern.test(source)) throw new Error("Missing Telegram pagination contract: " + label);
  }
});

Deno.test("Telegram exposes working /start, /menu, /help and admin status commands", () => {
  for (const command of ['command: "start"', 'command: "menu"', 'command: "help"', 'command: "status"']) {
    if (!source.includes(command)) throw new Error("Missing Telegram command menu entry: " + command);
  }
  if (!source.includes("help(?:@") || !source.includes("message?.text ??")) throw new Error("The /help command must support /help and /help@BotUsername");
  if (!source.includes("function helpMessageText()") || !source.includes("helpMessageText(), helpKeyboard()")) throw new Error("The /help command and Help button must share the same content and keyboard");
  if (!source.includes('await showHelpTopic(chatId, msgId') || !source.includes('await showHelp(chatId, msgId)')) throw new Error("Telegram help callbacks must await their responses");
  if (!source.includes('message?.text === "/menu"')) throw new Error("The /menu command has no message handler");
  if (!source.includes('tg("setMyCommands"')) throw new Error("Telegram command menu is not synchronized");
});

Deno.test("Telegram interactive help topics are displayed and routed", () => {
  for (const topic of ["orders", "account", "safety"]) {
    if (!source.includes('"help_topic_' + topic + '"')) {
      throw new Error("Missing help topic button: " + topic);
    }
    if (!source.includes(topic + ': { title:')) {
      throw new Error("Missing help topic content: " + topic);
    }
  }
  if (!source.includes('data.startsWith("help_topic_")')) {
    throw new Error("Help topic callbacks have no handler");
  }
});

Deno.test("Telegram order details enforce ownership and booster eligibility", () => {
  for (const marker of [
    'async function isEligibleBoosterForGame',
    'order.bot_user_id === botUserId',
    'order.assigned_booster_id === botUserId',
    'await isEligibleBoosterForGame(botUserId, packageGame?.game_id)',
    'await isEligibleBoosterForGame(botUserId, gameId)',
    'supabase.from("booster_games")',
    'supabase.from("kyc_verifications")',
    'لا تملك صلاحية عرض تفاصيل هذا الطلب',
    '📍 <b>تقدم الطلب:</b>',
    '🔄 تحديث الحالة',
    '🔄 تحديث قائمة الطلبات',
  ]) {
    if (!source.includes(marker)) throw new Error("Missing Telegram order access contract: " + marker);
  }
});

Deno.test("Telegram order service selector uses bounded pagination and stable ordering", () => {
  for (const marker of [
    'async function showOrderServices(chatId: number, msgId: number, gameId: string, requestedPage = 0)',
    '.select("id, name, base_price, unit_label, description, service_type, difficulty_multiplier, commission_rate", { count: "exact" })',
    '.order("sort_order").order("id")',
    '.range(page * pageSize, (page + 1) * pageSize - 1)',
    'os_page_${gameId}_${page - 1}',
    'إجمالي الخدمات:',
  ]) {
    if (!source.includes(marker)) throw new Error("Missing paginated order-service selector contract: " + marker);
  }
});

Deno.test("Telegram order-service page callbacks route before service selection callbacks", () => {
  const pageRoute = source.indexOf('data.startsWith("os_page_")');
  const serviceRoute = source.indexOf('data.startsWith("os_")', pageRoute + 1);
  if (pageRoute < 0 || serviceRoute < 0 || pageRoute >= serviceRoute) {
    throw new Error("Order-service pagination callback must be handled before os_ service selection");
  }
  if (!source.includes('await showOrderServices(chatId, msgId, gameId, page)')) {
    throw new Error("Order-service page callback does not invoke the paginated selector");
  }
});

Deno.test("Telegram client order history uses bounded pagination with stable ordering", () => {
  for (const marker of [
    'async function showMyOrders(chatId: number, msgId: number, botUserId: string, userType: string, requestedPage = 0)',
    '.select("id, status, final_price, created_at, booster_profit, assigned_booster_id, packages(name, game_id, games:game_id(name))", { count: "exact" })',
    '.order("created_at", { ascending: false }).order("id", { ascending: false })',
    '.range(page * pageSize, (page + 1) * pageSize - 1)',
    'my_orders_page_${pagination.page - 1}',
    'إجمالي الطلبات:',
  ]) {
    if (!source.includes(marker)) throw new Error("Missing client order pagination contract: " + marker);
  }
});

Deno.test("Telegram order page callback is routed before the legacy orders menu", () => {
  const pageRoute = source.indexOf('data.startsWith("my_orders_page_")');
  const menuRoute = source.indexOf('data === "menu_my_orders"', pageRoute + 1);
  if (pageRoute < 0 || menuRoute < 0 || pageRoute >= menuRoute) {
    throw new Error("Order history pagination callback must precede legacy menu route");
  }
  if (!source.includes('await showMyOrders(chatId, msgId, cbUser.id, cbUser.user_type || "client", page)')) {
    throw new Error("Order history page callback does not invoke requested page");
  }
});

Deno.test("Telegram booster order history uses bounded count-aware pagination across assigned and eligible open orders", () => {
  for (const marker of [
    'const requested = Math.min(100, Math.max(0, Math.floor(Number.isFinite(requestedPage) ? requestedPage : 0)))',
    '.select("id, status, final_price, booster_profit, created_at, assigned_booster_id, packages(name, game_id, games:game_id(name))", { count: "exact" })',
    '.select("id, status, final_price, booster_profit, created_at, assigned_booster_id, packages!inner(name, game_id, games:game_id(name))", { count: "exact" })',
    '.range(0, end)',
    'const total = (assignedResult.count || 0) + (availableResult.count || 0)',
    'const pageOrders = allOrders.slice(start, start + pageSize)',
    'my_orders_page_${pagination.page + 1}',
  ]) {
    if (!source.includes(marker)) throw new Error("Missing booster order pagination contract: " + marker);
  }
});

Deno.test("Telegram order history pagination caps navigation to a safe bounded page window", () => {
  if (!source.includes('if (pagination.page + 1 < pagination.totalPages && pagination.page < 100)')) {
    throw new Error("Order history next-page navigation must respect the page safety cap");
  }
  if (!source.includes('page >= 0 && page <= 100')) {
    throw new Error("Order history callback must reject out-of-range page indexes");
  }
});

Deno.test("Telegram admin order list uses exact-count bounded pagination and deterministic ordering", () => {
  for (const marker of [
    'const allowedFilters = new Set(["all", "pending_payment", "new", "in_progress", "completed"])',
    '.select("id, status, final_price, booster_profit, created_at, assigned_booster_id, bot_user_id, packages(name, games:game_id(name))", { count: "exact" })',
    '.order("created_at", { ascending: false }).order("id", { ascending: false })',
    'query.range((requested - 1) * PAGE_SIZE, requested * PAGE_SIZE - 1)',
    'إجمالي النتائج:',
    'adm_orders_p_${safeFilter}_${page}',
  ]) {
    if (!source.includes(marker)) throw new Error("Missing admin order pagination contract: " + marker);
  }
});

Deno.test("Telegram admin order pagination retains callback routes and adds a refresh action", () => {
  if (!source.includes('data.startsWith("adm_orders_p_")')) throw new Error("Admin order page callback route missing");
  if (!source.includes('inlineBtn("🔄 تحديث", `adm_orders_p_${safeFilter}_${page}`)')) {
    throw new Error("Admin order list refresh action missing");
  }
  if (!source.includes('const adminCallback = /^(admin_|adm_|status_)/')) {
    throw new Error("Admin callback authorization guard missing");
  }
});

Deno.test("Telegram admin callbacks enforce permission-specific access from the linked website identity", () => {
  for (const marker of [
    'async function hasAdminPermission(botUserId: string, permission: string)',
    'supabase.rpc("has_admin_permission"',
    'function requiredAdminPermission(callbackData: string)',
    'callbackData.startsWith("adm_orders")',
    'callbackData.startsWith("adm_users_")',
    'callbackData === "adm_broadcast"',
    'callbackData.startsWith("adm_wd_")',
    'callbackData === "adm_stats"',
    'const requiredPermission = adminCallback ? requiredAdminPermission(String(data || "")) : null',
    'await hasAdminPermission(cbUser.id, requiredPermission)',
  ]) {
    if (!source.includes(marker)) throw new Error("Missing Telegram granular admin permission contract: " + marker);
  }
});

Deno.test("Telegram admin text workflows re-check permission and actor identity before execution", () => {
  for (const marker of [
    'activeState.step === "admin_send_msg" ? "users" : "broadcast"',
    'activeState.actorBotUserId !== cbUser.id',
    'await hasAdminPermission(actorBotUserId, "users")',
    'await hasAdminPermission(actorBotUserId, "broadcast")',
    'String(actor.telegram_id) !== String(chatId)',
  ]) {
    if (!source.includes(marker)) throw new Error("Missing Telegram admin workflow reauthorization: " + marker);
  }
});

Deno.test("Telegram text admin sessions enforce the exact scope and the initiating Telegram identity", () => {
  const start = source.indexOf("async function handleTextMessage(");
  const route = source.indexOf("// Admin: send message to user", start);
  if (start < 0 || route < 0) throw new Error("Telegram text-message admin workflow is missing");
  const preflight = source.slice(start, route);
  for (const marker of [
    'state.step === "admin_send_msg" ? "users" : "broadcast"',
    "state.actorBotUserId !== botUser.id",
    "hasAdminPermission(botUser.id, requiredStatePermission)",
    "await clearPersistedState(chatId)",
  ]) {
    if (!preflight.includes(marker)) throw new Error("Text admin-session scope/identity guard missing: " + marker);
  }
  if (preflight.includes("!await isAdmin(botUser.id)")) {
    throw new Error("Text admin sessions must not require dashboard scope for users/broadcast-only admins");
  }
});

Deno.test("Telegram admin order pagination parses underscore-containing status filters safely", () => {
  const route = source.indexOf('data.startsWith("adm_orders_p_")');
  const routeEnd = source.indexOf('else if (data.startsWith("adm_order_status_"))', route);
  const block = source.slice(route, routeEnd);
  for (const marker of [
    'payload.lastIndexOf("_")',
    'payload.slice(0, separator)',
    'payload.slice(separator + 1)',
    'page <= 100',
    'await adminShowOrders(chatId, msgId, filter, page)',
  ]) {
    if (!block.includes(marker)) throw new Error("Admin order page parser missing: " + marker);
  }
});

Deno.test("Telegram support message callback cannot impersonate another bot user", () => {
  const marker = 'data.startsWith("chat_admin_")';
  const start = source.indexOf(marker);
  const end = source.indexOf("\n\n", start);
  if (start < 0 || end < 0) throw new Error("Support callback route not found");
  const route = source.slice(start, end);
  if (!route.includes('data.slice("chat_admin_".length)')) {
    throw new Error("Support callback must parse its target identity");
  }
  if (!route.includes("requestedUserId !== cbUser.id")) {
    throw new Error("Support callback must reject another user's identity");
  }
  if (!route.includes("chatWithAdmin(chatId, msgId, cbUser.id)")) {
    throw new Error("Support callback must use the authenticated callback user");
  }
});

Deno.test("Telegram support and admin messages escape untrusted HTML content", () => {
  if (!source.includes("function escapeTelegramHtml(value: unknown): string")) {
    throw new Error("Shared Telegram HTML escaping helper is missing");
  }
  const supportStart = source.indexOf("async function sendChatToAdmin");
  const supportEnd = source.indexOf("\n// ─── Legacy Package Order", supportStart);
  const support = source.slice(supportStart, supportEnd);
  if (!support.includes("escapeTelegramHtml(text.trim().slice(0, 2000))")) {
    throw new Error("Customer support text must be escaped and length-bounded");
  }
  if (!support.includes("escapeTelegramHtml(bu.username")) {
    throw new Error("Customer identity shown to admin must be escaped");
  }
  const adminStart = source.indexOf("async function adminSendMsg(");
  const adminEnd = source.indexOf("\n// ─── Admin: Broadcast", adminStart);
  const admin = source.slice(adminStart, adminEnd);
  if (!admin.includes("escapeTelegramHtml(text.trim().slice(0, 2000))")) {
    throw new Error("Admin outbound message must escape user-visible content");
  }
});

Deno.test("Telegram admin broadcasts escape HTML, cap message size, and count only confirmed deliveries", () => {
  const start = source.indexOf("async function adminSendBroadcast");
  const end = source.indexOf("\n}", start) + 2;
  if (start < 0 || end < 2) throw new Error("Admin broadcast handler not found");
  const handler = source.slice(start, end);
  for (const marker of [
    'text.trim().slice(0, 2000)',
    'escapeTelegramHtml(broadcastText)',
    'if (result?.ok === true) sent++',
    'status: sent === users.length ? "sent" : "partial"',
    'if (usersError) throw usersError',
  ]) {
    if (!handler.includes(marker)) throw new Error("Admin broadcast hardening missing: " + marker);
  }
});


Deno.test("Telegram customer support messages verify the stored Telegram account identity", () => {
  const start = source.indexOf("async function sendChatToAdmin");
  const end = source.indexOf("\n// ─── Legacy Package Order", start);
  if (start < 0 || end < 0) throw new Error("Support message handler not found");
  const handler = source.slice(start, end);
  if (!handler.includes('String(bu.telegram_id ?? "") !== String(chatId)')) {
    throw new Error("Support messages must verify that the stored Telegram ID matches the sender chat");
  }
  if (!handler.includes('maybeSingle()')) throw new Error("Support sender lookup must fail closed for missing or duplicate identities");
});

Deno.test("Telegram broadcast completion updates only its own broadcast record", () => {
  const start = source.indexOf("async function adminSendBroadcast");
  const end = source.indexOf("\n// ─── Admin: Withdrawals", start);
  if (start < 0 || end < 0) throw new Error("Admin broadcast handler not found");
  const handler = source.slice(start, end);
  if (!handler.includes('.select("id").single()')) throw new Error("Broadcast creation must capture its unique row ID");
  if (!handler.includes('.eq("id", broadcast.id).eq("status", "sending")')) {
    throw new Error("Broadcast completion must update only the originating broadcast row");
  }
  if (!handler.includes("if (broadcastUpdateError) throw broadcastUpdateError")) {
    throw new Error("Broadcast update failures must not be silently ignored");
  }
});

Deno.test("Telegram admin withdrawal pagination is bounded, stable, and reports query failures", () => {
  const start = source.indexOf("async function adminShowWithdrawals");
  const end = source.indexOf("\n// ─── Admin: Stats", start);
  if (start < 0 || end < 0) throw new Error("Admin withdrawal list handler not found");
  const handler = source.slice(start, end);
  for (const marker of [
    'Math.min(100, Math.max(1, Math.floor(Number.isFinite(requestedPage) ? requestedPage : 1)))',
    '.select("id, amount, status, payment_method, created_at, bot_user_id, bot_users:bot_user_id(first_name, username)", { count: "exact" })',
    '.order("created_at", { ascending: true }).order("id", { ascending: true })',
    '.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1)',
    'if (initial.error)',
    'const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))',
    'إجراءات الموافقة والرفض متوقفة مؤقتًا',
  ]) {
    if (!handler.includes(marker)) throw new Error("Admin withdrawal pagination contract missing: " + marker);
  }
});

Deno.test("Telegram order notes can be changed only by the assigned booster while the order is open", () => {
  const start = source.indexOf('if (state.step === "order_note")');
  const end = source.indexOf("\n  // Smart order:", start);
  if (start < 0 || end < 0) throw new Error("Order note message handler not found");
  const handler = source.slice(start, end);
  for (const marker of [
    '.eq("assigned_booster_id", botUser.id)',
    '.in("status", ["new", "in_progress"])',
    '.select("id").maybeSingle()',
    'if (noteError || !noteUpdated)',
  ]) {
    if (!handler.includes(marker)) throw new Error("Order note authorization contract missing: " + marker);
  }
  if (handler.includes('.eq("bot_user_id", botUser.id)')) {
    throw new Error("Order note updates must not confuse the customer owner with the assigned booster");
  }
});

Deno.test("Telegram API helper retries explicit rate limits only and bounds requests", () => {
  const start = source.indexOf("async function tg(method: string, body: Record<string, any>)");
  const end = source.indexOf("\n}\n", start);
  if (start < 0 || end < 0) throw new Error("Telegram API helper not found");
  const helper = source.slice(start, end);
  for (const marker of [
    "const maxRateLimitRetries = 2",
    "res.status === 429",
    "result?.parameters?.retry_after",
    "Math.max(1, retryAfter)",
    "if (delaySeconds > 5) return result",
    "AbortSignal.timeout(12000)",
    "Never retry ambiguous network/5xx",
    "if (!res.ok || !result.ok)",
  ]) {
    if (!helper.includes(marker)) throw new Error("Telegram API resilience contract missing: " + marker);
  }
  if (/catch[\\s\\S]{0,180}continue/.test(helper)) {
    throw new Error("Transport failures must not trigger blind retries that could duplicate messages");
  }
});

Deno.test("Telegram callback queries are acknowledged once after authorization and session validation", () => {
  const handlerStart = source.indexOf("// Handle callback queries");
  const handlerEnd = source.indexOf("\n    if (message?.text", handlerStart);
  if (handlerStart < 0) throw new Error("Telegram callback handler not found");
  const handler = source.slice(handlerStart, handlerEnd > handlerStart ? handlerEnd : undefined);
  const load = handler.indexOf("await loadState(chatId)");
  const ownerCheck = handler.indexOf("activeState?.botUserId && activeState.botUserId !== cbUser.id");
  const adminCheck = handler.indexOf('activeState?.step === "admin_send_msg"');
  const acknowledge = handler.indexOf("await answerCb(callback.id);");
  if ([load, ownerCheck, adminCheck, acknowledge].some((value) => value < 0)) {
    throw new Error("Callback authorization/session preflight is incomplete");
  }
  if (!(load < ownerCheck && ownerCheck < adminCheck && adminCheck < acknowledge)) {
    throw new Error("Valid callbacks must be acknowledged only after session and authorization checks");
  }
  const acknowledgements = handler.match(/answerCb\(callback\.id/g) ?? [];
  if (acknowledgements.length !== 6) {
    throw new Error("Callback query must have only five rejection branches plus one success acknowledgement");
  }
  if (handler.includes('await answerCb(callback.id, "⚠️ يجب اختيار لعبة واحدة على الأقل!")')) {
    throw new Error("Post-ack validation must send a chat message, not answer the callback twice");
  }
});

Deno.test("every literal Telegram inline button callback is routed and within Telegram's 64-byte limit", () => {
  const buttonPattern = /inlineBtn\(\s*(?:"[^"]*"|'[^']*'|`[^`]*`)\s*,\s*(["'])([^"']+)\1\s*\)/g;
  const callbacks = [...source.matchAll(buttonPattern)].map((match) => match[2]);
  if (callbacks.length === 0) throw new Error("No literal Telegram inline button callbacks were inspected");

  const uniqueCallbacks = [...new Set(callbacks)];
  for (const callback of uniqueCallbacks) {
    const exactRoute = source.includes(`data === "${callback}"`) || source.includes(`data === '${callback}'`);
    const prefixRoutes = [...source.matchAll(/data\.startsWith\(["']([^"']+)["']\)/g)].map((match) => match[1]);
    const prefixRoute = prefixRoutes.some((prefix) => callback.startsWith(prefix));
    if (!exactRoute && !prefixRoute) {
      throw new Error("Telegram inline button has no matching callback route: " + callback);
    }
    if (new TextEncoder().encode(callback).length > 64) {
      throw new Error("Telegram callback_data exceeds 64 bytes: " + callback);
    }
  }
});

Deno.test("Telegram callback handler safely rejects inline or malformed callbacks", () => {
  const marker = "if (callback) {";
  const start = source.indexOf(marker);
  const end = source.indexOf("const cbUser = await ensureUser(callback.from);", start);
  if (start < 0 || end < 0) throw new Error("Telegram callback entry point not found");
  const preflight = source.slice(start, end);
  for (const required of [
    "!callback.id || !callback.message?.chat?.id",
    "if (callback.id) await answerCb(callback.id",
    'return new Response("OK", { headers: corsHeaders })',
  ]) {
    if (!preflight.includes(required)) throw new Error("Missing safe callback preflight: " + required);
  }
  if (preflight.indexOf("callback.message.chat.id") < preflight.indexOf("!callback.id ||")) {
    throw new Error("Callback chat access must occur only after validating the callback message");
  }
});



Deno.test("Telegram admin assignment and status buttons stay within 64 bytes and reject stale assignment panels", () => {
  const uuid = "00000000-0000-4000-8000-000000000000";
  const assignmentCallback = "adm_as_" + uuid;
  const statusCallback = "adm_os_" + uuid + "_p";
  for (const callback of [assignmentCallback, statusCallback]) {
    if (new TextEncoder().encode(callback).length > 64) {
      throw new Error("Compact admin callback exceeds Telegram's 64-byte limit: " + callback);
    }
  }

  const assignStart = source.indexOf("async function adminAssignBooster");
  const assignEnd = source.indexOf("async function adminConfirmAssign", assignStart);
  const builder = source.slice(assignStart, assignEnd);
  for (const marker of [
    "adminAssignOrderId: orderId",
    "adminAssignMessageId: msgId",
    "`adm_as_\u0024{b.id}`",
  ]) {
    if (!builder.includes(marker)) throw new Error("Admin assignment state binding is missing: " + marker);
  }
  if (builder.includes("`adm_assign_\u0024{orderId}_\u0024{b.id}`")) {
    throw new Error("New assignment buttons must not embed two full UUIDs in callback_data");
  }

  const routeStart = source.indexOf('else if (data.startsWith("adm_as_"))');
  const routeEnd = source.indexOf('else if (data.startsWith("adm_assign_"))', routeStart);
  const route = source.slice(routeStart, routeEnd);
  for (const marker of [
    "pending?.adminAssignOrderId",
    "pending?.adminAssignMessageId",
    "pendingMessageId !== msgId",
    "delete pending.adminAssignOrderId",
    "await adminConfirmAssign(chatId, msgId, orderId, boosterId)",
  ]) {
    if (!route.includes(marker)) throw new Error("Admin assignment stale-button guard is missing: " + marker);
  }

  const statusBuilderStart = source.indexOf("const statusCodes: Record<string, string>");
  const statusBuilderEnd = source.indexOf("\n  }", statusBuilderStart);
  const statusBuilder = source.slice(statusBuilderStart, statusBuilderEnd);
  for (const marker of ['new: "n"', 'in_progress: "p"', 'delivered: "d"', 'completed: "c"', 'cancelled: "x"']) {
    if (!statusBuilder.includes(marker)) throw new Error("Compact order status code is missing: " + marker);
  }
  if (!source.includes('data.startsWith("adm_order_status_")')) {
    throw new Error("Legacy order status callbacks must remain supported");
  }
});


Deno.test("Telegram dynamic rating and auction callbacks stay within 64 bytes", () => {
  const uuid = "00000000-0000-4000-8000-000000000000";
  const maxSafeInteger = Number.MAX_SAFE_INTEGER;
  const callbacks = [
    `rate_skip_${uuid}_5`,
    `auc_bid_${uuid}`,
    `auc_place_${uuid}_${maxSafeInteger}`,
    `auc_cf_${uuid}`,
  ];
  for (const callback of callbacks) {
    if (new TextEncoder().encode(callback).length > 64) {
      throw new Error("Dynamic Telegram callback exceeds 64 bytes: " + callback);
    }
  }
  if (!source.includes('pendingAuctionBid: { auctionId, amount, messageId: msgId }')) {
    throw new Error("Auction confirmation must persist its amount outside callback_data");
  }
  if (!source.includes('data.startsWith("auc_cf_")') ||
      !source.includes('pending?.messageId !== msgId') ||
      !source.includes('Number.isSafeInteger(amount)')) {
    throw new Error("Compact auction callback must validate its pending state and amount");
  }
  if (source.includes('`auc_confirm_${auctionId}_${amount}`')) {
    throw new Error("New auction confirmation buttons must not embed the amount in callback_data");
  }
});


Deno.test("Telegram /referral is registered and resolves the current sender's own referral record", () => {
  for (const marker of [
    'command: "referral"',
    "referral(?:@",
    "await ensureUser(message.from)",
    "if (!user || user.is_blocked)",
    "await showRegistration(message.chat.id, message.from.first_name || \"صديقي\")",
    "await showMyReferrals(message.chat.id, referralMessageId, user.id)",
  ]) {
    if (!source.includes(marker)) throw new Error("Telegram referral command contract missing: " + marker);
  }
});


Deno.test("Telegram admin authorization uses central scoped permissions and fails closed", () => {
  const start = source.indexOf("async function hasAdminPermission(botUserId: string, permission: string)");
  const end = source.indexOf("async function hasAnyAdminPermission", start);
  if (start < 0 || end < 0) throw new Error("Central Telegram admin authorization helper is missing");
  const helper = source.slice(start, end);
  for (const marker of [
    "getAdminAuthUserId(botUserId)",
    'supabase.rpc("has_admin_permission"',
    "return !error && allowed === true;",
  ]) {
    if (!helper.includes(marker)) throw new Error("Central admin authorization contract missing: " + marker);
  }
  const permissionStart = source.indexOf("function requiredAdminPermission");
  const permissionEnd = source.indexOf("\n}", permissionStart);
  const permissionMap = source.slice(permissionStart, permissionEnd);
  if (!permissionMap.includes('callbackData.startsWith("adm_kyc_")) return "users"') &&
      !permissionMap.includes('callbackData === "adm_kyc" || callbackData.startsWith("adm_kyc_")')) {
    throw new Error("KYC admin callbacks must use the users scope");
  }
});

Deno.test("Telegram privileged callbacks authorize the actual sender with the resolved scope before loading state", () => {
  const start = source.indexOf("if (callback) {");
  const end = source.indexOf("await loadState(chatId);", start);
  if (start < 0 || end < 0) throw new Error("Telegram callback authorization preflight is missing");
  const preflight = source.slice(start, end);
  for (const marker of [
    "const cbUser = await ensureUser(callback.from);",
    'const adminCallback = /^(admin_|adm_|status_)/.test(String(data || ""));',
    "const requiredPermission = adminCallback ? requiredAdminPermission(String(data || \"\")) : null;",
    "hasAdminPermission(cbUser.id, requiredPermission)",
  ]) {
    if (!preflight.includes(marker)) throw new Error("Privileged callback must authorize the Telegram sender: " + marker);
  }
  if (preflight.includes("hasAdminPermission(data") || preflight.includes("hasAdminPermission(callback.data")) {
    throw new Error("Callback payload must never provide the administrator identity");
  }
});


Deno.test("Telegram admin home exposes existing monitoring plus booster and KYC queues", () => {
  const start = source.indexOf("async function showAdminPanel");
  const end = source.indexOf("\n}", start);
  if (start < 0 || end < 0) throw new Error("Admin home handler is missing");
  const panel = source.slice(start, end);
  for (const marker of [
    'inlineBtn("📊 نظرة عامة", "adm_stats")',
    'inlineBtn("🎮 طلبات المعززين", "adm_users_f_booster")',
    'inlineBtn("🔑 مراجعة حالات التحقق", "adm_kyc")',
    'inlineBtn("📦 إدارة الطلبات", "adm_orders")',
    'inlineBtn("👥 إدارة المستخدمين", "adm_users")',
    'inlineBtn("📢 رسالة جماعية", "adm_broadcast")',
  ]) {
    if (!panel.includes(marker)) throw new Error("Admin navigation entry missing: " + marker);
  }
});

Deno.test("Telegram admin KYC queue is status-only, bounded, and never selects private media", () => {
  const start = source.indexOf("async function adminShowKycQueue");
  const end = source.indexOf("\n}", start);
  if (start < 0 || end < 0) throw new Error("Admin KYC queue handler is missing");
  const handler = source.slice(start, end);
  for (const marker of [
    '.select("bot_user_id, status, bot_user:bot_user_id(first_name, username)", { count: "exact" })',
    '.order("bot_user_id", { ascending: true })',
    '.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1)',
    "adm_kyc_p_${safeFilter}_${page}",
  ]) {
    if (!handler.includes(marker)) throw new Error("KYC queue must be safe and paginated: " + marker);
  }
  for (const privateField of ["id_photo_url", "selfie_photo_url", "email", "full_name"]) {
    if (handler.includes(privateField)) throw new Error("KYC queue must not expose private field: " + privateField);
  }
});

Deno.test("Telegram admin KYC filters and pagination are routed only through privileged admin callbacks", () => {
  for (const marker of [
    'data === "adm_kyc"',
    'data.startsWith("adm_kyc_f_")',
    'data.startsWith("adm_kyc_p_")',
    "await adminShowKycQueue(chatId, msgId",
  ]) {
    if (!source.includes(marker)) throw new Error("Admin KYC callback route missing: " + marker);
  }
  if (!source.includes('const adminCallback = /^(admin_|adm_|status_)/')) {
    throw new Error("KYC callbacks must remain within the central admin authorization boundary");
  }
});


Deno.test("Telegram admin statistics use bounded aggregate queries and do not load wallet or revenue rows", () => {
  const start = source.indexOf("async function adminShowStats");
  const end = source.indexOf("\n}", start);
  if (start < 0 || end < 0) throw new Error("Admin statistics handler is missing");
  const handler = source.slice(start, end);
  for (const marker of [
    '.select("id", { count: "exact", head: true })',
    '.eq("status", "new")',
    '.eq("status", "completed")',
    "if (ordersAll.error || ordersNew.error || ordersCompleted.error || usersAll.error)",
  ]) {
    if (!handler.includes(marker)) throw new Error("Admin statistics must use safe aggregate queries: " + marker);
  }
  if (handler.includes('.select("final_price, commission_amount")') || handler.includes('.from("wallets")')) {
    throw new Error("Telegram admin statistics must not load unbounded financial rows");
  }
});

Deno.test("Telegram admin user list validates filters, bounds pages, orders deterministically, and escapes names", () => {
  const start = source.indexOf("async function adminShowUsers");
  const end = source.indexOf("\n}", start);
  if (start < 0 || end < 0) throw new Error("Admin user list handler is missing");
  const handler = source.slice(start, end);
  for (const marker of [
    'const allowedFilters = new Set(["all", "booster", "client", "marketer", "seller", "pending"])',
    "Math.min(100, Math.max(1, Math.floor(Number.isFinite(requestedPage) ? requestedPage : 1)))",
    '.select("id, first_name, username, user_type, is_blocked, created_at", { count: "exact" })',
    '.order("created_at", { ascending: false }).order("id", { ascending: false })',
    ".range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1)",
    "escapeTelegramHtml(u.first_name",
    "escapeTelegramHtml(u.username",
  ]) {
    if (!handler.includes(marker)) throw new Error("Admin user list contract missing: " + marker);
  }
});


Deno.test("Telegram admin list filters reject malformed values instead of broadening to all records", () => {
  for (const fn of [
    "async function adminShowOrders",
    "async function adminShowUsers",
    "async function adminShowKycQueue",
  ]) {
    const start = source.indexOf(fn);
    const end = source.indexOf("\n}", start);
    if (start < 0 || end < 0) throw new Error("Admin list handler missing: " + fn);
    const handler = source.slice(start, end);
    if (!handler.includes("if (!allowedFilters.has(filter))")) {
      throw new Error("Malformed admin filter must be rejected by " + fn);
    }
    if (handler.includes("allowedFilters.has(filter) ? filter")) {
      throw new Error("Malformed admin filter must not broaden to all records in " + fn);
    }
  }
});

Deno.test("Telegram admin KYC page callback rejects malformed and out-of-range page payloads", () => {
  const start = source.indexOf('else if (data.startsWith("adm_kyc_p_"))');
  const end = source.indexOf('else if (data === "adm_stats")', start);
  if (start < 0 || end < 0) throw new Error("Admin KYC pagination route is missing");
  const route = source.slice(start, end);
  if (!route.includes("Number.isInteger(page) && page >= 1 && page <= 100")) {
    throw new Error("KYC pagination must validate its page bounds");
  }
  if (!route.includes("await editMsg(chatId, msgId, \"❌ بيانات الصفحة غير صالحة.\"")) {
    throw new Error("Invalid KYC pagination payload must be rejected rather than reset to page one");
  }
});


Deno.test("Telegram admin home reports aggregate query failures instead of showing false zero counts", () => {
  const start = source.indexOf("async function showAdminPanel");
  const end = source.indexOf("\n}", start);
  if (start < 0 || end < 0) throw new Error("Admin home handler is missing");
  const panel = source.slice(start, end);
  if (!panel.includes("if (ordersRes.error || usersRes.error || pendingRes.error || disputesRes.error || pendingKycRes.error)")) {
    throw new Error("Admin home must detect aggregate query failures");
  }
  if (!panel.includes("تعذر تحميل لوحة الإدارة")) {
    throw new Error("Admin home must report unavailable aggregate metrics");
  }
});

Deno.test("Telegram admin user detail selects minimal fields and escapes user-controlled HTML", () => {
  const start = source.indexOf("async function adminUserDetail");
  const end = source.indexOf("\n}", start);
  if (start < 0 || end < 0) throw new Error("Admin user detail handler is missing");
  const handler = source.slice(start, end);
  for (const marker of [
    '.select("id, first_name, last_name, username, telegram_id, user_type, is_blocked, created_at")',
    "escapeTelegramHtml(user.first_name",
    "escapeTelegramHtml(user.last_name",
    "escapeTelegramHtml(user.username",
  ]) {
    if (!handler.includes(marker)) throw new Error("Admin user detail privacy/HTML contract missing: " + marker);
  }
  if (handler.includes('.select("*")')) throw new Error("Admin user detail must not select all user columns");
});


Deno.test("Telegram admin withdrawal monitoring never selects or renders private payment details", () => {
  const start = source.indexOf("async function adminShowWithdrawals");
  const end = source.indexOf("\n}", start);
  if (start < 0 || end < 0) throw new Error("Admin withdrawal handler is missing");
  const handler = source.slice(start, end);
  if (handler.includes("payment_details")) {
    throw new Error("Admin Telegram withdrawal list must not select private payment details");
  }
});

Deno.test("Central admin Telegram access requires a dedicated mapping, not an employee link", () => {
  const start = source.indexOf("async function getAdminAuthUserId");
  const end = source.indexOf("async function hasAdminPermission", start);
  const block = source.slice(start, end);
  for (const marker of [
    '.from("bot_users")',
    '.select("telegram_id, linked_auth_user_id, is_blocked")',
    '.from("admin_telegram_accounts")',
    '.eq("telegram_id", botUser.telegram_id)',
    '.eq("is_active", true)',
    '.from("admin_access")',
    'if (centralAccess.access_level === "super_admin") {',
    "if (mappingError || adminMappingRecord) return null;",
    "return botUser.linked_auth_user_id;",
    'if (centralAccess.access_level === "limited_admin" && centralAccess.is_active === true)',
    '.from("user_roles")',
  ]) {
    if (!block.includes(marker)) throw new Error("Dedicated admin Telegram identity contract missing: " + marker);
  }
  const permissionStart = source.indexOf("async function hasAdminPermission");
  const permissionEnd = source.indexOf("function requiredAdminPermission", permissionStart);
  const permissionBlock = source.slice(permissionStart, permissionEnd);
  if (!permissionBlock.includes("getAdminAuthUserId(botUserId)")) {
    throw new Error("Telegram admin permission checks must resolve the dedicated Telegram identity first");
  }
});

Deno.test("An inactive dedicated mapping still blocks the old employee admin fallback", () => {
  const start = source.indexOf("async function getAdminAuthUserId");
  const end = source.indexOf("async function hasAdminPermission", start);
  const resolver = source.slice(start, end);
  const recordStart = resolver.indexOf("const { data: adminMappingRecord");
  const recordEnd = resolver.indexOf("if (mappingError || adminMappingRecord)", recordStart);
  if (recordStart < 0 || recordEnd < 0) throw new Error("Super Admin mapping history check is missing");
  const mappingQuery = resolver.slice(recordStart, recordEnd);
  if (!mappingQuery.includes('.eq("user_id", botUser.linked_auth_user_id)')) {
    throw new Error("Super Admin migration fallback must inspect the mapping row by website user");
  }
  if (mappingQuery.includes('.eq("is_active"')) {
    throw new Error("Inactive mapping rows must continue to block the old employee identity");
  }
  if (!resolver.includes("if (mappingError || adminMappingRecord) return null;")) {
    throw new Error("Any existing admin mapping must permanently disable the old employee fallback");
  }
});

Deno.test("Limited Admin keeps its existing Telegram profile and remains scope-checked", () => {
  const start = source.indexOf("async function getAdminAuthUserId");
  const end = source.indexOf("async function hasAdminPermission", start);
  const identityResolver = source.slice(start, end);
  if (!identityResolver.includes('centralAccess.access_level === "limited_admin" && centralAccess.is_active === true')) {
    throw new Error("Active Limited Admin must retain its existing linked Telegram identity");
  }
  const permissionStart = source.indexOf("async function hasAdminPermission");
  const permissionEnd = source.indexOf("function requiredAdminPermission", permissionStart);
  const permissionHelper = source.slice(permissionStart, permissionEnd);
  if (!permissionHelper.includes('supabase.rpc("has_admin_permission"')) {
    throw new Error("Limited Admin Telegram actions must remain constrained by central permission scopes");
  }
});

Deno.test("Telegram referral links use the configured bot username", () => {
  if (!source.includes('Deno.env.get("TELEGRAM_BOT_USERNAME")')) {
    throw new Error("Telegram bot username must be configurable from server secrets");
  }
  if (!source.includes('/^[A-Za-z0-9_]{5,32}$/')) {
    throw new Error("Configured Telegram bot username must be validated");
  }
  if (source.includes("https://t.me/XPROBOOSTBOT")) {
    throw new Error("Referral links must not hardcode the old bot username");
  }
  if (!source.includes('https://t.me/${TELEGRAM_BOT_USERNAME}?start=ref_')) {
    throw new Error("Referral links must use the configured Telegram bot username");
  }
});

Deno.test("Telegram /start supports a separate adminlink challenge before regular account linking", () => {
  const adminLinkStart = source.indexOf('if (startParam?.startsWith("adm_"))');
  const regularLinkStart = source.indexOf('if (startParam?.startsWith("link_"))');
  if (adminLinkStart < 0 || regularLinkStart < 0 || adminLinkStart > regularLinkStart) {
    throw new Error("Dedicated adminlink start flow must be handled before ordinary account linking");
  }
  const adminLinkBlock = source.slice(adminLinkStart, regularLinkStart);
  for (const marker of [
    'consume_telegram_admin_link_challenge',
    'p_telegram_id: message.from.id',
    'p_username: message.from.username || null',
    'تم ربط حساب Telegram الإداري بنجاح',
    'sendMainMenu(message.chat.id',
  ]) {
    if (!adminLinkBlock.includes(marker)) throw new Error("Admin Telegram link flow missing: " + marker);
  }
});

Deno.test("Central Super Admin Telegram accounts receive an admin-only bot menu", () => {
  const start = source.indexOf("function getMenuKeyboard");
  const end = source.indexOf("async function getBoosterKycStatus", start);
  const block = source.slice(start, end);
  for (const marker of [
    "if (showAdmin)",
    'inlineBtn("🛡️ لوحة تحكم الإدارة", "admin_panel")',
    '"مدير النظام 🛡️"',
  ]) {
    if (!source.includes(marker)) throw new Error("Admin-only Telegram menu contract missing: " + marker);
  }
  if (block.indexOf("if (showAdmin)") > block.indexOf("switch (userType)")) {
    throw new Error("Admin menu must take precedence over employee/client role menus");
  }
});

Deno.test("Telegram action endpoints accept active central Super Admin access when legacy has_role is stale", () => {
  const start = source.indexOf("let isAdminUser = false;");
  const end = source.indexOf("\n    } else {", start);
  if (start < 0 || end < 0) throw new Error("Telegram action authorization block is missing");
  const block = source.slice(start, end);
  for (const marker of [
    '.from("admin_access")',
    '.select("access_level, is_active")',
    'centralAccessResult.data?.is_active === true',
    'centralAccessResult.data?.access_level === "super_admin"',
    "isAdminUser = checks[0]?.data === true || centralSuperAdmin;",
    "allowed = checks.some((check: any) => check?.data === true) || centralSuperAdmin;",
  ]) {
    if (!block.includes(marker)) throw new Error("Central Super Admin authorization contract missing: " + marker);
  }
});

Deno.test("Telegram Limited Admin can open a scope-filtered admin panel without dashboard scope", () => {
  for (const marker of [
    "async function hasAnyAdminPermission(botUserId: string): Promise<boolean>",
    'if (callbackData === "admin_panel") return "__any_admin__";',
    'if (permission === "__any_admin__") return hasAnyAdminPermission(botUserId);',
    "const [canDashboard, canAnalytics, canOrders, canUsers, canBroadcast, canWithdrawals]",
    "if (canDashboard) {",
    "if (canOrders) keyboard.push",
    "if (canUsers) {",
    "if (canBroadcast) keyboard.push",
    "if (canWithdrawals) keyboard.push",
  ]) {
    if (!source.includes(marker)) throw new Error("Scope-aware Telegram admin panel contract missing: " + marker);
  }
});

Deno.test("Telegram admin panel aggregate metrics are queried only with dashboard scope", () => {
  const start = source.indexOf("async function showAdminPanel");
  const end = source.indexOf("\n}", start);
  const panel = source.slice(start, end);
  const metricsStart = panel.indexOf("const [ordersRes, usersRes, pendingRes, disputesRes, pendingKycRes]");
  if (metricsStart < 0 || panel.indexOf("if (canDashboard) {") > metricsStart) {
    throw new Error("Admin dashboard metrics must remain inside the dashboard-scope branch");
  }
});


Deno.test("Telegram admin notifications follow central permission scopes and fail closed", () => {
  const start = source.indexOf("async function sendToAdmins(");
  const end = source.indexOf("\n}", start);
  const helper = source.slice(start, end);
  for (const marker of [
    '.from("admin_access")',
    '.select("user_id, access_level, permissions, is_active")',
    "if (accessError)",
    'row.access_level === "super_admin"',
    '(row.permissions as Record<string, unknown> | null)?.[permission] === true',
    "const centralUserIds = new Set",
    "!centralUserIds.has(id)",
    '.from("user_roles")',
    '.from("admin_telegram_accounts")',
    '.in("user_id", eligibleSuperAdminIds)',
    '.in("linked_auth_user_id", eligibleLimitedAdminIds)',
    "superAdminMappings.error",
    "mappedSuperAdminIds",
    "fallbackSuperAdminIds",
    "fallbackSuperAdminBotUsers",
    "fallbackSuperAdminBotUsers.error",
    '.eq("is_blocked", false)',
  ]) {
    if (!helper.includes(marker)) throw new Error("Scoped admin notification contract missing: " + marker);
  }
  for (const marker of [
    '`💬 <b>رسالة من عميل</b>',
    '`🔔 <b>طلب تحقق جديد (KYC)</b>',
    '`📩 <b>طلب تغيير نوع حساب</b>',
  ]) {
    const at = source.indexOf(marker);
    const callStart = source.lastIndexOf("await sendToAdmins(", at);
    const callEnd = source.indexOf(");", at);
    if (at < 0 || callStart < 0 || callEnd < 0 || !source.slice(callStart, callEnd).includes('"users"')) {
      throw new Error("User/KYC notifications must require the users scope: " + marker);
    }
  }
});

Deno.test("Telegram KYC callback routes are registered exactly once", () => {
  for (const marker of [
    'else if (data === "adm_kyc")',
    'else if (data.startsWith("adm_kyc_f_"))',
    'else if (data.startsWith("adm_kyc_p_"))',
  ]) {
    const occurrences = source.split(marker).length - 1;
    if (occurrences !== 1) {
      throw new Error("Expected exactly one Telegram KYC callback route for " + marker + "; found " + occurrences);
    }
  }
});
