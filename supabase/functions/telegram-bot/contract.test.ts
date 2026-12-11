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
    '.select("id, amount, status, payment_method, payment_details, created_at, bot_user_id, bot_users:bot_user_id(first_name, username)", { count: "exact" })',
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
    'supabase.rpc("update_order_note", {',
    '_order_id: state.orderId',
    '_note: note',
    '_actor_bot_user_id: botUser.id',
    'if (noteError) return send(',
  ]) {
    if (!handler.includes(marker)) throw new Error("Order note authorization contract missing: " + marker);
  }
  if (handler.includes('.from("orders").update(')) {
    throw new Error("Order notes must use the server-authorized RPC instead of a direct table update");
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
    "`adm_as_\u0024{booster.id}`",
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
    "await adminConfirmAssign(chatId, msgId, orderId, boosterId, cbUser.id)",
  ]) {
    if (!route.includes(marker)) throw new Error("Admin assignment stale-button guard is missing: " + marker);
  }

  const statusBuilderStart = source.indexOf("const statusByCode: Record<string, string>");
  const statusBuilderEnd = source.indexOf("\n        };", statusBuilderStart);
  const statusBuilder = source.slice(statusBuilderStart, statusBuilderEnd);
  for (const marker of ['n: "new"', 'p: "in_progress"', 'd: "delivered"', 'c: "completed"', 'x: "cancelled"']) {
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


Deno.test("Telegram payment proof RPC ambiguity is verified before storage cleanup", () => {
  const proofStart = source.indexOf('const { error: updateError } = await supabase.rpc("submit_order_payment_proof"');
  const proofEnd = source.indexOf("// Clear state", proofStart);
  if (proofStart < 0 || proofEnd < 0) throw new Error("Telegram payment proof submission block is missing");
  const proofRoute = source.slice(proofStart, proofEnd);
  const verification = proofRoute.indexOf('.select("payment_proof_url")');
  const cleanup = proofRoute.indexOf('remove([storagePath])');
  if (verification < 0 || cleanup < 0 || verification > cleanup) {
    throw new Error("Payment proof storage cleanup must follow a successful order read-back");
  }
  for (const marker of [
    "if (verificationError || !proofState)",
    "proofState.payment_proof_url !== storagePath",
    "RPC returned an error after the proof was committed",
  ]) {
    if (!proofRoute.includes(marker)) throw new Error("Payment proof recovery guard is missing: " + marker);
  }
});



Deno.test("Telegram conversation state reads fail closed when persistence is unavailable", () => {
  const start = source.indexOf("async function loadState");
  const end = source.indexOf('\n}', start) + 2;
  const handler = source.slice(start, end);
  if (!handler.includes(".maybeSingle()") || !handler.includes("if (error)") ||
      !handler.includes('throw new Error("Unable to load Telegram conversation state")')) {
    throw new Error("Conversation state reads must distinguish an empty state from a database failure");
  }
});

Deno.test("Telegram conversation state writes and clears verify database results", () => {
  const saveStart = source.indexOf("async function saveState");
  const saveEnd = source.indexOf('\n}', saveStart) + 2;
  const clearStart = source.indexOf("async function clearPersistedState");
  const clearEnd = source.indexOf('\n}', clearStart) + 2;
  const save = source.slice(saveStart, saveEnd);
  const clear = source.slice(clearStart, clearEnd);
  if (!save.includes("const { error }") || !save.includes("if (error)") ||
      !save.includes("Unable to persist Telegram conversation state")) {
    throw new Error("Conversation state upserts must report persistence failures");
  }
  if (!clear.includes("const { error }") || !clear.includes("if (error)") ||
      clear.indexOf("delete userStates[chatId]") < clear.indexOf("if (error)")) {
    throw new Error("In-memory conversation state must be cleared only after persisted deletion succeeds");
  }
});

Deno.test("Telegram user creation never continues after an unverified lookup or insert", () => {
  const start = source.indexOf("async function ensureUser");
  const end = source.indexOf('\n}', start) + 2;
  const handler = source.slice(start, end);
  for (const marker of [".maybeSingle()", "if (error)", "error: insertError", "error: recoveryError", "if (recoveryError || !concurrentUser)", "return concurrentUser"]) {
    if (!handler.includes(marker)) throw new Error("Telegram user creation reliability guard missing: " + marker);
  }
});

Deno.test("Telegram account onboarding stops when the account type update fails", () => {
  const start = source.indexOf("async function setUserType");
  const end = source.indexOf('\n}', start) + 2;
  const handler = source.slice(start, end);
  const update = handler.indexOf("const { data: updatedUser, error: updateError }");
  const guard = handler.indexOf("if (updateError || !updatedUser)");
  const onboarding = handler.indexOf('if (userType === "booster")');
  if (update < 0 || guard < 0 || onboarding < 0 || !(update < guard && guard < onboarding)) {
    throw new Error("Telegram onboarding must not continue after a failed account type update");
  }
});


Deno.test("Telegram marketer onboarding fails closed when identity or approval lookups fail", () => {
  const start = source.indexOf('} else if (userType === "marketer")');
  const end = source.indexOf('  } else {\n    // Client', start);
  const handler = source.slice(start, end);
  for (const marker of [
    "error: linkedBotUserError",
    "if (linkedBotUserError || !linkedBotUser)",
    "error: marketerRoleError",
    "if (marketerRoleError)",
    "error: existingReferralError",
    "if (existingReferralError)",
  ]) {
    if (!handler.includes(marker)) throw new Error("Marketer onboarding reliability guard missing: " + marker);
  }
});

Deno.test("Telegram marketer registration preserves existing referral codes across retries", () => {
  const start = source.indexOf('} else if (userType === "marketer")');
  const end = source.indexOf('  } else {\n    // Client', start);
  const handler = source.slice(start, end);
  if (!handler.includes('.select("code")') ||
      !handler.includes("const code = existingReferral?.code ||") ||
      !handler.includes("crypto.randomUUID()")) {
    throw new Error("Marketer registration must reuse existing referral codes and use secure randomness for new codes");
  }
});


Deno.test("Telegram administrator checks distinguish lookup failures from missing roles", () => {
  const start = source.indexOf("async function isAdmin");
  const end = source.indexOf('\n}', start) + 2;
  const handler = source.slice(start, end);
  for (const marker of [
    "error: botUserError",
    "if (botUserError)",
    "error: roleError",
    "if (roleError)",
    ".maybeSingle()",
  ]) {
    if (!handler.includes(marker)) throw new Error("Administrator verification guard missing: " + marker);
  }
});

Deno.test("Telegram booster menu does not treat KYC database errors as missing verification", () => {
  const start = source.indexOf("async function getBoosterKycStatus");
  const end = source.indexOf('\n}', start) + 2;
  const handler = source.slice(start, end);
  if (!handler.includes("const { data, error }") ||
      !handler.includes("if (error)") ||
      !handler.includes('throw new Error("Unable to load booster KYC status")')) {
    throw new Error("KYC status database failures must be surfaced instead of reported as missing KYC");
  }
});


Deno.test("Telegram site links use configurable public site URL", () => {
  if (!source.includes('Deno.env.get("PUBLIC_SITE_URL")')) {
    throw new Error("Telegram bot must read PUBLIC_SITE_URL for portable site links");
  }
  const hardcodedLinks = source.split("\n").filter((line) =>
    line.includes("https://xproboost.vercel.app") && !line.includes('Deno.env.get("PUBLIC_SITE_URL")')
  );
  if (hardcodedLinks.length) throw new Error("Telegram links still hardcode the temporary Vercel host");
  for (const marker of ["${SITE_URL}/account/link-telegram", "${SITE_URL}/login?ref="]) {
    if (!source.includes(marker)) throw new Error("Telegram configurable site link missing: " + marker);
  }
});


Deno.test("Telegram order creation submits the same selected modifiers shown in the order summary", () => {
  const summaryStart = source.indexOf("async function showOrderSummary");
  const summaryEnd = source.indexOf('\nasync function ', summaryStart + 1);
  const orderStart = source.indexOf("async function placeSmartOrder");
  const orderEnd = source.indexOf('\nasync function ', orderStart + 1);
  const summary = source.slice(summaryStart, summaryEnd);
  const order = source.slice(orderStart, orderEnd);
  if (!summary.includes("state?.selectedModifiers") ||
      !order.includes("Array.isArray(state.selectedModifiers)") ||
      !order.includes("_selected_modifiers: selectedModifiers") ||
      order.includes("state.modifiers")) {
    throw new Error("Telegram order creation must send the selected modifiers from the persisted order state");
  }
});


Deno.test("Telegram quantity discount preview mirrors the canonical pricing tier query", () => {
  const start = source.indexOf("async function getDiscountForQuantity");
  const end = source.indexOf('\n}', start) + 2;
  const handler = source.slice(start, end);
  if (!handler.includes("const { data, error }") ||
      !handler.includes("if (error)") ||
      handler.includes(".limit(10)")) {
    throw new Error("Quantity discount preview must report query failures and must not truncate eligible tiers");
  }
});

Deno.test("Telegram coupon validation distinguishes database failures from invalid codes", () => {
  const start = source.indexOf("async function validateCoupon");
  const end = source.indexOf('\n}', start) + 2;
  const handler = source.slice(start, end);
  if (!handler.includes(".maybeSingle()") ||
      !handler.includes("if (error)") ||
      !handler.includes("تعذر التحقق من الكوبون الآن")) {
    throw new Error("Coupon lookup outages must not be presented as invalid coupon codes");
  }
});

Deno.test("Telegram order previews fail closed when service, modifier, or discount data is unavailable", () => {
  for (const name of ["showOrderQuantity", "showOrderModifiers", "showOrderSummary"]) {
    const start = source.indexOf("async function " + name);
    const end = source.indexOf('\nasync function ', start + 1);
    const handler = source.slice(start, end);
    if (!handler.includes("error:") || !handler.includes("تعذر")) {
      throw new Error(name + " must handle database query failures without showing an unverified price");
    }
  }
});

Deno.test("Telegram coupon preview uses the canonical minimum-order floor", () => {
  if (!source.includes("const preCouponTotal = Math.max(roundCurrency(subtotal - discountAmt), 0)") ||
      !source.includes("price.preCouponTotal - 5")) {
    throw new Error("Telegram coupon preview must cap discounts at the same minimum order value as the database RPC");
  }
});


Deno.test("Telegram quantity picker respects fixed, per-unit, range, and database price bounds", () => {
  const configStart = source.indexOf("function getQuantityConfig");
  const configEnd = source.indexOf('\nfunction fmtNum', configStart);
  const config = source.slice(configStart, configEnd);
  const pricingStart = source.indexOf("function calcPrice");
  const pricingEnd = source.indexOf('\nasync function getDiscountForQuantity', pricingStart);
  const pricing = source.slice(pricingStart, pricingEnd);
  for (const marker of ['pricingType === "fixed"', 'pricingType !== "perUnit" && pricingType !== "range"', "Math.ceil(minPrice / basePrice)", "Math.floor(maxPrice / basePrice)", "maxPrice === null ? 100 : 100000"]) {
    if (!config.includes(marker)) throw new Error("Quantity bounds missing: " + marker);
  }
  if (!pricing.includes('service.pricing_type === "fixed" ? +service.base_price : +service.base_price * qty')) {
    throw new Error("Fixed-price services must not multiply their base price by quantity");
  }
});


Deno.test("Telegram price preview uses database pricing defaults and cent rounding", () => {
  const start = source.indexOf("function calcPrice");
  const end = source.indexOf('\nasync function getDiscountForQuantity', start);
  const handler = source.slice(start, end);
  for (const marker of [
    "Number(service.difficulty_multiplier ?? 1)",
    "Number(service.commission_rate ?? 15)",
    "roundCurrency(base + modAmt)",
    "roundCurrency(subtotal * (discountPct / 100))",
    "Math.max(preCouponTotal, 5)",
  ]) {
    if (!handler.includes(marker)) throw new Error("Canonical price preview behavior missing: " + marker);
  }
});


Deno.test("Telegram order summary removes expired or invalid coupons before confirmation", () => {
  const start = source.indexOf("async function showOrderSummary");
  const end = source.indexOf('\nasync function ', start + 1);
  const handler = source.slice(start, end);
  const invalid = handler.indexOf("if (!cv.valid)");
  const clear = handler.indexOf("couponCode: undefined");
  const persist = handler.indexOf("await saveState(chatId)", clear);
  const confirm = handler.indexOf("هل تؤكد الطلب");
  if (invalid < 0 || clear < invalid || persist < clear || confirm < persist) {
    throw new Error("Invalid coupon state must be cleared and persisted before order confirmation is shown");
  }
});


Deno.test("Telegram coupon preview rounds the final total rather than prematurely rounding the discount", () => {
  const start = source.indexOf("async function validateCoupon");
  const end = source.indexOf('\nasync function showOrderServices', start);
  const handler = source.slice(start, end);
  const summaryStart = source.indexOf("async function showOrderSummary");
  const summaryEnd = source.indexOf('\nasync function ', summaryStart + 1);
  const summary = source.slice(summaryStart, summaryEnd);
  if (!handler.includes("discountAmount = orderAmount *") ||
      !summary.includes("roundCurrency(price.preCouponTotal - couponDiscount)")) {
    throw new Error("Coupon preview rounding must match the database's final-total rounding semantics");
  }
});


Deno.test("Telegram quantity step labels fixed prices separately from per-unit prices", () => {
  const start = source.indexOf("async function showOrderQuantity");
  const end = source.indexOf('\nasync function ', start + 1);
  const handler = source.slice(start, end);
  if (!handler.includes('service.pricing_type === "fixed" ? "السعر الثابت" : "سعر الوحدة"') ||
      !handler.includes("unitSuffix")) {
    throw new Error("Fixed-price services must not be presented as per-unit pricing");
  }
});


Deno.test("Telegram custom quantity accepts whole numbers only and normalizes Arabic digits", () => {
  const start = source.indexOf('if (state.step === "order_custom_qty")');
  const end = source.indexOf('\n  }', start);
  const handler = source.slice(start, end);
  for (const marker of [
    "normalizedQuantity",
    "/^\\d+$/.test(normalizedQuantity)",
    'replace(/[٠-٩]/g',
    'replace(/[۰-۹]/g',
    "Number.isSafeInteger(num)",
  ]) {
    if (!handler.includes(marker)) throw new Error("Strict custom quantity validation missing: " + marker);
  }
  if (source.includes("parseInt(text.trim())")) {
    throw new Error("Custom quantity must not silently truncate decimals or trailing characters");
  }
});
