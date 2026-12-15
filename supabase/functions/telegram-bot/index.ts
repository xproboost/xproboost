import { applyTelegramButtonOverridesToKeyboard, getPublishedButtonOverrides, getPublishedCommandOverrides } from "../_shared/bot-ui-config.ts";
import { normalizePublicSiteUrl } from "../_shared/public-site-url.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-internal-secret, x-telegram-bot-api-secret-token",
};

const BOT_TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN")!;
const TELEGRAM_BOT_USERNAME = (Deno.env.get("TELEGRAM_BOT_USERNAME") || "XPROBOOSTBOT").replace(/^@/, "").trim();
if (!/^[A-Za-z0-9_]{5,32}$/.test(TELEGRAM_BOT_USERNAME)) throw new Error("Invalid TELEGRAM_BOT_USERNAME");
const PUBLIC_APP_URL = normalizePublicSiteUrl(Deno.env.get("PUBLIC_APP_URL"));
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const API = `https://api.telegram.org/bot${BOT_TOKEN}`;

// ─── State management (DB-backed for persistence across invocations) ──
const userStates: Record<number, any> = {};

async function loadState(chatId: number): Promise<any> {
  if (userStates[chatId]) return userStates[chatId];
  const { data } = await supabase.from("bot_user_states").select("state").eq("chat_id", chatId).single();
  if (data?.state && Object.keys(data.state).length > 0) {
    userStates[chatId] = data.state;
    return data.state;
  }
  return null;
}

async function saveState(chatId: number): Promise<void> {
  const state = userStates[chatId];
  if (state) {
    await supabase.from("bot_user_states").upsert(
      { chat_id: chatId, state, updated_at: new Date().toISOString() },
      { onConflict: "chat_id" }
    );
  }
}

async function clearPersistedState(chatId: number): Promise<void> {
  delete userStates[chatId];
  await supabase.from("bot_user_states").delete().eq("chat_id", chatId);
}

// ─── Helpers ───────────────────────────────────────────
async function tg(method: string, body: Record<string, any>) {
  // Retry only Telegram's explicit 429 rejection. Never retry ambiguous network/5xx
  // outcomes for sendMessage, which could create duplicate messages.
  const maxRateLimitRetries = 2;
  for (let attempt = 0; attempt <= maxRateLimitRetries; attempt++) {
    let res: Response;
    try {
      res = await fetch(`${API}/${method}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(12000),
      });
    } catch (error) {
      console.error(`TG API transport failure [${method}]:`, error instanceof Error ? error.name : "unknown");
      return { ok: false, description: "Telegram API transport failure" };
    }

    let result: Record<string, any>;
    try {
      result = await res.json();
    } catch {
      console.error(`TG API returned invalid JSON [${method}]: HTTP ${res.status}`);
      return { ok: false, description: "Telegram API returned invalid JSON" };
    }

    if (res.status === 429 && attempt < maxRateLimitRetries) {
      const retryAfter = Number(result?.parameters?.retry_after);
      const delaySeconds = Number.isFinite(retryAfter) ? Math.max(1, retryAfter) : 1;
      // Do not sleep through long Telegram cooldowns inside a webhook invocation.
      if (delaySeconds > 5) return result;
      await new Promise((resolve) => setTimeout(resolve, delaySeconds * 1000));
      continue;
    }

    if (!res.ok || !result.ok) {
      console.error(`TG API error [${method}]: HTTP ${res.status}`, {
        error_code: result?.error_code ?? null,
        description: String(result?.description ?? "Telegram request failed").slice(0, 180),
      });
    }
    return result;
  }
  return { ok: false, description: "Telegram API rate limit retry exhausted" };
}

function send(chatId: number, text: string, keyboard?: any) {
  const opts: any = { chat_id: chatId, text, parse_mode: "HTML" };
  if (keyboard) opts.reply_markup = JSON.stringify(keyboard);
  return tg("sendMessage", opts);
}

function editMsg(chatId: number, msgId: number, text: string, keyboard?: any) {
  const opts: any = { chat_id: chatId, message_id: msgId, text, parse_mode: "HTML" };
  if (keyboard) opts.reply_markup = JSON.stringify(keyboard);
  return tg("editMessageText", opts);
}

function answerCb(cbId: string, text?: string) {
  return tg("answerCallbackQuery", { callback_query_id: cbId, text });
}


function relationOne(value: any): any {
  return Array.isArray(value) ? value[0] ?? null : value ?? null;
}

function escapeTelegramHtml(value: unknown): string {
  return String(value ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function inlineBtn(text: string, data: string) {
  return { text, callback_data: data };
}

function backBtn(target: string) {
  return { inline_keyboard: [[inlineBtn("🔙 رجوع", target)]] };
}

// ─── Ensure user exists ────────────────────────────────
async function ensureUser(from: any) {
  const { data } = await supabase
    .from("bot_users")
    .select("id, is_blocked, user_type")
    .eq("telegram_id", from.id)
    .single();

  if (data) return data;

  const { data: newUser } = await supabase
    .from("bot_users")
    .insert({
      telegram_id: from.id,
      first_name: from.first_name || null,
      last_name: from.last_name || null,
      username: from.username || null,
      user_type: "pending",
    })
    .select("id, is_blocked, user_type")
    .single();

  return newUser;
}

// ─── Registration Flow ─────────────────────────────────
async function showRegistration(chatId: number, name: string) {
  await send(
    chatId,
    `🎮 <b>مرحباً ${name} في XproBOOST!</b>\n\n` +
    `يرجى اختيار نوع حسابك:`,
    {
      inline_keyboard: [
        [inlineBtn("🎮 معزز (Booster)", "reg_type_booster")],
        [inlineBtn("👤 عميل (Client)", "reg_type_client")],
        [inlineBtn("📢 مسوّق (Marketer)", "reg_type_marketer")],
      ],
    }
  );
}

async function setUserType(chatId: number, msgId: number, botUserId: string, userType: string) {
  if (!["booster", "client", "marketer"].includes(userType)) {
    return editMsg(chatId, msgId, "❌ نوع الحساب غير صالح.", backBtn("menu_main"));
  }
  await supabase.from("bot_users").update({ user_type: userType }).eq("id", botUserId);

  if (userType === "booster") {
    await editMsg(
      chatId, msgId,
      `🎮 <b>مرحباً بك كمعزز!</b>\n\n` +
      `لإكمال التسجيل وقبولك في فريق XproBOOST، يجب إتمام عملية التحقق من هويتك.\n\n` +
      `📋 <b>خطوات التحقق:</b>\n` +
      `1️⃣ الاسم الكامل\n` +
      `2️⃣ البريد الإلكتروني\n` +
      `3️⃣ صورة الهوية / جواز السفر\n` +
      `4️⃣ سيلفي مع الوثيقة\n\n` +
      `⚡ <b>هل أنت مستعد للبدء؟</b>`,
      { inline_keyboard: [
        [inlineBtn("✅ نعم، ابدأ التحقق", "kyc_begin")],
        [inlineBtn("⏭️ لاحقاً", "skip_link")],
      ]}
    );
  } else if (userType === "marketer") {
    const code = `XP${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    await supabase.from("referral_codes").upsert({
      bot_user_id: botUserId,
      code,
      commission_rate: 5,
      is_active: true,
    }, { onConflict: "bot_user_id" });

    await editMsg(
      chatId, msgId,
      `📢 <b>مرحباً بك كمسوّق!</b>\n\n` +
      `تم إنشاء كود الإحالة الخاص بك:\n` +
      `📋 الكود: <code>${code}</code>\n` +
      `🔗 رابط البوت: https://t.me/${TELEGRAM_BOT_USERNAME}?start=ref_${code}\n` +
      `🌐 رابط الموقع: ${PUBLIC_APP_URL}/login?ref=${code}\n\n` +
      `💰 ستحصل على عمولة من كل طلب أو حساب يتم عبر رابطك!\n\n` +
      `لربط حسابك بالموقع، سجّل الدخول إلى الموقع ثم أنشئ رابط ربط Telegram آمنًا:`,
      { inline_keyboard: [[{ text: "🔗 ربط حساب الموقع", url: `${PUBLIC_APP_URL}/account/link-telegram` }]] }
    );
  } else {
    // Client
    await editMsg(
      chatId, msgId,
      `👤 <b>مرحباً بك كعميل!</b>\n\n` +
      `يمكنك الآن:\n` +
      `📦 طلب تعزيز جديد\n` +
      `📋 متابعة طلباتك\n` +
      `💬 التواصل مع فريق الدعم\n\n` +
      `لربط حسابك بالموقع، سجّل الدخول إلى الموقع ثم أنشئ رابط ربط Telegram آمنًا:`,
      { inline_keyboard: [[{ text: "🔗 ربط حساب الموقع", url: `${PUBLIC_APP_URL}/account/link-telegram` }], [inlineBtn("🏠 القائمة الرئيسية", "menu_main")]] }
    );
  }
}

// ─── Check if user is admin ────────────────────────────
async function getAdminAuthUserId(botUserId: string): Promise<string | null> {
  const { data: botUser, error: botUserError } = await supabase
    .from("bot_users")
    .select("telegram_id, linked_auth_user_id, is_blocked")
    .eq("id", botUserId)
    .maybeSingle();
  if (botUserError || !botUser || botUser.is_blocked || !botUser.telegram_id) return null;

  // Central administrators must use the dedicated admin Telegram mapping.
  // An employee profile linked to a Super Admin website account is not itself
  // an admin Telegram identity.
  const { data: adminLink, error: adminLinkError } = await supabase
    .from("admin_telegram_accounts")
    .select("user_id")
    .eq("telegram_id", botUser.telegram_id)
    .eq("is_active", true)
    .maybeSingle();
  if (adminLinkError) return null;
  if (adminLink?.user_id) return adminLink.user_id;

  // Keep legacy admins only when they have no central admin_access record.
  if (!botUser.linked_auth_user_id) return null;
  const { data: centralAccess, error: centralError } = await supabase
    .from("admin_access")
    .select("access_level, is_active")
    .eq("user_id", botUser.linked_auth_user_id)
    .maybeSingle();
  if (centralError) return null;
  if (centralAccess) {
    // Super Admin must use the separate admin mapping; Limited Admin keeps
    // its existing linked Telegram identity and is still scope-checked below.
    if (centralAccess.access_level === "super_admin") {
      const { data: adminMappingRecord, error: mappingError } = await supabase
        .from("admin_telegram_accounts")
        .select("user_id")
        .eq("user_id", botUser.linked_auth_user_id)
        .maybeSingle();
      // Before the first dedicated link, preserve the existing admin route so
      // the owner is not locked out during rollout. Once a mapping row exists,
      // even if inactive after disconnect, the employee Telegram ID is denied.
      if (mappingError || adminMappingRecord) return null;
      return botUser.linked_auth_user_id;
    }
    if (centralAccess.access_level === "limited_admin" && centralAccess.is_active === true) {
      return botUser.linked_auth_user_id;
    }
    return null;
  }

  const { data: legacyRole, error: legacyError } = await supabase
    .from("user_roles")
    .select("user_id")
    .eq("user_id", botUser.linked_auth_user_id)
    .eq("role", "admin")
    .maybeSingle();
  return !legacyError && legacyRole ? botUser.linked_auth_user_id : null;
}

async function hasAdminPermission(botUserId: string, permission: string): Promise<boolean> {
  if (permission === "__any_admin__") return hasAnyAdminPermission(botUserId);
  const adminUserId = await getAdminAuthUserId(botUserId);
  if (!adminUserId) return false;

  const { data: allowed, error } = await supabase.rpc("has_admin_permission", {
    p_permission: permission,
    p_user_id: adminUserId,
  });
  return !error && allowed === true;
}

async function hasAnyAdminPermission(botUserId: string): Promise<boolean> {
  const adminUserId = await getAdminAuthUserId(botUserId);
  if (!adminUserId) return false;

  const { data: access, error: accessError } = await supabase
    .from("admin_access")
    .select("access_level, permissions, is_active")
    .eq("user_id", adminUserId)
    .maybeSingle();
  if (accessError) return false;
  if (access) {
    if (access.is_active !== true) return false;
    if (access.access_level === "super_admin") return true;
    return access.access_level === "limited_admin" &&
      Object.values((access.permissions || {}) as Record<string, unknown>).some((allowed) => allowed === true);
  }

  const { data: legacyRole, error: legacyError } = await supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", adminUserId)
    .eq("role", "admin")
    .maybeSingle();
  return !legacyError && !!legacyRole;
}

function requiredAdminPermission(callbackData: string): string | null {
  if (callbackData === "admin_panel") return "__any_admin__";
  if (callbackData.startsWith("adm_orders") || callbackData.startsWith("adm_order") ||
      callbackData.startsWith("adm_os_") || callbackData.startsWith("adm_as_") ||
      callbackData.startsWith("adm_assign_")) return "orders";
  if (callbackData === "adm_users" || callbackData.startsWith("adm_users_") ||
      callbackData.startsWith("adm_user_")) return "users";
  if (callbackData === "adm_broadcast") return "broadcast";
  if (callbackData === "adm_withdrawals" || callbackData.startsWith("adm_wd_")) return "withdrawals";
  if (callbackData === "adm_kyc" || callbackData.startsWith("adm_kyc_")) return "users";
  if (callbackData === "adm_stats") return "analytics";
  if (callbackData.startsWith("status_")) return "dashboard";
  return callbackData.startsWith("admin_") ? "dashboard" : null;
}

async function isAdmin(botUserId: string): Promise<boolean> {
  return hasAnyAdminPermission(botUserId);
}



// Deliver operational alerts only to Telegram accounts linked to current
// administrator roles in the central identity store. No static Telegram IDs.
async function sendToAdmins(
  message: string,
  keyboard?: any,
  permission: "orders" | "users" | "support" | "broadcast" | "analytics" | "withdrawals" | "catalog" | "dashboard" = "orders",
): Promise<number> {
  // Super Admin notifications use the dedicated mapping after first link.
  // Before that first link, preserve the current recipient for a safe rollout.
  // Limited Admin and legacy admins keep their existing linked bot profiles.
  const { data: centralAccess, error: accessError } = await supabase
    .from("admin_access")
    .select("user_id, access_level, permissions, is_active");
  if (accessError) {
    console.error("Admin notification skipped: central admin access could not be loaded.");
    return 0;
  }

  const centralRows = centralAccess || [];
  const centralUserIds = new Set(centralRows.map((row: any) => row.user_id).filter(Boolean));
  const eligibleSuperAdminIds = centralRows
    .filter((row: any) => row.is_active === true && row.access_level === "super_admin")
    .map((row: any) => row.user_id);
  const eligibleLimitedAdminIds = centralRows
    .filter((row: any) => row.is_active === true &&
      row.access_level === "limited_admin" &&
      (row.permissions as Record<string, unknown> | null)?.[permission] === true)
    .map((row: any) => row.user_id);

  const { data: legacyRoles, error: rolesError } = await supabase
    .from("user_roles")
    .select("user_id")
    .eq("role", "admin");
  if (rolesError) {
    console.error("Admin notification skipped: legacy administrator identities could not be loaded.");
    return 0;
  }
  const legacyIds = (legacyRoles || [])
    .map((row: any) => row.user_id)
    .filter((id: string) => !!id && !centralUserIds.has(id));

  const [superAdminMappings, limitedAdminBotUsers, legacyBotUsers] = await Promise.all([
    eligibleSuperAdminIds.length
      ? supabase.from("admin_telegram_accounts").select("user_id, telegram_id, is_active").in("user_id", eligibleSuperAdminIds)
      : Promise.resolve({ data: [], error: null }),
    eligibleLimitedAdminIds.length
      ? supabase.from("bot_users").select("telegram_id").in("linked_auth_user_id", eligibleLimitedAdminIds).eq("is_blocked", false).not("telegram_id", "is", null)
      : Promise.resolve({ data: [], error: null }),
    legacyIds.length
      ? supabase.from("bot_users").select("telegram_id").in("linked_auth_user_id", legacyIds).eq("is_blocked", false).not("telegram_id", "is", null)
      : Promise.resolve({ data: [], error: null }),
  ]);

  if (superAdminMappings.error || limitedAdminBotUsers.error || legacyBotUsers.error) {
    console.error("Admin notification skipped: Telegram administrator mappings could not be loaded.");
    return 0;
  }

  const mappedSuperAdminIds = new Set((superAdminMappings.data || []).map((row: any) => row.user_id));
  const fallbackSuperAdminIds = eligibleSuperAdminIds.filter((id: string) => !mappedSuperAdminIds.has(id));
  const fallbackSuperAdminBotUsers = fallbackSuperAdminIds.length
    ? await supabase.from("bot_users").select("telegram_id").in("linked_auth_user_id", fallbackSuperAdminIds).eq("is_blocked", false).not("telegram_id", "is", null)
    : { data: [], error: null };
  if (fallbackSuperAdminBotUsers.error) {
    console.error("Admin notification skipped: pre-link Super Admin identity could not be loaded.");
    return 0;
  }

  const telegramIds = [...new Set([
    ...(superAdminMappings.data || []).filter((row: any) => row.is_active === true).map((row: any) => Number(row.telegram_id)),
    ...(fallbackSuperAdminBotUsers.data || []).map((row: any) => Number(row.telegram_id)),
    ...(limitedAdminBotUsers.data || []).map((row: any) => Number(row.telegram_id)),
    ...(legacyBotUsers.data || []).map((row: any) => Number(row.telegram_id)),
  ].filter((id: number) => Number.isSafeInteger(id) && id > 0))];

  if (!telegramIds.length) return 0;
  const results = await Promise.all(telegramIds.map((telegramId) => send(telegramId, message, keyboard)));
  return results.filter((result: any) => result?.ok === true).length;
}

// ─── ROLE-SPECIFIC Main Menus ──────────────────────────
function clientMenuKeyboard(showAdmin = false) {
  const base = [
    [inlineBtn("📦 طلب تعزيز جديد", "menu_new_order")],
    [inlineBtn("📋 طلباتي", "menu_my_orders"), inlineBtn("💰 محفظتي", "menu_client_wallet")],
    [inlineBtn("💬 الدعم والمحادثات", "menu_chat")],
    [inlineBtn("🎮 الخدمات والأسعار", "menu_services")],
    [inlineBtn("🏪 سوق الحسابات", "menu_marketplace")],
    [inlineBtn("⚙️ الإعدادات", "menu_settings"), inlineBtn("ℹ️ المساعدة", "menu_help")],
  ];
  if (showAdmin) base.push([inlineBtn("🛡️ لوحة تحكم الأدمن", "admin_panel")]);
  return { inline_keyboard: base };
}

function boosterMenuKeyboard(showAdmin = false) {
  const base = [
    [inlineBtn("📋 طلباتي والمتاحة", "menu_my_orders")],
    [inlineBtn("🎮 ألعابي", "menu_my_games"), inlineBtn("📊 إنجازاتي", "menu_achievements")],
    [inlineBtn("💰 محفظتي", "menu_wallet")],
    [inlineBtn("🎮 الخدمات والأسعار", "menu_services")],
    [inlineBtn("🏆 المزادات", "menu_auctions")],
    [inlineBtn("🔑 حالة التحقق", "menu_kyc_status")],
    [inlineBtn("⚙️ الإعدادات", "menu_settings"), inlineBtn("ℹ️ المساعدة", "menu_help")],
  ];
  if (showAdmin) base.push([inlineBtn("🛡️ لوحة تحكم الأدمن", "admin_panel")]);
  return { inline_keyboard: base };
}

function marketerMenuKeyboard(showAdmin = false) {
  const base = [
    [inlineBtn("📢 إحالاتي", "menu_my_referrals"), inlineBtn("💰 أرباح التسويق", "menu_referral_earnings")],
    [inlineBtn("🎮 الخدمات والأسعار", "menu_services")],
    [inlineBtn("🏪 سوق الحسابات", "menu_marketplace")],
    [inlineBtn("⚙️ الإعدادات", "menu_settings"), inlineBtn("ℹ️ المساعدة", "menu_help")],
  ];
  if (showAdmin) base.push([inlineBtn("🛡️ لوحة تحكم الأدمن", "admin_panel")]);
  return { inline_keyboard: base };
}

function sellerMenuKeyboard(showAdmin = false) {
  const base = [
    [inlineBtn("📝 عرض حساب للبيع", "menu_sell_account")],
    [inlineBtn("🏪 سوق الحسابات", "menu_marketplace")],
    [inlineBtn("📋 طلباتي", "menu_my_orders"), inlineBtn("💰 محفظتي", "menu_wallet")],
    [inlineBtn("⚙️ الإعدادات", "menu_settings"), inlineBtn("ℹ️ المساعدة", "menu_help")],
  ];
  if (showAdmin) base.push([inlineBtn("🛡️ لوحة تحكم الأدمن", "admin_panel")]);
  return { inline_keyboard: base };
}

function boosterPendingMenuKeyboard() {
  return { inline_keyboard: [
    [inlineBtn("🔑 حالة التحقق", "menu_kyc_status")],
    [inlineBtn("🎮 الخدمات والأسعار", "menu_services")],
    [inlineBtn("⚙️ الإعدادات", "menu_settings")],
    [inlineBtn("ℹ️ المساعدة", "menu_help")],
  ]};
}

function getMenuKeyboard(userType: string, showAdmin = false) {
  if (showAdmin) {
    return {
      inline_keyboard: [
        [inlineBtn("🛡️ لوحة تحكم الإدارة", "admin_panel")],
        [inlineBtn("ℹ️ المساعدة", "menu_help"), inlineBtn("⚙️ الإعدادات", "menu_settings")],
      ],
    };
  }
  switch (userType) {
    case "booster": return boosterMenuKeyboard(false);
    case "client": return clientMenuKeyboard(false);
    case "marketer": return marketerMenuKeyboard(false);
    case "seller": return sellerMenuKeyboard(false);
    default: return clientMenuKeyboard(false);
  }
}

async function getBoosterKycStatus(botUserId: string): Promise<string | null> {
  const { data } = await supabase.from("kyc_verifications").select("status").eq("bot_user_id", botUserId).single();
  return data?.status || null;
}

function applyTelegramButtonOverrides(keyboard: any, overrides: Map<string, { id: string; label: string; enabled: boolean; order?: number }>) {
  if (!keyboard || !Array.isArray(keyboard.inline_keyboard)) return keyboard;
  return applyTelegramButtonOverridesToKeyboard(keyboard, overrides);
}

async function sendMainMenu(chatId: number, name: string, userType: string, botUserId?: string) {
  const typeLabels: Record<string, string> = { booster: "معزز 🎮", client: "عميل 👤", marketer: "مسوّق 📢", seller: "بائع 🏪" };
  const showAdmin = botUserId ? await isAdmin(botUserId) : false;

  // Check if booster has approved KYC
  if (!showAdmin && userType === "booster" && botUserId) {
    const kycStatus = await getBoosterKycStatus(botUserId);
    if (kycStatus !== "approved") {
      const statusMsg = !kycStatus
        ? `\n\n⚠️ <b>يجب إتمام التحقق (KYC) لتفعيل حسابك كمعزز.</b>\nاضغط "حالة التحقق" للبدء.`
        : kycStatus === "pending"
        ? `\n\n⏳ <b>طلب التحقق قيد المراجعة...</b>\nسيتم إشعارك فور اتخاذ القرار.`
        : `\n\n❌ <b>تم رفض طلب التحقق.</b>\nيمكنك إعادة التقديم من "حالة التحقق".`;
      
      await send(
        chatId,
        `🎮 <b>مرحباً ${name} في XproBOOST!</b>\n` +
        `📌 نوع الحساب: <b>${typeLabels[userType]}</b>` +
        statusMsg,
        boosterPendingMenuKeyboard()
      );
      return;
    }
  }

  await send(
    chatId,
    `🎮 <b>مرحباً ${name} في XproBOOST!</b>\n` +
    `📌 نوع الحساب: <b>${showAdmin ? "مدير النظام 🛡️" : (typeLabels[userType] || userType)}</b>\n` +
    `\nاختر من القائمة:`,
    applyTelegramButtonOverrides(getMenuKeyboard(userType, showAdmin), await getPublishedButtonOverrides(supabase, "telegram"))
  );
}

// ─── Booster Games Management ──────────────────────────
async function showMyGames(chatId: number, msgId: number, botUserId: string) {
  const { data: myGames } = await supabase
    .from("booster_games")
    .select("game_id, games:game_id(name)")
    .eq("bot_user_id", botUserId);

  const { data: allGames } = await supabase
    .from("games")
    .select("id, name")
    .eq("is_active", true)
    .order("name");

  const myGameIds = new Set((myGames || []).map(g => g.game_id));

  let text = `🎮 <b>ألعابي</b>\n\n`;
  if (myGames?.length) {
    text += `الألعاب المختارة:\n`;
    myGames.forEach((g) => {
      text += `  ✅ ${(g as any).games?.name || "لعبة"}\n`;
    });
  } else {
    text += `لم تختر أي ألعاب بعد.\n`;
  }
  text += `\nاختر ألعاباً لإضافتها أو إزالتها:`;

  const btns = (allGames || []).map(g => {
    const isSelected = myGameIds.has(g.id);
    return [inlineBtn(`${isSelected ? "✅" : "➕"} ${g.name}`, `toggle_game_${g.id}`)];
  });
  btns.push([inlineBtn("🏠 الرئيسية", "menu_main")]);

  await editMsg(chatId, msgId, text, { inline_keyboard: btns });
}

async function toggleBoosterGame(chatId: number, msgId: number, botUserId: string, gameId: string) {
  const { data: existing } = await supabase
    .from("booster_games")
    .select("id")
    .eq("bot_user_id", botUserId)
    .eq("game_id", gameId)
    .single();

  if (existing) {
    await supabase.from("booster_games").delete().eq("id", existing.id);
  } else {
    await supabase.from("booster_games").insert({ bot_user_id: botUserId, game_id: gameId });
  }

  await showMyGames(chatId, msgId, botUserId);
}

// ─── KYC Status ────────────────────────────────────────
async function showKYCStatus(chatId: number, msgId: number, botUserId: string) {
  const { data: kyc } = await supabase
    .from("kyc_verifications")
    .select("*")
    .eq("bot_user_id", botUserId)
    .single();

  const statusEmoji: Record<string, string> = { pending: "⏳", approved: "✅", rejected: "❌" };
  const statusLabel: Record<string, string> = { pending: "قيد المراجعة", approved: "مُعتمد", rejected: "مرفوض" };

  if (!kyc) {
    return editMsg(chatId, msgId,
      `🔑 <b>حالة التحقق (KYC)</b>\n\nلم تقم بتقديم طلب التحقق بعد.\nهل تريد البدء؟`,
      { inline_keyboard: [[inlineBtn("📝 بدء التحقق", "start_kyc")], [inlineBtn("🏠 الرئيسية", "menu_main")]] }
    );
  }

  let text = `🔑 <b>حالة التحقق (KYC)</b>\n\n`;
  text += `${statusEmoji[kyc.status] || "⏳"} الحالة: <b>${statusLabel[kyc.status] || kyc.status}</b>\n`;
  text += `👤 الاسم: ${kyc.full_name || "-"}\n`;
  text += `📧 الإيميل: ${kyc.email || "-"}\n`;
  text += `📸 صورة الهوية: ${kyc.id_photo_url ? "✅ تم الرفع" : "❌ لم يتم"}\n`;
  text += `🤳 السيلفي: ${kyc.selfie_photo_url ? "✅ تم الرفع" : "❌ لم يتم"}\n`;
  if (kyc.admin_notes) text += `📝 ملاحظات: ${kyc.admin_notes}\n`;

  const btns: any[][] = [];
  if (kyc.status === "rejected") {
    btns.push([inlineBtn("🔄 إعادة التقديم", "start_kyc")]);
  }
  btns.push([inlineBtn("🏠 الرئيسية", "menu_main")]);
  await editMsg(chatId, msgId, text, { inline_keyboard: btns });
}

// ─── Referral System ───────────────────────────────────
async function showMyReferrals(chatId: number, msgId: number, botUserId: string) {
  const { data: refCode } = await supabase.from("referral_codes").select("*").eq("bot_user_id", botUserId).single();
  const { data: referrals } = await supabase
    .from("referrals")
    .select("*, referred:referred_bot_user_id(username, first_name, created_at)")
    .eq("referrer_bot_user_id", botUserId)
    .order("created_at", { ascending: false })
    .limit(10);

  let text = `📢 <b>إحالاتي</b>\n\n`;
  if (refCode) {
    text += `📋 كود الإحالة: <code>${refCode.code}</code>\n`;
    text += `💰 نسبة العمولة: ${refCode.commission_rate}%\n`;
    text += `🔗 رابط البوت:\n<code>https://t.me/${TELEGRAM_BOT_USERNAME}?start=ref_${refCode.code}</code>\n\n`;
  }

  if (referrals?.length) {
    text += `<b>المستخدمون المُحالون (${referrals.length}):</b>\n`;
    referrals.forEach((r, i) => {
      const ref = (r as any).referred;
      text += `${i + 1}. ${ref?.first_name || ref?.username || "مستخدم"} — ${new Date(r.created_at).toLocaleDateString("ar")}\n`;
    });
  } else {
    text += `لا توجد إحالات بعد. شارك رابطك لكسب العمولات!`;
  }

  await editMsg(chatId, msgId, text, backBtn("menu_main"));
}

async function showReferralEarnings(chatId: number, msgId: number, botUserId: string) {
  const { data: earnings } = await supabase
    .from("referral_earnings")
    .select("*")
    .eq("referrer_bot_user_id", botUserId)
    .order("created_at", { ascending: false })
    .limit(10);

  const total = (earnings || []).reduce((s: number, e: any) => s + (e.amount || 0), 0);

  let text = `💰 <b>أرباح التسويق</b>\n\n`;
  text += `💵 إجمالي الأرباح: <b>$${total.toFixed(2)}</b>\n\n`;

  if (earnings?.length) {
    earnings.forEach((e, i) => {
      const src = e.source_type === "order" ? "📦 طلب" : "🏪 حساب";
      text += `${i + 1}. ${src} — $${e.amount} (${e.commission_rate}%)\n`;
      text += `   📅 ${new Date(e.created_at).toLocaleDateString("ar")}\n\n`;
    });
  } else {
    text += `لا توجد أرباح بعد.`;
  }

  await editMsg(chatId, msgId, text, backBtn("menu_main"));
}

// ─── Services ──────────────────────────────────────────
async function showGames(chatId: number, msgId: number, action: string, requestedPage = 0) {
  const pageSize = 8;
  const requested = Math.max(0, Math.floor(Number.isFinite(requestedPage) ? requestedPage : 0));
  const { data: initialGames, count, error } = await supabase
    .from("games").select("id, name", { count: "exact" }).eq("is_active", true)
    .order("name").range(requested * pageSize, (requested + 1) * pageSize - 1);
  if (error) throw error;
  const total = count ?? 0;
  if (!total) return editMsg(chatId, msgId, "❌ لا توجد ألعاب متاحة حالياً.", backBtn("menu_main"));

  const totalPages = Math.ceil(total / pageSize);
  const page = Math.min(requested, totalPages - 1);
  let pageGames = initialGames ?? [];
  if (page !== requested) {
    const { data, error: pageError } = await supabase
      .from("games").select("id, name").eq("is_active", true).order("name")
      .range(page * pageSize, (page + 1) * pageSize - 1);
    if (pageError) throw pageError;
    pageGames = data ?? [];
  }

  const keyboard = pageGames.map(g => [inlineBtn(`🎮 ${g.name}`, `${action}_${g.id}`)]);
  const navigation = [];
  if (page > 0) navigation.push(inlineBtn("⬅️ السابق", `svc_games_page_${action}_${page - 1}`));
  if (page + 1 < totalPages) navigation.push(inlineBtn("التالي ➡️", `svc_games_page_${action}_${page + 1}`));
  if (navigation.length) keyboard.push(navigation);
  keyboard.push([inlineBtn("🔙 القائمة الرئيسية", "menu_main")]);
  await editMsg(chatId, msgId, `<b>اختر اللعبة:</b>\nالصفحة ${page + 1} من ${totalPages} • إجمالي الألعاب: ${total}`, { inline_keyboard: keyboard });
}

async function showServices(chatId: number, msgId: number, gameId: string, requestedPage = 0) {
  const pageSize = 5;
  const requested = Math.max(0, Math.floor(Number.isFinite(requestedPage) ? requestedPage : 0));
  const { data: game, error: gameError } = await supabase.from("games").select("name")
    .eq("id", gameId).eq("is_active", true).maybeSingle();
  if (gameError) throw gameError;
  if (!game) return editMsg(chatId, msgId, "❌ اللعبة غير متاحة حالياً.", backBtn("menu_services"));

  const loadServices = (page: number) => supabase.from("services")
    .select("id, name, base_price, pricing_type, unit_label, description", { count: "exact" })
    .eq("game_id", gameId).eq("is_active", true).order("sort_order").order("id")
    .range(page * pageSize, (page + 1) * pageSize - 1);
  const initial = await loadServices(requested);
  if (initial.error) throw initial.error;
  const total = initial.count ?? 0;
  if (!total) return editMsg(chatId, msgId, `❌ لا توجد خدمات متاحة لـ ${game.name}.`, backBtn("menu_services"));

  const totalPages = Math.ceil(total / pageSize);
  const page = Math.min(requested, totalPages - 1);
  let pageServices = initial.data ?? [];
  if (page !== requested) {
    const result = await loadServices(page);
    if (result.error) throw result.error;
    pageServices = result.data ?? [];
  }

  let text = `<b>🎮 خدمات ${game.name}:</b>\nالصفحة ${page + 1} من ${totalPages} • إجمالي الخدمات: ${total}\n\n`;
  pageServices.forEach((s, i) => {
    text += `${page * pageSize + i + 1}. <b>${s.name}</b>\n   💲 السعر: ${s.base_price}`;
    if (s.unit_label) text += ` / ${s.unit_label}`;
    text += `\n`;
    if (s.description) text += `   📝 ${String(s.description).slice(0, 180)}\n`;
    text += `\n`;
  });

  const keyboard = [[inlineBtn("📦 طلب من هذه اللعبة", `game_order_${gameId}`)]];
  const navigation = [];
  if (page > 0) navigation.push(inlineBtn("⬅️ السابق", `svc_page_${gameId}_${page - 1}`));
  if (page + 1 < totalPages) navigation.push(inlineBtn("التالي ➡️", `svc_page_${gameId}_${page + 1}`));
  if (navigation.length) keyboard.push(navigation);
  keyboard.push([inlineBtn("🔙 الألعاب", "menu_services"), inlineBtn("🏠 الرئيسية", "menu_main")]);
  await editMsg(chatId, msgId, text, { inline_keyboard: keyboard });
}

// ─── Smart Quantity Config ──────────────────────────────
function getQuantityConfig(service: any) {
  if (!service) return { min: 1, max: 50, step: 1, presets: [1, 5, 10, 20, 50] };
  const unit = (service.unit_label || "").toLowerCase();
  const name = (service.name || "").toLowerCase();

  if (unit.includes("trophy") || unit.includes("كأس") || name.includes("trophy") || name.includes("كأس"))
    return { min: 100, max: 100000, step: 100, presets: [500, 1000, 2000, 5000, 10000, 20000, 50000] };
  if (unit.includes("star") || unit.includes("نجم"))
    return { min: 1, max: 500, step: 1, presets: [5, 10, 25, 50, 100, 200] };
  if (unit.includes("rank") || unit.includes("رانك") || unit.includes("tier"))
    return { min: 1, max: 30, step: 1, presets: [1, 2, 3, 5, 10, 15] };
  if (unit.includes("win") || unit.includes("انتصار") || unit.includes("فوز"))
    return { min: 1, max: 200, step: 1, presets: [3, 5, 10, 20, 50, 100] };
  if (unit.includes("prestige") || unit.includes("برستيج") || name.includes("prestige"))
    return { min: 1, max: 100, step: 1, presets: [1, 2, 3, 5, 10, 20] };
  if (unit.includes("level") || unit.includes("مستوى") || unit.includes("لفل"))
    return { min: 1, max: 500, step: 1, presets: [5, 10, 25, 50, 100, 200] };
  if (unit.includes("point") || unit.includes("نقط"))
    return { min: 10, max: 50000, step: 10, presets: [100, 500, 1000, 2500, 5000] };
  if (unit.includes("hour") || unit.includes("ساع"))
    return { min: 1, max: 100, step: 1, presets: [1, 2, 3, 5, 10, 20] };
  if (unit.includes("match") || unit.includes("مبار"))
    return { min: 1, max: 100, step: 1, presets: [3, 5, 10, 15, 20, 30] };
  return { min: 1, max: 100, step: 1, presets: [1, 2, 3, 5, 10, 20, 50] };
}

function fmtNum(n: number) { return n >= 1000 ? `${(n / 1000).toFixed(n % 1000 === 0 ? 0 : 1)}K` : n.toString(); }

const EGP_RATE = 50;
function fmtPrice(usd: number, decimals = 2) {
  const egp = Math.round(usd * EGP_RATE);
  return `$${usd.toFixed(decimals)} (${egp} ج.م)`;
}

function calcPrice(service: any, qty: number, mods: any[], discountPct = 0) {
  const base = +service.base_price * qty * +service.difficulty_multiplier;
  const modPct = mods.reduce((s: number, m: any) => s + +m.percentage_increase, 0);
  const modAmt = base * (modPct / 100);
  const subtotal = base + modAmt;
  const discountAmt = subtotal * (discountPct / 100);
  const raw = subtotal - discountAmt;
  const final = Math.max(raw, 5);
  const commRate = +service.commission_rate / 100;
  const commission = final * commRate;
  const boosterProfit = final - commission;
  const estHours = Math.ceil(qty * +service.difficulty_multiplier * (mods.length > 0 ? 0.8 : 1) * 6);
  return { base, modAmt, modPct, discountPct, discountAmt, subtotal, final, commission, commRate: +service.commission_rate, boosterProfit, estHours };
}

async function getDiscountForQuantity(qty: number): Promise<{ name: string; discount_percentage: number }> {
  const { data } = await supabase.from("discount_tiers")
    .select("name, discount_percentage, min_quantity, max_quantity")
    .eq("is_active", true)
    .lte("min_quantity", qty)
    .order("min_quantity", { ascending: false })
    .limit(10);
  if (!data?.length) return { name: "", discount_percentage: 0 };
  // Find the tier where qty is within range
  const tier = data.find((t: any) => qty >= +t.min_quantity && (t.max_quantity === null || qty <= +t.max_quantity));
  return tier ? { name: tier.name, discount_percentage: +tier.discount_percentage } : { name: "", discount_percentage: 0 };
}

// ─── Coupon Validation ─────────────────────────────────
async function validateCoupon(code: string, orderAmount: number): Promise<{ valid: boolean; error?: string; coupon?: any; discountAmount?: number }> {
  const { data, error } = await supabase.from("discount_coupons")
    .select("*").eq("code", code.toUpperCase().trim()).eq("is_active", true).single();
  if (error || !data) return { valid: false, error: "❌ كود غير صالح أو غير موجود" };
  if (data.expires_at && new Date(data.expires_at) < new Date()) return { valid: false, error: "⏰ هذا الكوبون منتهي الصلاحية" };
  if (data.max_uses !== null && data.used_count >= data.max_uses) return { valid: false, error: "🚫 تم استنفاذ عدد الاستخدامات" };
  if (data.min_order_amount > 0 && orderAmount < +data.min_order_amount) return { valid: false, error: `💰 الحد الأدنى للطلب: ${fmtPrice(+data.min_order_amount)}` };
  
  let discountAmount = 0;
  if (data.discount_type === "percentage") {
    discountAmount = orderAmount * (+data.discount_value / 100);
    if (data.max_discount_amount && discountAmount > +data.max_discount_amount) discountAmount = +data.max_discount_amount;
  } else {
    discountAmount = Math.min(+data.discount_value, orderAmount);
  }
  return { valid: true, coupon: data, discountAmount };
}

async function showOrderServices(chatId: number, msgId: number, gameId: string, requestedPage = 0) {
  const pageSize = 5;
  const requested = Math.max(0, Math.floor(Number.isFinite(requestedPage) ? requestedPage : 0));
  console.log(`[showOrderServices] START gameId=${gameId} page=${requested} chatId=${chatId} msgId=${msgId}`);
  try {
    const { data: game, error: gameErr } = await supabase.from("games")
      .select("name").eq("id", gameId).eq("is_active", true).maybeSingle();
    if (gameErr) throw gameErr;
    if (!game) return editMsg(chatId, msgId, "❌ اللعبة غير متاحة حالياً.", backBtn("menu_new_order"));

    const loadServices = (page: number) => supabase.from("services")
      .select("id, name, base_price, unit_label, description, service_type, difficulty_multiplier, commission_rate", { count: "exact" })
      .eq("game_id", gameId).eq("is_active", true).order("sort_order").order("id")
      .range(page * pageSize, (page + 1) * pageSize - 1);
    const initial = await loadServices(requested);
    if (initial.error) throw initial.error;
    const total = initial.count ?? 0;
    if (!total) return editMsg(chatId, msgId,
      `❌ لا توجد خدمات متاحة لـ <b>${game.name || "هذه اللعبة"}</b> حالياً.`,
      backBtn("menu_new_order"));

    const totalPages = Math.ceil(total / pageSize);
    const page = Math.min(requested, totalPages - 1);
    let services = initial.data ?? [];
    if (page !== requested) {
      const result = await loadServices(page);
      if (result.error) throw result.error;
      services = result.data ?? [];
    }

    userStates[chatId] = { ...userStates[chatId], orderGameId: gameId, orderGameName: game.name || "" };
    await saveState(chatId);

    const typeIcons: Record<string, string> = {
      rank_boost: "🏆", win_boost: "⚔️", level_boost: "📈", prestige: "👑",
      trophy_push: "🏅", coaching: "🎓", account_setup: "⚙️"
    };
    let text = `🎮 <b>${game.name} — اختر الخدمة</b>\nالصفحة ${page + 1} من ${totalPages} • إجمالي الخدمات: ${total}\n\n`;
    text += `━━━━━━━━━━━━━━━━━━\n`;
    services.forEach((s, i) => {
      const icon = typeIcons[s.service_type] || "⚡";
      const qc = getQuantityConfig(s);
      text += `${page * pageSize + i + 1}. ${icon} <b>${s.name}</b>\n`;
      text += `   💲 ${fmtPrice(+s.base_price, 0)}/${s.unit_label || "وحدة"} • ${fmtNum(qc.min)}-${fmtNum(qc.max)}\n`;
      if (s.description) text += `   📝 <i>${String(s.description).slice(0, 160)}</i>\n`;
      text += `\n`;
    });

    const btns = services.map(s => {
      const icon = typeIcons[s.service_type] || "⚡";
      return [inlineBtn(`${icon} ${String(s.name).slice(0, 35)} — ${fmtPrice(+s.base_price, 0)}`, `os_${s.id}`)];
    });
    const navigation = [];
    if (page > 0) navigation.push(inlineBtn("⬅️ السابق", `os_page_${gameId}_${page - 1}`));
    if (page + 1 < totalPages) navigation.push(inlineBtn("التالي ➡️", `os_page_${gameId}_${page + 1}`));
    if (navigation.length) btns.push(navigation);
    btns.push([inlineBtn("🔙 الألعاب", "menu_new_order"), inlineBtn("🏠 الرئيسية", "menu_main")]);

    const result = await editMsg(chatId, msgId, text, { inline_keyboard: btns });
    console.log(`[showOrderServices] page=${page + 1}/${totalPages} services=${services.length} ok=${result?.ok}`);
  } catch (err) {
    console.error(`[showOrderServices] EXCEPTION:`, err);
    await send(chatId, "❌ حدث خطأ أثناء تحميل الخدمات. حاول مرة أخرى.");
  }
}

async function showOrderQuantity(chatId: number, msgId: number, gameId: string, serviceId: string) {
  const { data: service } = await supabase.from("services").select("*").eq("id", serviceId).single();
  const { data: game } = await supabase.from("games").select("name").eq("id", gameId).single();
  if (!service) return editMsg(chatId, msgId, "❌ الخدمة غير موجودة.", backBtn("menu_new_order"));

  const qc = getQuantityConfig(service);
  const defaultQty = qc.presets[0] || qc.min;

  userStates[chatId] = {
    step: "order_qty",
    gameId, gameName: game?.name || "", serviceId,
    serviceName: service.name, service,
    quantity: defaultQty, selectedModifiers: []
  };
  await saveState(chatId);

  let text = `📊 <b>حدد الكمية</b>\n\n`;
  text += `🎮 ${game?.name} → ${service.name}\n`;
  text += `💲 سعر الوحدة: ${fmtPrice(+service.base_price)}/${service.unit_label}\n`;
  text += `📏 النطاق: <b>${fmtNum(qc.min)} — ${fmtNum(qc.max)}</b> ${service.unit_label}\n\n`;

  const discount = await getDiscountForQuantity(defaultQty);
  const price = calcPrice(service, defaultQty, [], discount.discount_percentage);
  text += `━━━━━━━━━━━━━━━━━━\n`;
  text += `📦 الكمية: <b>${fmtNum(defaultQty)} ${service.unit_label}</b>\n`;
  if (discount.discount_percentage > 0) text += `🏷 خصم الكمية: <b>-${discount.discount_percentage}%</b>\n`;
  text += `💰 السعر: <b>${fmtPrice(price.final)}</b>\n`;
  text += `⏱ الوقت: ~${price.estHours} ساعة\n`;
  text += `━━━━━━━━━━━━━━━━━━\n\n`;
  text += `🔢 اختر كمية سريعة أو أرسل رقم مخصص:`;

  const presetBtns: any[][] = [];
  for (let i = 0; i < qc.presets.length; i += 3) {
    presetBtns.push(
      qc.presets.slice(i, i + 3).map(v => inlineBtn(`${fmtNum(v)}`, `oqty_${v}`))
    );
  }
  presetBtns.push([inlineBtn("✏️ كمية مخصصة", `oqty_custom`)]);
  presetBtns.push([inlineBtn("⚡ التالي — الإضافات", `om_${serviceId}`)]);
  presetBtns.push([inlineBtn("🔙 الخدمات", `game_order_${gameId}`), inlineBtn("🏠 الرئيسية", "menu_main")]);

  await editMsg(chatId, msgId, text, { inline_keyboard: presetBtns });
}

async function showOrderModifiers(chatId: number, msgId: number, gameId: string, serviceId: string) {
  const state = userStates[chatId];
  const { data: mods } = await supabase.from("dynamic_modifiers").select("*").eq("is_active", true).order("sort_order");
  const { data: service } = await supabase.from("services").select("*").eq("id", serviceId).single();

  if (!mods?.length || !service) {
    return showOrderSummary(chatId, msgId, gameId, serviceId);
  }

  const qty = state?.quantity || 1;
  const selectedMods = state?.selectedModifiers || [];
  const activeMods = mods.filter((m: any) => selectedMods.includes(m.id));
  const discount = await getDiscountForQuantity(qty);
  const price = calcPrice(service, qty, activeMods, discount.discount_percentage);

  let text = `⚡ <b>إضافات ومعدّلات</b>\n\n`;
  text += `🎮 ${state?.gameName || ""} → ${service.name}\n`;
  text += `📦 الكمية: ${fmtNum(qty)} ${service.unit_label}\n`;
  if (discount.discount_percentage > 0) text += `🏷 خصم: <b>-${discount.discount_percentage}%</b>\n`;
  text += `💰 السعر الحالي: <b>${fmtPrice(price.final)}</b>\n\n`;
  text += `━━━━━━━━━━━━━━━━━━\n`;
  text += `اختر الإضافات المطلوبة:\n\n`;

  mods.forEach((m: any) => {
    const isOn = selectedMods.includes(m.id);
    const addCost = price.base * (+m.percentage_increase / 100);
    text += `${isOn ? "✅" : "⬜"} <b>${m.name_ar || m.name}</b> (+${m.percentage_increase}%)`;
    if (isOn) text += ` → +${fmtPrice(addCost)}`;
    text += `\n`;
    if (m.description) text += `   <i>${m.description}</i>\n`;
  });

  if (price.modPct > 0) {
    text += `\n━━━━━━━━━━━━━━━━━━\n`;
    text += `📈 إجمالي الزيادة: <b>+${price.modPct}%</b> (+${fmtPrice(price.modAmt)})\n`;
    text += `💰 السعر النهائي: <b>${fmtPrice(price.final)}</b>\n`;
  }

  const btns = mods.map((m: any) => {
    const isOn = selectedMods.includes(m.id);
    return [inlineBtn(`${isOn ? "✅" : "➕"} ${m.name_ar || m.name} (+${m.percentage_increase}%)`, `otoggle_${m.id}`)];
  });
  btns.push([inlineBtn("📋 التالي — ملخص الطلب", `ou_${serviceId}`)]);
  btns.push([inlineBtn("🔙 الكمية", `os_${serviceId}`), inlineBtn("🏠 الرئيسية", "menu_main")]);

  await editMsg(chatId, msgId, text, { inline_keyboard: btns });
}

async function showOrderSummary(chatId: number, msgId: number, gameId: string, serviceId: string) {
  const state = userStates[chatId];
  const { data: service } = await supabase.from("services").select("*").eq("id", serviceId).single();
  const { data: game } = await supabase.from("games").select("name").eq("id", gameId).single();
  if (!service) return editMsg(chatId, msgId, "❌ خطأ", backBtn("menu_main"));

  const qty = state?.quantity || 1;
  const selectedModIds = state?.selectedModifiers || [];
  const { data: allMods } = await supabase.from("dynamic_modifiers").select("*").eq("is_active", true);
  const activeMods = (allMods || []).filter((m: any) => selectedModIds.includes(m.id));
  const discount = await getDiscountForQuantity(qty);
  let price = calcPrice(service, qty, activeMods, discount.discount_percentage);

  // Apply coupon if exists
  let couponDiscount = 0;
  const couponCode = state?.couponCode;
  let couponInfo = "";
  if (couponCode) {
    const cv = await validateCoupon(couponCode, price.final);
    if (cv.valid && cv.discountAmount) {
      couponDiscount = cv.discountAmount;
      const afterCoupon = Math.max(price.final - couponDiscount, 5);
      couponInfo = `\n   🎟 <b>كوبون (${couponCode}):</b> -${fmtPrice(couponDiscount)}\n`;
      price = { ...price, final: afterCoupon };
    }
  }

  let text = `🛒 <b>ملخص الطلب</b>\n\n`;
  text += `━━━━━━━━━━━━━━━━━━\n`;
  text += `🎮 اللعبة: <b>${game?.name}</b>\n`;
  text += `⚡ الخدمة: <b>${service.name}</b>\n`;
  text += `📦 الكمية: <b>${fmtNum(qty)} ${service.unit_label}</b>\n`;
  text += `━━━━━━━━━━━━━━━━━━\n\n`;

  text += `💲 <b>تفاصيل السعر:</b>\n`;
  text += `   📊 ${fmtNum(qty)} × ${fmtPrice(+service.base_price)} × ${service.difficulty_multiplier} = <b>${fmtPrice(price.base)}</b>\n`;

  if (activeMods.length > 0) {
    text += `\n   ⚡ <b>الإضافات:</b>\n`;
    activeMods.forEach((m: any) => {
      const cost = price.base * (+m.percentage_increase / 100);
      text += `   • ${m.name_ar || m.name} (+${m.percentage_increase}%) = +${fmtPrice(cost)}\n`;
    });
    text += `   📈 إجمالي الإضافات: +${fmtPrice(price.modAmt)}\n`;
  }

  if (discount.discount_percentage > 0) {
    text += `\n   🏷 <b>خصم الكمية (${discount.name}):</b> -${discount.discount_percentage}% = -${fmtPrice(price.discountAmt)}\n`;
  }

  if (couponInfo) text += couponInfo;

  text += `\n━━━━━━━━━━━━━━━━━━\n`;
  text += `💰 <b>السعر النهائي: ${fmtPrice(price.final)}</b>\n`;
  const totalSaved = price.discountAmt + couponDiscount;
  if (totalSaved > 0) text += `🏷 وفّرت: <b>${fmtPrice(totalSaved)}</b>\n`;
  text += `⏱ الوقت المتوقع: ~${price.estHours} ساعة\n`;
  text += `━━━━━━━━━━━━━━━━━━\n\n`;

  if (state?.notes) {
    text += `📝 ملاحظات: ${state.notes}\n\n`;
  }

  text += `⚠️ <b>هل تؤكد الطلب؟</b>\n`;
  text += `💳 بعد التأكيد، ستختار طريقة الدفع.`;

  const btns: any[][] = [
    [inlineBtn("📝 إضافة ملاحظة", `on_${serviceId}`)],
    [inlineBtn(couponCode ? `🎟 تغيير الكوبون (${couponCode})` : "🎟 إدخال كوبون خصم", `ocp_${serviceId}`)],
    [inlineBtn("✅ تأكيد الطلب", `oc_${serviceId}`), inlineBtn("❌ إلغاء", "menu_main")],
    [inlineBtn("🔙 الإضافات", `om_${serviceId}`)],
  ];
  if (couponCode) {
    btns.splice(1, 0, [inlineBtn("🗑 إزالة الكوبون", `orc_${serviceId}`)]);
  }

  // Store final price in state for wallet check
  userStates[chatId] = { ...userStates[chatId], orderPrice: price.final };
  await saveState(chatId);

  await editMsg(chatId, msgId, text, { inline_keyboard: btns });
}

// ─── Payment Method Selection ─────────────────────────
async function showPaymentMethodSelection(chatId: number, msgId: number, gameId: string, serviceId: string) {
  const state = userStates[chatId];
  const botUserId = state?.botUserId || "";
  
  // Wallet checkout remains read-only until an atomic debit + order-creation RPC is available.
  // The callback is also rejected server-side in placeSmartOrder to prevent forged/stale buttons.
  // Get wallet balance
  const { data: wallet } = await supabase.from("wallets").select("balance").eq("bot_user_id", botUserId).single();
  const walletBalance = wallet?.balance || 0;
  
  // Get order price from state
  const orderPrice = state?.orderPrice || 0;
  
  const { data: methods } = await supabase.from("payment_methods")
    .select("id, name, name_ar, icon, type").eq("is_active", true).order("sort_order");

  if (!methods?.length && walletBalance < orderPrice) {
    // No payment methods configured and no wallet balance
    const state = userStates[chatId];
    return placeSmartOrder(chatId, msgId, gameId, serviceId, botUserId, null);
  }

  let text = `💳 <b>اختر طريقة الدفع</b>\n\n`;
  
  // Show wallet balance if available
  if (walletBalance > 0) {
    text += `💰 رصيد محفظتك: <b>$${walletBalance.toFixed(2)}</b>\n`;
    if (walletBalance >= orderPrice) {
      text += `✅ يمكنك الدفع من محفظتك\n`;
    } else {
      text += `⚠️ رصيدك أقل من المبلغ المطلوب ($${orderPrice.toFixed(2)})\n`;
    }
    text += `\n`;
  }
  
  text += `━━━━━━━━━━━━━━━━━━\n`;
  if (methods?.length) {
    methods.forEach(m => {
      const typeBadge = m.type === "online" ? "🌐 أونلاين" : "📱 تحويل يدوي";
      text += `${m.icon} <b>${m.name_ar}</b> — ${typeBadge}\n`;
    });
    text += `━━━━━━━━━━━━━━━━━━\n`;
  }

  const btns: any[][] = [];
  
  // Do not offer wallet payment until debit + order creation are one atomic database operation.
  if (walletBalance > 0) {
    text += `ℹ️ الدفع من المحفظة متوقف مؤقتًا لحماية الرصيد حتى تفعيل المعالجة الآمنة.\n\n`;
  }
  
  // Use short callback: opm_{methodId} (max 4+36=40 bytes)
  if (methods?.length) {
    methods.forEach(m => btns.push([inlineBtn(`${m.icon} ${m.name_ar}`, `opm_${m.id}`)]));
  }
  
  btns.push([inlineBtn("🔙 ملخص الطلب", `ou_${serviceId}`), inlineBtn("❌ إلغاء", "menu_main")]);

  await editMsg(chatId, msgId, text, { inline_keyboard: btns });
}

async function placeSmartOrder(chatId: number, msgId: number, gameId: string, serviceId: string, botUserId: string, paymentMethodId: string | null = null) {
  if (paymentMethodId === "wallet") {
    return editMsg(chatId, msgId, "⚠️ الدفع من المحفظة متوقف مؤقتًا لحماية رصيدك. اختر وسيلة دفع أخرى.", backBtn(`oc_${serviceId}`));
  }
  const state = userStates[chatId];
  const { data: service } = await supabase.from("services").select("*").eq("id", serviceId).single();
  const { data: game } = await supabase.from("games").select("name").eq("id", gameId).single();
  if (!service) return editMsg(chatId, msgId, "❌ خطأ", backBtn("menu_main"));

  const qty = state?.quantity || 1;
  const selectedModIds = state?.selectedModifiers || [];
  const { data: allMods } = await supabase.from("dynamic_modifiers").select("*").eq("is_active", true);
  const activeMods = (allMods || []).filter((m: any) => selectedModIds.includes(m.id));
  const discount = await getDiscountForQuantity(qty);
  let price = calcPrice(service, qty, activeMods, discount.discount_percentage);

  // Apply coupon
  let couponDiscount = 0;
  const couponCode = state?.couponCode || null;
  if (couponCode) {
    const cv = await validateCoupon(couponCode, price.final);
    if (cv.valid && cv.discountAmount) {
      couponDiscount = cv.discountAmount;
      const afterCoupon = Math.max(price.final - couponDiscount, 5);
      const commRate = +service.commission_rate / 100;
      const commission = afterCoupon * commRate;
      price = { ...price, final: afterCoupon, commission, boosterProfit: afterCoupon - commission };
      // Increment used_count
      await supabase.from("discount_coupons").update({ used_count: cv.coupon.used_count + 1 }).eq("id", cv.coupon.id);
    }
  }

  // Wallet debits are disabled until a database RPC can atomically debit and create the order.
  const paidFromWallet = false;

  // Ensure package exists
  const pkgName = `${service.name} × ${fmtNum(qty)}`;
  let pkgId: string;

  const { data: existingPkg } = await supabase.from("packages")
    .select("id").eq("game_id", gameId).eq("name", pkgName).single();

  if (existingPkg) {
    pkgId = existingPkg.id;
    await supabase.from("packages").update({ price: price.final }).eq("id", pkgId);
  } else {
    const { data: newPkg } = await supabase.from("packages")
      .insert({ game_id: gameId, name: pkgName, price: price.final, description: service.name })
      .select("id").single();
    pkgId = newPkg!.id;
  }

  // Check referral
  const { data: referral } = await supabase.from("referrals")
    .select("referrer_bot_user_id").eq("referred_bot_user_id", botUserId).single();

  const orderData: any = {
    bot_user_id: botUserId,
    package_id: pkgId,
    service_id: serviceId,
    status: paidFromWallet ? "new" : "pending_payment", // Auto-approve wallet payments
    quantity: qty,
    selected_modifiers: selectedModIds,
    base_amount: price.base,
    final_price: price.final,
    commission_rate: price.commRate,
    commission_amount: price.commission,
    booster_profit: price.boosterProfit,
    estimated_hours: price.estHours,
    notes: state?.notes || null,
    coupon_code: couponCode,
    coupon_discount: couponDiscount,
    payment_method_id: paidFromWallet ? null : (paymentMethodId || null),
  };
  if (referral) orderData.referred_by_bot_user_id = referral.referrer_bot_user_id;

  const { data: order, error } = await supabase.from("orders").insert(orderData).select("id").single();
  if (error) return editMsg(chatId, msgId, `❌ حدث خطأ: ${error.message}`, backBtn("menu_main"));

  // Track referral earnings
  if (referral) {
    const { data: refCode } = await supabase.from("referral_codes")
      .select("commission_rate").eq("bot_user_id", referral.referrer_bot_user_id).single();
    const rate = refCode?.commission_rate || 5;
    const refEarning = price.final * (rate / 100);
    await supabase.from("referral_earnings").insert({
      referrer_bot_user_id: referral.referrer_bot_user_id,
      order_id: order!.id,
      amount: refEarning,
      commission_rate: rate,
      source_type: "order",
    });
  }

  await clearPersistedState(chatId);

  const gameName = game?.name || "";
  const egpPrice = Math.round(price.final * EGP_RATE);

  // Different message for wallet payments
  if (paidFromWallet) {
    let walletText = `✅ <b>تم إنشاء الطلب والدفع بنجاح!</b>\n\n`;
    walletText += `━━━━━━━━━━━━━━━━━━\n`;
    walletText += `🎮 ${gameName} → ${service.name}\n`;
    walletText += `📦 ${fmtNum(qty)} ${service.unit_label}\n`;
    if (activeMods.length) walletText += `⚡ ${activeMods.map((m: any) => m.name_ar || m.name).join("، ")}\n`;
    walletText += `💰 ${fmtPrice(price.final)}\n`;
    walletText += `📋 رقم الطلب: <code>${order!.id.slice(0, 8)}</code>\n`;
    walletText += `━━━━━━━━━━━━━━━━━━\n\n`;
    walletText += `💰 <b>تم خصم المبلغ من محفظتك</b>\n\n`;
    walletText += `✅ جاري تعيين معزز محترف لطلبك\n`;
    walletText += `⚡ سنخبرك فور البدء بالعمل!`;

    await editMsg(chatId, msgId, walletText, {
      inline_keyboard: [
        [inlineBtn("💰 محفظتي", "menu_client_wallet")],
        [inlineBtn("📋 طلباتي", "menu_my_orders"), inlineBtn("🏠 الرئيسية", "menu_main")],
      ],
    });

    // Notify admin
const { data: clientBu } = await supabase.from("bot_users").select("first_name, username").eq("id", botUserId).single();
    const clientName = clientBu?.username ? `@${clientBu.username}` : clientBu?.first_name || "عميل";
    
    await sendToAdmins(
      `💰 <b>طلب جديد مدفوع من المحفظة!</b>\n\n` +
      `👤 العميل: ${clientName}\n` +
      `🎮 ${gameName} → ${service.name}\n` +
      `📦 ${fmtNum(qty)} ${service.unit_label}\n` +
      `💰 ${fmtPrice(price.final)}\n` +
      `📋 رقم الطلب: <code>${order!.id.slice(0, 8)}</code>\n\n` +
      `✅ تم الدفع من المحفظة\n` +
      `🎯 يحتاج لتعيين معزز`,
      { inline_keyboard: [[inlineBtn("📦 إدارة الطلبات", "adm_orders")]] }
    );
    return;
  }

  // Get selected payment method details
  let pmInfo = "";
  if (paymentMethodId) {
    const { data: pm } = await supabase.from("payment_methods").select("*").eq("id", paymentMethodId).single();
    if (pm) {
      pmInfo += `💳 <b>طريقة الدفع: ${pm.icon} ${pm.name_ar}</b>\n`;
      const details = pm.details as Record<string, string>;
      if (details && Object.keys(details).length > 0) {
        Object.entries(details).forEach(([k, v]) => {
          pmInfo += `   📌 ${k}: <code>${v}</code>\n`;
        });
      }
      if (pm.instructions_ar) pmInfo += `\n📝 ${pm.instructions_ar}\n`;
      pmInfo += `\n💲 المبلغ المطلوب: <b>${egpPrice} ج.م</b>\n`;
    }
  }
  if (!pmInfo) {
    pmInfo += `💳 <b>تفاصيل الدفع:</b>\n`;
    pmInfo += `💲 المبلغ المطلوب: <b>${egpPrice} ج.م</b>\n`;
  }

  // Show payment instructions to client
  let confirmText = `✅ <b>تم إنشاء الطلب بنجاح!</b>\n\n`;
  confirmText += `━━━━━━━━━━━━━━━━━━\n`;
  confirmText += `🎮 ${gameName} → ${service.name}\n`;
  confirmText += `📦 ${fmtNum(qty)} ${service.unit_label}\n`;
  if (activeMods.length) confirmText += `⚡ ${activeMods.map((m: any) => m.name_ar || m.name).join("، ")}\n`;
  confirmText += `💰 ${fmtPrice(price.final)}\n`;
  confirmText += `📋 رقم الطلب: <code>${order!.id.slice(0, 8)}</code>\n`;
  confirmText += `━━━━━━━━━━━━━━━━━━\n\n`;
  confirmText += pmInfo + `\n`;
  confirmText += `⚠️ <b>بعد الدفع:</b>\n`;
  confirmText += `1️⃣ اضغط "📸 إرسال إثبات الدفع" أدناه\n`;
  confirmText += `2️⃣ أرسل صورة إيصال التحويل\n`;
  confirmText += `3️⃣ سيقوم الأدمن بالتحقق وتعيين معزز\n`;

  await editMsg(chatId, msgId, confirmText, {
    inline_keyboard: [
      [inlineBtn("📸 إرسال إثبات الدفع", `pp_upload_${order!.id}`)],
      [inlineBtn("💳 تأكيد بدون إثبات", `payment_confirm_${order!.id}`)],
      [inlineBtn("💬 تواصل مع الدعم", "menu_chat")],
      [inlineBtn("📋 طلباتي", "menu_my_orders"), inlineBtn("🏠 الرئيسية", "menu_main")],
    ],
  });

  // Notify admin about new order
const { data: clientBu } = await supabase.from("bot_users").select("first_name, username").eq("id", botUserId).single();
  const clientName = clientBu?.username ? `@${clientBu.username}` : clientBu?.first_name || "عميل";
  
  await sendToAdmins(
    `🔔 <b>طلب جديد بانتظار الدفع!</b>\n\n` +
    `👤 العميل: ${clientName}\n` +
    `🎮 ${gameName} → ${service.name}\n` +
    `📦 ${fmtNum(qty)} ${service.unit_label}\n` +
    `💰 ${fmtPrice(price.final)}\n` +
    `📋 رقم الطلب: <code>${order!.id.slice(0, 8)}</code>\n\n` +
    `⏳ ينتظر تأكيد الدفع من العميل.`,
    { inline_keyboard: [[inlineBtn("📦 إدارة الطلبات", "adm_orders")]] }
  );
}

// ─── Payment Confirmation Flow ─────────────────────────
async function confirmPayment(chatId: number, msgId: number, orderId: string, botUserId: string) {
  const { data: order } = await supabase.from("orders")
    .select("bot_user_id, status, final_price, packages(name, games:game_id(name))")
    .eq("id", orderId)
    .eq("bot_user_id", botUserId)
    .maybeSingle();

  if (!order || order.bot_user_id !== botUserId || order.status !== "pending_payment") {
    return editMsg(chatId, msgId, "❌ لا يمكن تأكيد هذا الطلب أو أنه لم يعد في انتظار الدفع.", backBtn("menu_my_orders"));
  }

  // This records the customer's claim only; an administrator must verify the transfer.
  const { data: updatedOrder, error: updateError } = await supabase.from("orders")
    .update({ status: "new" })
    .eq("id", orderId)
    .eq("bot_user_id", botUserId)
    .eq("status", "pending_payment")
    .select("id")
    .maybeSingle();

  if (updateError || !updatedOrder) {
    return editMsg(chatId, msgId, "⚠️ تعذر تسجيل إفادتك. حدّث طلباتك وحاول مرة أخرى.", backBtn("menu_my_orders"));
  }

  await editMsg(chatId, msgId,
    `✅ <b>تم تسجيل إفادتك بإتمام الدفع</b>\n\n` +
    `📦 ${relationOne(order.packages)?.name || "طلب"}\n` +
    `💰 ${fmtPrice(+order.final_price)}\n\n` +
    `⏳ يقوم الأدمن الآن بالتحقق من الدفع.\n` +
    `سيتم إشعارك فور التأكيد وتعيين معزز لطلبك.`,
    { inline_keyboard: [
      [inlineBtn("📋 طلباتي", "menu_my_orders"), inlineBtn("🏠 الرئيسية", "menu_main")],
    ]}
  );

  // Notify admin
const { data: clientBu } = await supabase.from("bot_users").select("first_name, username").eq("id", botUserId).single();
  const clientName = clientBu?.username ? `@${clientBu.username}` : clientBu?.first_name || "عميل";

  await sendToAdmins(
    `💳 <b>عميل أفاد بإتمام الدفع — بانتظار تحقق الإدارة</b>\n\n` +
    `👤 ${clientName}\n` +
    `📦 ${relationOne(order.packages)?.name || "طلب"}\n` +
    `🎮 ${relationOne(relationOne(order.packages)?.games)?.name || "-"}\n` +
    `💰 ${fmtPrice(+order.final_price)}\n` +
    `📋 <code>${orderId.slice(0, 8)}</code>\n\n` +
    `⚡ يرجى التحقق من الدفع وتعيين معزز.`,
    { inline_keyboard: [
      [inlineBtn("⚙️ عرض الطلب", `adm_order_${orderId}`)],
      [inlineBtn("📦 كل الطلبات", "adm_orders")],
    ]}
  );
}

// ─── Client Chat / Support ─────────────────────────────
async function showClientChat(chatId: number, msgId: number, botUserId: string) {
  await editMsg(chatId, msgId,
    `💬 <b>الدعم والمحادثات</b>\n\n` +
    `يمكنك التواصل مع فريق الدعم عبر:\n\n` +
    `📩 @XproBOOST_Support\n` +
    `🌐 أو من خلال محادثات الموقع\n\n` +
    `هل تريد ربط حسابك بالموقع للوصول للمحادثات؟`,
    { inline_keyboard: [
      [inlineBtn("🔗 ربط حساب الموقع", "settings_link")],
      [inlineBtn("📩 تواصل مع الأدمن", `chat_admin_${botUserId}`)],
      [inlineBtn("🏠 الرئيسية", "menu_main")],
    ]}
  );
}

async function chatWithAdmin(chatId: number, msgId: number, botUserId: string) {
  userStates[chatId] = { step: "chat_admin_msg", botUserId };
  await saveState(chatId);
  await editMsg(chatId, msgId,
    `💬 <b>رسالة للأدمن</b>\n\nاكتب رسالتك وسيتم إرسالها مباشرة:`
  );
}

async function sendChatToAdmin(chatId: number, text: string) {
  const state = userStates[chatId];
  if (!state || state.step !== "chat_admin_msg") return;
  
  const { botUserId } = state;
  delete userStates[chatId];
  await clearPersistedState(chatId);

  const { data: bu, error: userError } = await supabase.from("bot_users")
    .select("first_name, username, telegram_id").eq("id", botUserId).maybeSingle();
  if (userError || !bu || String(bu.telegram_id ?? "") !== String(chatId)) {
    return send(chatId, "❌ تعذر التحقق من حسابك. ابدأ المحادثة من جديد عبر /start.");
  }
  const userName = escapeTelegramHtml(bu.username ? `@${bu.username}` : bu.first_name || "عميل");
await sendToAdmins(
    `💬 <b>رسالة من عميل</b>\n\n` +
    `👤 ${userName}\n` +
    `🆔 <code>${bu?.telegram_id}</code>\n\n` +
    `📩 الرسالة:\n${escapeTelegramHtml(text.trim().slice(0, 2000))}`,
    { inline_keyboard: [[inlineBtn(`📩 الرد`, `adm_user_msg_${botUserId}`)]] },
    "users",
  );

  await send(chatId,
    `✅ <b>تم إرسال رسالتك للأدمن!</b>\n\nسيتم الرد عليك في أقرب وقت.`,
    { inline_keyboard: [[inlineBtn("📋 طلباتي", "menu_my_orders"), inlineBtn("🏠 الرئيسية", "menu_main")]] }
  );
}

// ─── Legacy Package Order (fallback) ───────────────────
async function showPackages(chatId: number, msgId: number, gameId: string) {
  return showOrderServices(chatId, msgId, gameId);
}

// ─── My Orders (filtered by user type) ─────────────────
async function showMyOrders(chatId: number, msgId: number, botUserId: string, userType: string, requestedPage = 0) {
  if (userType === "booster") {
    const pageSize = 5;
    const requested = Math.min(100, Math.max(0, Math.floor(Number.isFinite(requestedPage) ? requestedPage : 0)));
    const end = (requested + 1) * pageSize - 1;
    const { data: myGames, error: gamesError } = await supabase.from("booster_games")
      .select("game_id").eq("bot_user_id", botUserId);
    if (gamesError) throw gamesError;
    const gameIds = (myGames || []).map(g => g.game_id);

    const assignedQuery = supabase.from("orders")
      .select("id, status, final_price, booster_profit, created_at, assigned_booster_id, packages(name, game_id, games:game_id(name))", { count: "exact" })
      .eq("assigned_booster_id", botUserId)
      .order("created_at", { ascending: false }).order("id", { ascending: false })
      .range(0, end);
    const availableQuery = gameIds.length > 0
      ? supabase.from("orders")
          .select("id, status, final_price, booster_profit, created_at, assigned_booster_id, packages!inner(name, game_id, games:game_id(name))", { count: "exact" })
          .is("assigned_booster_id", null).eq("status", "new").in("packages.game_id", gameIds)
          .order("created_at", { ascending: false }).order("id", { ascending: false })
          .range(0, end)
      : Promise.resolve({ data: [], count: 0, error: null });
    const [assignedResult, availableResult] = await Promise.all([assignedQuery, availableQuery]);
    if (assignedResult.error) throw assignedResult.error;
    if (availableResult.error) throw availableResult.error;

    const allOrders = [...(assignedResult.data || []), ...(availableResult.data || [])]
      .sort((a, b) => {
        const byDate = String(b.created_at || "").localeCompare(String(a.created_at || ""));
        return byDate || String(b.id).localeCompare(String(a.id));
      });
    const total = (assignedResult.count || 0) + (availableResult.count || 0);
    if (!total) return formatOrders(chatId, msgId, [], true, botUserId);
    const totalPages = Math.ceil(total / pageSize);
    const page = Math.min(requested, totalPages - 1);
    const start = page * pageSize;
    const pageOrders = allOrders.slice(start, start + pageSize);
    return formatOrders(chatId, msgId, pageOrders, true, botUserId, { page, totalPages, total });
  }

  // Client: bounded, count-aware pages; includes pending_payment orders.
  const pageSize = 5;
  const requested = Math.min(100, Math.max(0, Math.floor(Number.isFinite(requestedPage) ? requestedPage : 0)));
  const loadPage = (page: number) => supabase.from("orders")
    .select("id, status, final_price, created_at, booster_profit, assigned_booster_id, packages(name, game_id, games:game_id(name))", { count: "exact" })
    .eq("bot_user_id", botUserId)
    .order("created_at", { ascending: false }).order("id", { ascending: false })
    .range(page * pageSize, (page + 1) * pageSize - 1);
  const initial = await loadPage(requested);
  if (initial.error) throw initial.error;
  const total = initial.count ?? 0;
  if (!total) return formatOrders(chatId, msgId, [], false, botUserId);
  const totalPages = Math.ceil(total / pageSize);
  const page = Math.min(requested, totalPages - 1);
  let orders = initial.data ?? [];
  if (page !== requested) {
    const result = await loadPage(page);
    if (result.error) throw result.error;
    orders = result.data ?? [];
  }
  return formatOrders(chatId, msgId, orders, false, botUserId, { page, totalPages, total });
}

async function formatOrders(chatId: number, msgId: number, orders: any[], isBooster: boolean, botUserId: string, pagination?: { page: number; totalPages: number; total: number }) {
  if (!orders.length) return editMsg(chatId, msgId, "📋 لا توجد طلبات.", {
    inline_keyboard: [
      ...(!isBooster ? [[inlineBtn("📦 طلب جديد", "menu_new_order")]] : []),
      [inlineBtn("🏠 الرئيسية", "menu_main")],
    ]
  });

  const statusEmoji: Record<string, string> = { pending_payment: "💳", new: "🆕", in_progress: "⏳", completed: "✅", cancelled: "❌", delivered: "📬" };
  const statusLabel: Record<string, string> = { pending_payment: "بانتظار الدفع", new: "جديد", in_progress: "قيد التنفيذ", completed: "مكتمل", cancelled: "ملغي", delivered: "تم التسليم" };

  let text = `<b>📋 ${isBooster ? "الطلبات المتاحة والمعيّنة" : "طلباتي"}:</b>`;
  if (pagination) text += `\nالصفحة ${pagination.page + 1} من ${pagination.totalPages} • إجمالي الطلبات: ${pagination.total}`;
  text += `\n\n`;
  const btns: any[][] = [];

  orders.forEach((o, i) => {
    const emoji = statusEmoji[o.status] || "📦";
    const assigned = o.assigned_booster_id ? "✅ معيّن" : "🔓 متاح";
    text += `${i + 1}. ${emoji} <b>${relationOne(o.packages)?.name || "باقة"}</b>\n`;
    text += `   🎮 ${relationOne(relationOne(o.packages)?.games)?.name || "-"} | 💲 ${fmtPrice(isBooster ? (o.booster_profit || 0) : o.final_price, 0)}\n`;
    text += `   📌 ${statusLabel[o.status] || o.status}${isBooster ? ` | ${assigned}` : ""}\n\n`;

    // Client: pay pending orders
    if (!isBooster && o.status === "pending_payment") {
      btns.push([inlineBtn(`💳 دفع — ${(relationOne(o.packages)?.name || "").slice(0, 20)}`, `payment_confirm_${o.id}`)]);
    }
    // Booster can accept unassigned orders
    if (isBooster && !o.assigned_booster_id && o.status === "new") {
      btns.push([inlineBtn(`🤝 قبول — ${(relationOne(o.packages)?.name || "").slice(0, 20)}`, `order_accept_${o.id}`)]);
    }
    // Booster can update status
    if (isBooster && o.assigned_booster_id === botUserId && o.status === "in_progress") {
      btns.push([inlineBtn(`✅ تسليم — ${(relationOne(o.packages)?.name || "").slice(0, 20)}`, `order_deliver_${o.id}`)]);
    }
    // Client can cancel new/pending orders
    if (!isBooster && (o.status === "new" || o.status === "pending_payment")) {
      btns.push([inlineBtn(`❌ إلغاء — ${(relationOne(o.packages)?.name || "").slice(0, 20)}`, `order_cancel_${o.id}`)]);
    }
    btns.push([inlineBtn(`👁️ تفاصيل #${o.id.slice(0, 6)}`, `order_detail_${o.id}`)]);
  });

  if (pagination && pagination.totalPages > 1) {
    const navigation = [];
    if (pagination.page > 0) navigation.push(inlineBtn("⬅️ السابق", `my_orders_page_${pagination.page - 1}`));
    if (pagination.page + 1 < pagination.totalPages && pagination.page < 100) navigation.push(inlineBtn("التالي ➡️", `my_orders_page_${pagination.page + 1}`));
    if (navigation.length) btns.push(navigation);
  }
  if (!isBooster) btns.push([inlineBtn("📦 طلب جديد", "menu_new_order")]);
  btns.push([inlineBtn("🔄 تحديث قائمة الطلبات", "menu_my_orders")]);
  btns.push([inlineBtn("🏠 الرئيسية", "menu_main")]);

  await editMsg(chatId, msgId, text, { inline_keyboard: btns });
}

// ─── Order Details ─────────────────────────────────────
async function isEligibleBoosterForGame(botUserId: string, gameId: string | null | undefined): Promise<boolean> {
  if (!gameId) return false;
  const [{ data: booster }, { data: kyc }, { data: gameLink }] = await Promise.all([
    supabase.from("bot_users").select("id, is_blocked, user_type").eq("id", botUserId).maybeSingle(),
    supabase.from("kyc_verifications").select("status").eq("bot_user_id", botUserId).maybeSingle(),
    supabase.from("booster_games").select("game_id").eq("bot_user_id", botUserId).eq("game_id", gameId).maybeSingle(),
  ]);
  return !!booster && !booster.is_blocked && booster.user_type === "booster" && kyc?.status === "approved" && !!gameLink;
}

async function showOrderDetail(chatId: number, msgId: number, orderId: string, botUserId: string, userType: string) {
  const { data: order, error } = await supabase.from("orders")
    .select("*, packages(name, price, description, game_id, games:game_id(name)), assigned_booster:assigned_booster_id(first_name, username)")
    .eq("id", orderId).maybeSingle();

  if (error || !order) return editMsg(chatId, msgId, "❌ الطلب غير موجود أو لم يعد متاحاً.", backBtn("menu_my_orders"));

  const isClientOwner = order.bot_user_id === botUserId;
  const isAssignedBooster = order.assigned_booster_id === botUserId;
  const packageGame = relationOne(order.packages);
  const canClaim = userType === "booster" && !order.assigned_booster_id && order.status === "new" &&
    await isEligibleBoosterForGame(botUserId, packageGame?.game_id);
  if (!isClientOwner && !isAssignedBooster && !canClaim) {
    return editMsg(chatId, msgId, "🔒 لا تملك صلاحية عرض تفاصيل هذا الطلب.", backBtn("menu_my_orders"));
  }

  const statusLabel: Record<string, string> = { pending_payment: "💳 بانتظار الدفع", new: "🆕 جديد", in_progress: "⏳ قيد التنفيذ", completed: "✅ مكتمل", cancelled: "❌ ملغي", delivered: "📬 تم التسليم" };
  const isBoosterView = userType === "booster" && (isAssignedBooster || canClaim);

  let text = `<b>📋 تفاصيل الطلب</b>\n\n`;
  text += `📋 الرقم: <code>${String(order.id).slice(0, 8)}</code>\n`;
  text += `🎮 اللعبة: ${relationOne(packageGame?.games)?.name || "-"}\n`;
  text += `📦 الباقة: ${packageGame?.name || "-"}\n`;
  text += `💲 السعر: ${fmtPrice(+order.final_price)}\n`;
  text += `📌 الحالة: ${statusLabel[order.status] || order.status}\n`;
  const progressSteps = [
    { status: "pending_payment", label: "الدفع" },
    { status: "new", label: "تجهيز الطلب" },
    { status: "in_progress", label: "التنفيذ" },
    { status: "delivered", label: "التسليم" },
    { status: "completed", label: "الاستلام" },
  ];
  if (order.status === "cancelled") {
    text += "\n❌ <b>مسار الطلب:</b> تم إلغاء الطلب.\n";
  } else {
    const activeStep = Math.max(0, progressSteps.findIndex((step) => step.status === order.status));
    text += "\n📍 <b>تقدم الطلب:</b>\n" + progressSteps.map((step, index) =>
      (index <= activeStep ? "🟢 " : "⚪ ") + step.label
    ).join("  ›  ") + "\n";
  }
  if (order.updated_at) text += `🕒 آخر تحديث: ${new Date(order.updated_at).toLocaleString("ar")}\n`;
  if (order.assigned_booster && (isClientOwner || isAssignedBooster)) {
    text += `🎮 المعزز: ${order.assigned_booster.first_name || order.assigned_booster.username || "-"}\n`;
  }
  if (order.notes && (isClientOwner || isAssignedBooster)) text += `📝 ملاحظات: ${order.notes}\n`;
  text += `📅 التاريخ: ${new Date(order.created_at).toLocaleDateString("ar")}\n`;

  if (isBoosterView) text += `\n💰 ربحك المتوقع: <b>${fmtPrice(+order.booster_profit)}</b>\n`;

  const btns: any[][] = [];
  if (order.status === "pending_payment" && isClientOwner) {
    btns.push([inlineBtn("💳 تأكيد الدفع", `payment_confirm_${orderId}`)]);
  }
  if (canClaim) {
    btns.push([inlineBtn("🤝 قبول الطلب", `order_accept_${orderId}`)]);
  }
  if (isAssignedBooster) {
    if (order.status === "in_progress") btns.push([inlineBtn("✅ تسليم الطلب", `order_deliver_${orderId}`)]);
    if (order.status === "new" || order.status === "in_progress") btns.push([inlineBtn("📝 إضافة ملاحظة", `order_note_${orderId}`)]);
  }
  if (isClientOwner) {
    if (order.status === "new" || order.status === "pending_payment") {
      btns.push([inlineBtn("❌ إلغاء الطلب", `order_cancel_${orderId}`)]);
    }
    if (order.status === "delivered") {
      btns.push([inlineBtn("✅ تأكيد الاستلام", `order_complete_${orderId}`)]);
      btns.push([inlineBtn("⚖️ فتح نزاع", `dispute_order_${orderId}`)]);
    }
  }
  btns.push([inlineBtn("🔄 تحديث الحالة", `order_detail_${orderId}`)]);
  btns.push([inlineBtn("🔙 طلباتي", "menu_my_orders"), inlineBtn("🏠 الرئيسية", "menu_main")]);
  await editMsg(chatId, msgId, text, { inline_keyboard: btns });
}

// ─── Order Actions (Booster) ───────────────────────────
async function acceptOrder(chatId: number, msgId: number, orderId: string, botUserId: string) {
  const { data: order } = await supabase.from("orders")
    .select("status, assigned_booster_id, packages(name, game_id, games:game_id(name))")
    .eq("id", orderId).maybeSingle();
  const gameId = relationOne(order?.packages)?.game_id;
  if (!order || order.status !== "new" || order.assigned_booster_id ||
      !await isEligibleBoosterForGame(botUserId, gameId)) {
    return editMsg(chatId, msgId, "❌ الطلب غير متاح لك أو أن حساب المعزز غير موثق أو اللعبة ليست ضمن ألعابك.", backBtn("menu_my_orders"));
  }

  await editMsg(chatId, msgId,
    `⚠️ <b>تأكيد قبول الطلب</b>\n\n📦 ${relationOne(order.packages)?.name}\n🎮 ${relationOne(relationOne(order.packages)?.games)?.name}\n\nهل أنت متأكد؟`,
    { inline_keyboard: [
      [inlineBtn("✅ نعم، قبول", `order_accept_confirm_${orderId}`), inlineBtn("❌ لا", "menu_my_orders")],
    ]}
  );
}

async function confirmAcceptOrder(chatId: number, msgId: number, orderId: string, botUserId: string) {
  const { data: order } = await supabase.from("orders")
    .select("status, assigned_booster_id, packages(game_id)")
    .eq("id", orderId).maybeSingle();
  const gameId = relationOne(order?.packages)?.game_id;
  if (!order || order.status !== "new" || order.assigned_booster_id ||
      !await isEligibleBoosterForGame(botUserId, gameId)) {
    return editMsg(chatId, msgId, "❌ لم يعد الطلب متاحاً لك أو لم تعد مستوفياً لشروط قبوله.", backBtn("menu_my_orders"));
  }
  const { data: accepted, error } = await supabase.from("orders").update({
    assigned_booster_id: botUserId,
    status: "in_progress",
  }).eq("id", orderId).eq("status", "new").is("assigned_booster_id", null).select("id").maybeSingle();

  if (error || !accepted) return editMsg(chatId, msgId, "⚠️ الطلب لم يعد متاحًا للقبول أو تعذر تحديثه. حدّث القائمة.", backBtn("menu_my_orders"));

  // Notify client
  const { data: acceptedOrder } = await supabase.from("orders")
    .select("bot_user_id, packages(name)").eq("id", orderId).single();
  if (acceptedOrder) {
    const { data: client } = await supabase.from("bot_users").select("telegram_id").eq("id", acceptedOrder.bot_user_id).single();
    if (client?.telegram_id) {
      await send(client.telegram_id,
        `⚡ <b>تم تعيين معزز لطلبك!</b>\n\n📦 ${relationOne(acceptedOrder.packages)?.name}\n\nالمعزز بدأ العمل على طلبك. سيتم إشعارك عند الانتهاء.`,
        { inline_keyboard: [[inlineBtn("📋 طلباتي", "menu_my_orders")]] }
      );
    }
  }

  await editMsg(chatId, msgId,
    `✅ <b>تم قبول الطلب!</b>\n\nيمكنك الآن البدء بالعمل عليه.\nتذكر تسليمه عند الانتهاء.`,
    { inline_keyboard: [[inlineBtn("📋 طلباتي", "menu_my_orders"), inlineBtn("🏠 الرئيسية", "menu_main")]] }
  );
}

async function deliverOrder(chatId: number, msgId: number, orderId: string, botUserId: string) {
  await editMsg(chatId, msgId,
    `📬 <b>تأكيد التسليم</b>\n\nهل أنت متأكد أنك أنجزت هذا الطلب وتريد تسليمه للعميل؟`,
    { inline_keyboard: [
      [inlineBtn("✅ نعم، تسليم", `order_deliver_confirm_${orderId}`), inlineBtn("❌ لا", `order_detail_${orderId}`)],
    ]}
  );
}

async function confirmDeliverOrder(chatId: number, msgId: number, orderId: string, botUserId: string) {
  const { data: delivered, error } = await supabase.from("orders").update({ status: "delivered" })
    .eq("id", orderId).eq("assigned_booster_id", botUserId).eq("status", "in_progress").select("id").maybeSingle();

  if (error || !delivered) return editMsg(chatId, msgId, "⚠️ لا يمكنك تسليم هذا الطلب أو أنه لم يعد قيد التنفيذ.", backBtn("menu_my_orders"));

  const { data: order } = await supabase.from("orders")
    .select("bot_user_id, packages(name)").eq("id", orderId).single();
  if (order) {
    const { data: client } = await supabase.from("bot_users").select("telegram_id").eq("id", order.bot_user_id).single();
    if (client?.telegram_id) {
      await send(client.telegram_id,
        `📬 <b>تم تسليم طلبك!</b>\n\n📦 ${relationOne(order.packages)?.name}\n\nيرجى التأكد من الاستلام أو فتح نزاع خلال 24 ساعة.`,
        { inline_keyboard: [
          [inlineBtn("✅ تأكيد الاستلام", `order_complete_${orderId}`)],
          [inlineBtn("⚖️ فتح نزاع", `dispute_order_${orderId}`)],
        ]}
      );
    }
  }

  await editMsg(chatId, msgId,
    `✅ <b>تم تسليم الطلب!</b>\n\nسيتم إضافة أرباحك بعد تأكيد العميل.`,
    { inline_keyboard: [[inlineBtn("📋 طلباتي", "menu_my_orders"), inlineBtn("🏠 الرئيسية", "menu_main")]] }
  );
}

async function completeOrder(chatId: number, msgId: number, orderId: string, botUserId: string) {
  const { data: settlement, error } = await supabase.rpc("confirm_order_completion", {
    _order_id: orderId,
    _request_id: crypto.randomUUID(),
    _actor_bot_user_id: botUserId,
  });

  if (error) {
    console.error("Atomic order completion failed:", error.message);
    return editMsg(chatId, msgId,
      "❌ تعذر تأكيد الاستلام أو تسجيل مستحقات المعزز. لم يتم إكمال الطلب، يرجى التواصل مع الدعم.",
      backBtn("menu_my_orders")
    );
  }

  const { data: order } = await supabase
    .from("orders")
    .select("assigned_booster_id, packages(name)")
    .eq("id", orderId)
    .single();

  if (order?.assigned_booster_id && !settlement?.already_processed) {
    const { data: booster } = await supabase
      .from("bot_users")
      .select("telegram_id")
      .eq("id", order.assigned_booster_id)
      .single();

    if (booster?.telegram_id) {
      const amount = Number(settlement?.amount || 0);
      await send(booster.telegram_id,
        `💰 <b>تم تأكيد استلام الطلب!</b>\n\n✅ تمت إضافة <b>$${amount.toFixed(2)}</b> لمحفظتك.\n⭐ +100 XP`,
        { inline_keyboard: [[inlineBtn("💰 محفظتي", "menu_wallet"), inlineBtn("🏠 الرئيسية", "menu_main")]] }
      );
    }
  }

  await editMsg(chatId, msgId,
    settlement?.already_processed
      ? `✅ <b>تم تأكيد استلام هذا الطلب مسبقاً.</b>\n\nشكراً لاستخدامك XproBOOST.`
      : `✅ <b>تم تأكيد الاستلام وتسجيل مستحقات المعزز بنجاح!</b>\n\nشكراً لاستخدامك XproBOOST.\n\n⭐ <b>كيف تقيّم خدمة المعزز؟</b>`,
    settlement?.already_processed
      ? { inline_keyboard: [[inlineBtn("🏠 الرئيسية", "menu_main")]] }
      : { inline_keyboard: [
          [
            inlineBtn("⭐ 1", `rate_${orderId}_1`),
            inlineBtn("⭐ 2", `rate_${orderId}_2`),
            inlineBtn("⭐ 3", `rate_${orderId}_3`),
            inlineBtn("⭐ 4", `rate_${orderId}_4`),
            inlineBtn("⭐ 5", `rate_${orderId}_5`),
          ],
          [inlineBtn("⏭️ تخطي", "menu_main")],
        ]}
  );
}

async function cancelOrder(chatId: number, msgId: number, orderId: string) {
  await editMsg(chatId, msgId,
    `⚠️ <b>تأكيد الإلغاء</b>\n\nهل أنت متأكد من إلغاء هذا الطلب؟`,
    { inline_keyboard: [
      [inlineBtn("✅ نعم، إلغاء", `order_cancel_confirm_${orderId}`), inlineBtn("❌ لا", `order_detail_${orderId}`)],
    ]}
  );
}

async function confirmCancelOrder(chatId: number, msgId: number, orderId: string, botUserId: string) {
  const { data: cancelled, error } = await supabase.from("orders").update({ status: "cancelled" })
    .eq("id", orderId).eq("bot_user_id", botUserId).in("status", ["new", "pending_payment"]).select("id").maybeSingle();

  if (error || !cancelled) return editMsg(chatId, msgId, "⚠️ لا يمكن إلغاء هذا الطلب أو أنه لم يعد تابعًا لحسابك.", backBtn("menu_my_orders"));

  await editMsg(chatId, msgId,
    `✅ <b>تم إلغاء الطلب.</b>`,
    { inline_keyboard: [[inlineBtn("📋 طلباتي", "menu_my_orders"), inlineBtn("🏠 الرئيسية", "menu_main")]] }
  );
}

// ─── Wallet ────────────────────────────────────────────
async function showWallet(chatId: number, msgId: number, botUserId: string) {
  const { data: wallet, error } = await supabase.from("wallets").select("*").eq("bot_user_id", botUserId).maybeSingle();
  if (error) return editMsg(chatId, msgId, "💰 <b>محفظتك</b>\n\nتعذر تحميل الرصيد حاليًا.", backBtn("menu_main"));
  // Read-only display must not create or mutate financial records.
  return showWalletDisplay(chatId, msgId, wallet ?? {
    bot_user_id: botUserId,
    balance: 0,
    total_earned: 0,
    total_withdrawn: 0,
    pending_withdrawal: 0,
  });
}

async function showWalletDisplay(chatId: number, msgId: number, wallet: any) {
  await editMsg(chatId, msgId,
    `💰 <b>محفظتي</b>\n\n` +
    `💵 الرصيد: <b>$${wallet.balance.toFixed(2)}</b>\n` +
    `📈 إجمالي الأرباح: <b>$${wallet.total_earned.toFixed(2)}</b>\n` +
    `📤 تم سحبها: <b>$${wallet.total_withdrawn.toFixed(2)}</b>\n` +
    `⏳ معلّق: <b>$${wallet.pending_withdrawal.toFixed(2)}</b>`,
    { inline_keyboard: [
      [inlineBtn("📜 سجل السحوبات", `wallet_history_${wallet.bot_user_id}`)],
      [inlineBtn("🏠 الرئيسية", "menu_main")],
    ]}
  );
}

// ─── Client Wallet (View Only) ────────────────────────
async function showClientWallet(chatId: number, msgId: number, botUserId: string) {
  const { data: wallet, error } = await supabase.from("wallets").select("*").eq("bot_user_id", botUserId).maybeSingle();
  if (error) return editMsg(chatId, msgId, "💰 <b>محفظتي</b>\n\nتعذر تحميل الرصيد حاليًا.", backBtn("menu_main"));
  // Read-only display must not create or mutate financial records.
  return showClientWalletDisplay(chatId, msgId, wallet ?? {
    balance: 0,
    total_earned: 0,
  });
}

async function showClientWalletDisplay(chatId: number, msgId: number, wallet: any) {
  await editMsg(chatId, msgId,
    `💰 <b>محفظتي</b>\n\n` +
    `💵 الرصيد المتاح: <b>$${wallet.balance.toFixed(2)}</b>\n` +
    `📈 إجمالي الإضافات: <b>$${wallet.total_earned.toFixed(2)}</b>\n\n` +
    `ℹ️ عرض الرصيد متاح، أما الدفع والسحب فمتوقفان مؤقتًا حتى تفعيل العمليات المالية الآمنة.\n`,
    { inline_keyboard: [
      [inlineBtn("🔙 الرئيسية", "menu_main")],
    ]}
  );
}

// ─── Withdraw Request ──────────────────────────────────
async function showWithdrawHistory(chatId: number, msgId: number, botUserId: string) {
  const { data: requests } = await supabase.from("withdraw_requests")
    .select("amount, status, payment_method, created_at, admin_note")
    .eq("bot_user_id", botUserId).order("created_at", { ascending: false }).limit(10);

  if (!requests?.length) return editMsg(chatId, msgId, "📜 لا توجد طلبات سحب سابقة.", backBtn("menu_wallet"));

  const st: Record<string, string> = { pending: "⏳ قيد المراجعة", approved: "✅ مقبول", rejected: "❌ مرفوض" };
  const methodLabels: Record<string, string> = { vodafone: "فودافون كاش", instapay: "انستاباي", bank: "تحويل بنكي", usdt: "USDT" };
  let text = `<b>📜 سجل طلبات السحب:</b>\n\n`;
  requests.forEach((r, i) => {
    text += `${i + 1}. $${r.amount} — ${methodLabels[r.payment_method || ""] || r.payment_method || "-"}\n`;
    text += `   ${st[r.status] || r.status} | ${new Date(r.created_at).toLocaleDateString("ar")}\n`;
    if (r.admin_note) text += `   📝 ${r.admin_note}\n`;
    text += `\n`;
  });
  await editMsg(chatId, msgId, text, backBtn("menu_wallet"));
}

// ─── Marketplace ───────────────────────────────────────
async function showMarketplace(chatId: number, msgId: number) {
  const { data: accounts } = await supabase.from("marketplace_accounts")
    .select("id, title, price, game_id, games:game_id(name), is_featured")
    .eq("status", "approved").order("is_featured", { ascending: false }).order("created_at", { ascending: false }).limit(10);

  if (!accounts?.length) return editMsg(chatId, msgId, "🏪 <b>سوق الحسابات</b>\n\nلا توجد حسابات معروضة حالياً.", {
    inline_keyboard: [
      [inlineBtn("📝 عرض حساب للبيع", "menu_sell_account")],
      [inlineBtn("🏠 الرئيسية", "menu_main")],
    ],
  });

  let text = `🏪 <b>سوق الحسابات</b>\n\n`;
  const btns: any[] = [];
  accounts.forEach((a, i) => {
    text += `${i + 1}. ${a.is_featured ? "⭐ " : ""}<b>${a.title}</b>\n   🎮 ${relationOne(a.games)?.name || "-"} | 💲 $${a.price}\n\n`;
    btns.push([inlineBtn(`👁️ ${a.title.slice(0, 25)}`, `mkt_view_${a.id}`)]);
  });
  btns.push([inlineBtn("📝 عرض حساب للبيع", "menu_sell_account")]);
  btns.push([inlineBtn("🏠 الرئيسية", "menu_main")]);
  await editMsg(chatId, msgId, text, { inline_keyboard: btns });
}

async function viewMarketplaceAccount(chatId: number, msgId: number, accountId: string) {
  const { data: acc } = await supabase.from("marketplace_accounts").select("*, games:game_id(name)").eq("id", accountId).single();
  if (!acc) return editMsg(chatId, msgId, "❌ الحساب غير موجود.", backBtn("menu_marketplace"));

  let text = `🏪 <b>${acc.title}</b>\n\n🎮 اللعبة: ${relationOne(acc.games)?.name}\n💲 السعر: <b>$${acc.price}</b>\n`;
  if (acc.description) text += `📝 ${acc.description}\n`;
  if (acc.is_featured) text += `⭐ حساب مميز\n`;

  const btns: any[][] = [];
  if (acc.status === "approved") {
    btns.push([inlineBtn("🛒 شراء هذا الحساب", `mkt_buy_confirm_${accountId}`)]);
  }
  btns.push([inlineBtn("🔙 السوق", "menu_marketplace"), inlineBtn("🏠 الرئيسية", "menu_main")]);

  await editMsg(chatId, msgId, text, { inline_keyboard: btns });
}

async function confirmBuyAccount(chatId: number, msgId: number, _accountId: string) {
  return editMsg(chatId, msgId, "⚠️ شراء الحسابات متوقف مؤقتًا حتى تفعيل حجز الضمان وتغيير حالة الحساب في معاملة ذرية واحدة. لم يتم خصم أو حجز أي مبلغ.", backBtn("menu_marketplace"));
}

async function executeBuyAccount(chatId: number, msgId: number, _accountId: string, _botUserId: string) {
  return editMsg(chatId, msgId, "⚠️ شراء الحسابات متوقف مؤقتًا حتى تفعيل معاملة ضمان ذرية. لم يتم إنشاء عملية شراء أو حجز أي مبلغ.", backBtn("menu_marketplace"));
}

// ─── Sell Account ──────────────────────────────────────
async function startSellAccount(chatId: number, msgId: number) {
  const { data: games } = await supabase.from("games").select("id, name").eq("is_active", true).order("name");
  if (!games?.length) return editMsg(chatId, msgId, "❌ لا توجد ألعاب متاحة.", backBtn("menu_main"));

  const btns = games.map(g => [inlineBtn(`🎮 ${g.name}`, `sell_game_${g.id}`)]);
  btns.push([inlineBtn("🔙 الرئيسية", "menu_main")]);

  await editMsg(chatId, msgId,
    `📝 <b>عرض حساب للبيع</b>\n\nاختر اللعبة:`,
    { inline_keyboard: btns }
  );
}

async function selectSellGame(chatId: number, msgId: number, gameId: string, botUserId: string) {
  userStates[chatId] = { step: "sell_title", gameId, botUserId };
  await saveState(chatId);
  await editMsg(chatId, msgId,
    `📝 <b>عرض حساب للبيع</b>\n\n✅ تم اختيار اللعبة.\n\n📌 أرسل الآن <b>عنوان الحساب</b> (مثال: حساب TH15 ماكس):`
  );
}

async function handleSellFlow(chatId: number, text: string) {
  const state = userStates[chatId];
  if (!state) return false;

  if (state.step === "sell_title") {
    userStates[chatId] = { ...state, step: "sell_description", title: text.trim() };
    await saveState(chatId);
    await send(chatId, `✅ العنوان: <b>${text.trim()}</b>\n\n📝 أرسل وصفاً مفصلاً للحساب:`);
    return true;
  }

  if (state.step === "sell_description") {
    userStates[chatId] = { ...state, step: "sell_price", description: text.trim() };
    await saveState(chatId);
    await send(chatId, `✅ تم حفظ الوصف.\n\n💲 أرسل السعر بالدولار (رقم فقط):`);
    return true;
  }

  if (state.step === "sell_price") {
    const price = parseFloat(text.trim());
    if (isNaN(price) || price <= 0) {
      await send(chatId, "❌ يرجى إرسال رقم صحيح أكبر من 0:");
      return true;
    }

    const { title, description, gameId, botUserId } = state;
    const { error } = await supabase.from("marketplace_accounts").insert({
      seller_bot_user_id: botUserId,
      game_id: gameId,
      title,
      description,
      price,
      status: "pending_review",
    });

    delete userStates[chatId];
    await clearPersistedState(chatId);

    if (error) {
      await send(chatId, `❌ خطأ: ${error.message}`, { inline_keyboard: [[inlineBtn("🏠 الرئيسية", "menu_main")]] });
    } else {
      await send(chatId,
        `✅ <b>تم عرض حسابك للبيع!</b>\n\n📌 ${title}\n💲 ${price}\n\n⏳ سيتم مراجعته من الإدارة قبل نشره في السوق.`,
        { inline_keyboard: [[inlineBtn("🏪 السوق", "menu_marketplace"), inlineBtn("🏠 الرئيسية", "menu_main")]] }
      );
    }
    return true;
  }

  return false;
}

// ─── Auctions ──────────────────────────────────────────
async function showAuctions(chatId: number, msgId: number) {
  const { data: auctions } = await supabase.from("auctions")
    .select("id, min_bid, current_bid, ends_at, status, type, orders:order_id(packages(name, games:game_id(name)))")
    .eq("status", "active").order("ends_at").limit(10);

  if (!auctions?.length) return editMsg(chatId, msgId, "🏆 <b>المزادات</b>\n\nلا توجد مزادات نشطة.", backBtn("menu_main"));

  let text = `🏆 <b>المزادات النشطة:</b>\n\n`;
  const btns: any[] = [];
  auctions.forEach((a, i) => {
    const orderName = relationOne(relationOne(a.orders)?.packages)?.name || "طلب";
    const gameName = relationOne(relationOne(relationOne(a.orders)?.packages)?.games)?.name || "";
    const remaining = Math.max(0, Math.floor((new Date(a.ends_at).getTime() - Date.now()) / 3600000));
    text += `${i + 1}. <b>${orderName}</b> ${gameName ? `(${gameName})` : ""}\n   💰 الحد الأدنى: $${a.min_bid} | الحالية: $${a.current_bid || 0}\n   ⏰ متبقي: ${remaining} ساعة\n\n`;
    btns.push([inlineBtn(`🏆 مزايدة — ${orderName.slice(0, 20)}`, `auc_bid_${a.id}`)]);
  });
  btns.push([inlineBtn("🏠 الرئيسية", "menu_main")]);
  await editMsg(chatId, msgId, text, { inline_keyboard: btns });
}

async function showAuctionBid(chatId: number, msgId: number, auctionId: string) {
  const { data: auction } = await supabase.from("auctions")
    .select("*, orders:order_id(packages(name, games:game_id(name)))").eq("id", auctionId).single();
  if (!auction || auction.status !== "active") return editMsg(chatId, msgId, "❌ المزاد غير متاح.", backBtn("menu_auctions"));

  const minNext = (auction.current_bid || auction.min_bid) + 1;
  if (!Number.isSafeInteger(minNext) || minNext <= 0 || minNext + 10 > Number.MAX_SAFE_INTEGER) {
    return editMsg(chatId, msgId, "⚠️ قيمة المزايدة الحالية غير صالحة أو أكبر من الحد الآمن. تواصل مع الدعم.", backBtn("menu_auctions"));
  }
  await editMsg(chatId, msgId,
    `🏆 <b>مزايدة</b>\n\n📦 ${relationOne(relationOne(auction.orders)?.packages)?.name || "طلب"}\n🎮 ${relationOne(relationOne(relationOne(auction.orders)?.packages)?.games)?.name || ""}\n💰 الحالية: $${auction.current_bid || 0}\n📌 الحد الأدنى: $${minNext}`,
    { inline_keyboard: [
      [inlineBtn(`💰 $${minNext}`, `auc_place_${auctionId}_${minNext}`)],
      [inlineBtn(`💰 $${minNext + 5}`, `auc_place_${auctionId}_${minNext + 5}`)],
      [inlineBtn(`💰 $${minNext + 10}`, `auc_place_${auctionId}_${minNext + 10}`)],
      [inlineBtn("✏️ مبلغ مخصص", `auc_custom_${auctionId}`)],
      [inlineBtn("🔙 المزادات", "menu_auctions"), inlineBtn("🏠 الرئيسية", "menu_main")],
    ]}
  );
}

async function placeAuctionBid(chatId: number, msgId: number, auctionId: string, amount: number, botUserId: string) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(auctionId) || !Number.isSafeInteger(amount) || amount <= 0) {
    return editMsg(chatId, msgId, "❌ بيانات المزايدة غير صالحة.", backBtn("menu_auctions"));
  }
  const { data: auction } = await supabase.from("auctions").select("current_bid, min_bid, status").eq("id", auctionId).single();
  if (!auction || auction.status !== "active") return editMsg(chatId, msgId, "❌ المزاد غير متاح.", backBtn("menu_auctions"));

  const minBid = (auction.current_bid || auction.min_bid) + 1;
  if (amount < minBid) return editMsg(chatId, msgId, `❌ المبلغ أقل من الحد الأدنى ($${minBid}).`, backBtn("menu_auctions"));

  userStates[chatId] = {
    ...(userStates[chatId] || {}),
    pendingAuctionBid: { auctionId, amount, messageId: msgId },
  };
  await saveState(chatId);
  await editMsg(chatId, msgId,
    `⚠️ <b>تأكيد المزايدة</b>\n\n💰 المبلغ: <b>$${amount}</b>\n\nهل تؤكد؟`,
    { inline_keyboard: [
      [inlineBtn("✅ تأكيد", `auc_cf_${auctionId}`), inlineBtn("❌ إلغاء", `auc_bid_${auctionId}`)],
    ]}
  );
}

async function confirmAuctionBid(chatId: number, msgId: number, _auctionId: string, _amount: number, _botUserId: string) {
  return editMsg(chatId, msgId, "⚠️ المزايدة متوقفة مؤقتًا لحين تفعيل المعالجة الذرية للمزايدات. لم يتم تسجيل أي مزايدة.", backBtn("menu_auctions"));

}

// ─── Disputes ──────────────────────────────────────────
async function showDisputes(chatId: number, msgId: number, botUserId: string) {
  const { data: disputes } = await supabase.from("disputes")
    .select("id, reason, status, created_at, orders:order_id(packages(name))").eq("reporter_bot_user_id", botUserId).order("created_at", { ascending: false }).limit(5);

  let text = `⚖️ <b>النزاعات</b>\n\n`;

  if (disputes?.length) {
    const st: Record<string, string> = { open: "🟡 مفتوح", resolved: "✅ محلول", rejected: "❌ مرفوض" };
    disputes.forEach((d, i) => {
      text += `${i + 1}. ${st[d.status] || d.status}`;
      if ((d as any).orders?.packages?.name) text += ` — ${(d as any).orders.packages.name}`;
      text += `\n   📝 ${d.reason.slice(0, 50)}\n   📅 ${new Date(d.created_at).toLocaleDateString("ar")}\n\n`;
    });
  } else {
    text += `لا توجد نزاعات.\n`;
  }

  await editMsg(chatId, msgId, text, {
    inline_keyboard: [
      [inlineBtn("📝 فتح نزاع جديد", "dispute_new")],
      [inlineBtn("🏠 الرئيسية", "menu_main")],
    ],
  });
}

async function startNewDispute(chatId: number, msgId: number, botUserId: string) {
  const { data: orders } = await supabase.from("orders")
    .select("id, status, packages(name, games:game_id(name))")
    .eq("bot_user_id", botUserId)
    .in("status", ["in_progress", "delivered", "completed"])
    .order("created_at", { ascending: false }).limit(5);

  if (!orders?.length) return editMsg(chatId, msgId, "❌ لا توجد طلبات يمكن فتح نزاع عليها.", backBtn("menu_disputes"));

  const btns = orders.map(o => [inlineBtn(`📦 ${relationOne(o.packages)?.name || "طلب"} (${o.status})`, `dispute_order_${o.id}`)]);
  btns.push([inlineBtn("🔙 النزاعات", "menu_disputes")]);

  await editMsg(chatId, msgId, `⚖️ <b>فتح نزاع جديد</b>\n\nاختر الطلب:`, { inline_keyboard: btns });
}

async function startDisputeForOrder(chatId: number, msgId: number, orderId: string, botUserId: string) {
  const { data: ownedOrder } = await supabase.from("orders").select("id, status").eq("id", orderId).eq("bot_user_id", botUserId).maybeSingle();
  if (!ownedOrder || !["in_progress", "delivered", "completed"].includes(ownedOrder.status)) {
    return editMsg(chatId, msgId, "❌ لا يمكن فتح نزاع على هذا الطلب.", backBtn("menu_disputes"));
  }
  userStates[chatId] = { step: "dispute_reason", orderId, botUserId };
  await saveState(chatId);
  await editMsg(chatId, msgId,
    `⚖️ <b>فتح نزاع</b>\n\n📝 اكتب سبب النزاع بالتفصيل:`
  );
}

async function submitDispute(chatId: number, reason: string) {
  const state = userStates[chatId];
  if (!state || state.step !== "dispute_reason") return;

  const { orderId, botUserId } = state;
  const { data: ownedOrder } = await supabase.from("orders").select("id, status").eq("id", orderId).eq("bot_user_id", botUserId).maybeSingle();
  if (!ownedOrder || !["in_progress", "delivered", "completed"].includes(ownedOrder.status)) {
    await clearPersistedState(chatId);
    return send(chatId, "❌ لا يمكن فتح نزاع على هذا الطلب؛ تحقق من ملكيته وحالته.");
  }

  const { error } = await supabase.from("disputes").insert({
    order_id: orderId,
    reporter_bot_user_id: botUserId,
    reason: reason.trim(),
    status: "open",
  });

  delete userStates[chatId];
  await clearPersistedState(chatId);

  if (error) {
    return send(chatId, `❌ خطأ: ${error.message}`, { inline_keyboard: [[inlineBtn("🏠 الرئيسية", "menu_main")]] });
  }

  await send(chatId,
    `✅ <b>تم فتح النزاع!</b>\n\n📝 السبب: ${reason.trim().slice(0, 100)}\n\n⏳ سيتم مراجعته من الإدارة وسيتم إشعارك بالنتيجة.`,
    { inline_keyboard: [[inlineBtn("⚖️ نزاعاتي", "menu_disputes"), inlineBtn("🏠 الرئيسية", "menu_main")]] }
  );
}

// ─── Settings ──────────────────────────────────────────
async function showSettings(chatId: number, msgId: number, botUserId: string, userType: string) {
  const { data: botUser } = await supabase.from("bot_users").select("*").eq("id", botUserId).single();
  const changesLeft = 2 - (botUser?.type_changes_count || 0);

  let text = `⚙️ <b>الإعدادات</b>\n\n`;
  text += `👤 الاسم: ${botUser?.first_name || "-"} ${botUser?.last_name || ""}\n`;
  text += `📱 يوزر: @${botUser?.username || "-"}\n`;
  text += `📌 النوع: ${userType}\n`;
  text += `🔗 مربوط بالموقع: ${botUser?.linked_auth_user_id ? "✅" : "❌"}\n`;
  text += `🔄 تغييرات النوع المتبقية: <b>${Math.max(changesLeft, 0)}/2</b>\n`;

  const btns: any[][] = [];
  if (!botUser?.linked_auth_user_id) {
    btns.push([inlineBtn("🔗 ربط حساب الموقع", "settings_link")]);
  }
  if (changesLeft > 0) {
    btns.push([inlineBtn("🔄 تغيير نوع الحساب", "settings_change_type")]);
  } else {
    btns.push([inlineBtn("📩 تواصل مع الأدمن لتغيير النوع", "settings_contact_admin_type")]);
  }
  if (userType === "client") {
    btns.push([inlineBtn("🔄 تحويل لبائع", "settings_become_seller")]);
  }
  btns.push([inlineBtn("🏠 الرئيسية", "menu_main")]);

  await editMsg(chatId, msgId, text, { inline_keyboard: btns });
}

async function becomeSeller(chatId: number, msgId: number, botUserId: string) {
  await supabase.from("bot_users").update({ user_type: "seller" }).eq("id", botUserId);
  await editMsg(chatId, msgId,
    `✅ <b>تم تحويل حسابك لبائع!</b>\n\nيمكنك الآن عرض حساباتك للبيع في السوق.`,
    { inline_keyboard: [[inlineBtn("🏪 السوق", "menu_marketplace"), inlineBtn("🏠 الرئيسية", "menu_main")]] }
  );
}

// ─── Achievements ──────────────────────────────────────
async function showAchievements(chatId: number, msgId: number, botUserId: string) {
  const { data: gam } = await supabase.from("booster_gamification").select("*").eq("bot_user_id", botUserId).single();
  if (!gam) return editMsg(chatId, msgId, "📊 <b>إنجازاتي</b>\n\nلا توجد بيانات. أكمل طلبات لكسب XP!", backBtn("menu_main"));

  const badges: Record<string, string> = { bronze: "🥉 برونزي", silver: "🥈 فضي", gold: "🥇 ذهبي", diamond: "💎 ماسي" };
  const xpNeeded = gam.level * 500;
  const progress = Math.min(Math.floor((gam.xp / xpNeeded) * 10), 10);
  const bar = "█".repeat(progress) + "░".repeat(10 - progress);

  await editMsg(chatId, msgId,
    `📊 <b>إنجازاتي</b>\n\n` +
    `${badges[gam.badge] || "🥉"} الشارة: <b>${badges[gam.badge] || gam.badge}</b>\n` +
    `📈 المستوى: <b>${gam.level}</b>\n` +
    `⭐ XP: <b>${gam.xp}/${xpNeeded}</b>\n[${bar}]\n\n` +
    `🔥 أيام متتالية: <b>${gam.streak_days}</b>\n` +
    `📦 مكتملة: <b>${gam.total_orders_completed}</b>\n` +
    `💰 أرباح: <b>$${gam.total_earnings}</b>\n` +
    `📊 XP هذا الشهر: <b>${gam.monthly_xp}</b>`,
    backBtn("menu_main")
  );
}

// ─── Admin Panel ───────────────────────────────────────
async function showAdminPanel(chatId: number, msgId: number, botUserId: string) {
  if (!await hasAnyAdminPermission(botUserId)) {
    return editMsg(chatId, msgId, "❌ ليس لديك صلاحيات الأدمن.", backBtn("menu_main"));
  }

  const [canDashboard, canAnalytics, canOrders, canUsers, canBroadcast, canWithdrawals] = await Promise.all([
    hasAdminPermission(botUserId, "dashboard"),
    hasAdminPermission(botUserId, "analytics"),
    hasAdminPermission(botUserId, "orders"),
    hasAdminPermission(botUserId, "users"),
    hasAdminPermission(botUserId, "broadcast"),
    hasAdminPermission(botUserId, "withdrawals"),
  ]);

  let text = "🛡️ <b>مركز إدارة Xpro BOOST</b>\n\n";
  if (canDashboard) {
    const [ordersRes, usersRes, pendingRes, disputesRes, pendingKycRes] = await Promise.all([
      supabase.from("orders").select("id", { count: "exact", head: true }),
      supabase.from("bot_users").select("id", { count: "exact", head: true }),
      supabase.from("withdraw_requests").select("id", { count: "exact", head: true }).eq("status", "pending"),
      supabase.from("disputes").select("id", { count: "exact", head: true }).eq("status", "open"),
      supabase.from("kyc_verifications").select("bot_user_id", { count: "exact", head: true }).eq("status", "pending"),
    ]);

    if (ordersRes.error || usersRes.error || pendingRes.error || disputesRes.error || pendingKycRes.error) {
      console.error("Admin home aggregate query failed; one or more counts were unavailable.");
      return editMsg(chatId, msgId, "⚠️ تعذر تحميل لوحة الإدارة حالياً. حاول التحديث.", {
        inline_keyboard: [[inlineBtn("🔄 تحديث", "admin_panel")], [inlineBtn("🏠 الرئيسية", "menu_main")]],
      });
    }

    text += `📦 الطلبات: <b>${ordersRes.count || 0}</b>\n` +
      `👥 المستخدمين: <b>${usersRes.count || 0}</b>\n` +
      `🔑 تحقق قيد المراجعة: <b>${pendingKycRes.count || 0}</b>\n` +
      `💳 سحوبات معلقة: <b>${pendingRes.count || 0}</b>\n` +
      `⚖️ نزاعات مفتوحة: <b>${disputesRes.count || 0}</b>\n\n`;
  } else {
    text += "اختر القسم المتاح حسب صلاحيات حسابك:\n\n";
  }

  const keyboard: any[][] = [];
  if (canAnalytics) keyboard.push([inlineBtn("📊 نظرة عامة", "adm_stats")]);
  if (canOrders) keyboard.push([inlineBtn("📦 إدارة الطلبات", "adm_orders")]);
  if (canUsers) {
    keyboard.push([inlineBtn("👥 إدارة المستخدمين", "adm_users")]);
    keyboard.push([inlineBtn("🎮 طلبات المعززين", "adm_users_f_booster"), inlineBtn("⏳ طلبات الانضمام", "adm_users_f_pending")]);
    keyboard.push([inlineBtn("🔑 مراجعة حالات التحقق", "adm_kyc")]);
  }
  if (canBroadcast) keyboard.push([inlineBtn("📢 رسالة جماعية", "adm_broadcast")]);
  if (canWithdrawals) keyboard.push([inlineBtn("💳 طلبات السحب", "adm_withdrawals")]);
  keyboard.push([inlineBtn("🏠 الرئيسية", "menu_main")]);

  await editMsg(chatId, msgId, text, { inline_keyboard: keyboard });
}
// ─── Admin: KYC status queue (metadata only) ──────────
async function adminShowKycQueue(chatId: number, msgId: number, filter = "all", requestedPage = 1) {
  const PAGE_SIZE = 6;
  const allowedFilters = new Set(["all", "pending", "approved", "rejected"]);
  if (!allowedFilters.has(filter)) return editMsg(chatId, msgId, "❌ تصنيف التحقق غير صالح.", backBtn("admin_panel"));
  const safeFilter = filter;
  const page = Math.min(100, Math.max(1, Math.floor(Number.isFinite(requestedPage) ? requestedPage : 1)));

  let query = supabase.from("kyc_verifications")
    .select("bot_user_id, status, bot_user:bot_user_id(first_name, username)", { count: "exact" })
    .order("bot_user_id", { ascending: true });
  if (safeFilter !== "all") query = query.eq("status", safeFilter);

  const result = await query.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (result.error) {
    console.error("Admin KYC queue query failed:", result.error.message);
    return editMsg(chatId, msgId, "⚠️ تعذر تحميل حالات التحقق حالياً. حاول مرة أخرى.", {
      inline_keyboard: [
        [inlineBtn("🔄 إعادة المحاولة", `adm_kyc_p_${safeFilter}_${page}`)],
        [inlineBtn("🔙 لوحة التحكم", "admin_panel")],
      ],
    });
  }

  const rows = result.data || [];
  const total = result.count ?? 0;
  const statusLabels: Record<string, string> = {
    pending: "⏳ قيد المراجعة",
    approved: "✅ معتمد",
    rejected: "❌ مرفوض",
  };
  let text = `🔑 <b>حالات التحقق (KYC)</b>\n`;
  text += `الصفحة <b>${page}</b> • إجمالي النتائج: <b>${total}</b>\n\n`;
  if (!rows.length) text += "لا توجد طلبات تحقق بهذا التصنيف.\n";
  rows.forEach((row: any, index: number) => {
    const user = relationOne(row.bot_user);
    const label = user?.username ? `@${escapeTelegramHtml(user.username)}` : escapeTelegramHtml(user?.first_name || "مستخدم");
    text += `${(page - 1) * PAGE_SIZE + index + 1}. <b>${label}</b> — ${statusLabels[row.status] || "حالة غير معروفة"}\n`;
  });

  const buttons: any[][] = [
    [
      inlineBtn("⏳ قيد المراجعة", "adm_kyc_f_pending"),
      inlineBtn("✅ معتمد", "adm_kyc_f_approved"),
      inlineBtn("❌ مرفوض", "adm_kyc_f_rejected"),
    ],
    [inlineBtn("📋 الكل", "adm_kyc"), inlineBtn("🔄 تحديث", `adm_kyc_p_${safeFilter}_${page}`)],
  ];
  const nav: any[] = [];
  if (page > 1) nav.push(inlineBtn("⬅️ السابق", `adm_kyc_p_${safeFilter}_${page - 1}`));
  if (rows.length === PAGE_SIZE && page < 100) nav.push(inlineBtn("التالي ➡️", `adm_kyc_p_${safeFilter}_${page + 1}`));
  if (nav.length) buttons.push(nav);
  buttons.push([inlineBtn("🔙 لوحة التحكم", "admin_panel")]);
  await editMsg(chatId, msgId, text, { inline_keyboard: buttons });
}

// ─── Admin: Orders ─────────────────────────────────────
async function adminShowOrders(chatId: number, msgId: number, filter = "all", requestedPage = 1) {
  const PAGE_SIZE = 5;
  const allowedFilters = new Set(["all", "pending_payment", "new", "in_progress", "completed"]);
  if (!allowedFilters.has(filter)) return editMsg(chatId, msgId, "❌ تصنيف الطلبات غير صالح.", backBtn("admin_panel"));
  const safeFilter = filter;
  const requested = Math.min(100, Math.max(1, Math.floor(Number.isFinite(requestedPage) ? requestedPage : 1)));

  let query = supabase.from("orders")
    .select("id, status, final_price, booster_profit, created_at, assigned_booster_id, bot_user_id, packages(name, games:game_id(name))", { count: "exact" })
    .order("created_at", { ascending: false }).order("id", { ascending: false });

  if (safeFilter !== "all") query = query.eq("status", safeFilter);

  const initial = await query.range((requested - 1) * PAGE_SIZE, requested * PAGE_SIZE - 1);
  if (initial.error) {
    console.error("Admin order list query failed:", initial.error.message);
    return editMsg(chatId, msgId, "⚠️ تعذر تحميل الطلبات حالياً. حاول التحديث بعد قليل.", {
      inline_keyboard: [[inlineBtn("🔄 إعادة المحاولة", `adm_orders_p_${safeFilter}_${requested}`)], [inlineBtn("🔙 لوحة التحكم", "admin_panel")]],
    });
  }

  const total = initial.count ?? 0;
  if (!total) return editMsg(chatId, msgId, "📦 لا توجد طلبات بهذا التصنيف.", {
    inline_keyboard: [
      [inlineBtn("📦 الكل", "adm_orders"), inlineBtn("🔄 تحديث", `adm_orders_p_${safeFilter}_1`)],
      [inlineBtn("🔙 لوحة التحكم", "admin_panel")],
    ],
  });

  const totalPages = Math.ceil(total / PAGE_SIZE);
  const page = Math.min(requested, totalPages);
  let orders = initial.data || [];
  if (page !== requested) {
    let reloadQuery = supabase.from("orders")
      .select("id, status, final_price, booster_profit, created_at, assigned_booster_id, bot_user_id, packages(name, games:game_id(name))", { count: "exact" })
      .order("created_at", { ascending: false }).order("id", { ascending: false });
    if (safeFilter !== "all") reloadQuery = reloadQuery.eq("status", safeFilter);
    const result = await reloadQuery.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
    if (result.error) {
      console.error("Admin order page reload failed:", result.error.message);
      return editMsg(chatId, msgId, "⚠️ تعذر تحميل الصفحة المطلوبة. حاول التحديث.", backBtn("admin_panel"));
    }
    orders = result.data || [];
  }

  if (!orders.length) return editMsg(chatId, msgId, "📦 لا توجد طلبات في هذه الصفحة.", backBtn("admin_panel"));

  const statusEmoji: Record<string, string> = { pending_payment: "💳", new: "🆕", in_progress: "⏳", completed: "✅", cancelled: "❌", delivered: "📬" };
  const statusLabel: Record<string, string> = { pending_payment: "بانتظار الدفع", new: "جديد", in_progress: "قيد التنفيذ", completed: "مكتمل", cancelled: "ملغي", delivered: "تم التسليم" };

  let text = `📦 <b>إدارة الطلبات</b> ${safeFilter !== "all" ? `(${statusLabel[safeFilter] || safeFilter})` : ""}\n`;
  text += `الصفحة <b>${page}</b> من <b>${totalPages}</b> • إجمالي النتائج: <b>${total}</b>\n\n`;
  const btns: any[][] = [];

  orders.forEach((o, i) => {
    text += `${(page - 1) * PAGE_SIZE + i + 1}. ${statusEmoji[o.status] || "📦"} <b>${relationOne(o.packages)?.name || "باقة"}</b>\n`;
    text += `   🎮 ${relationOne(relationOne(o.packages)?.games)?.name || "-"} | 💲 $${o.final_price} | ${statusLabel[o.status] || o.status}\n`;
    text += `   📅 ${new Date(o.created_at).toLocaleDateString("ar")}\n\n`;
    btns.push([inlineBtn(`⚙️ #${o.id.slice(0, 6)} — ${relationOne(o.packages)?.name?.slice(0, 15) || ""}`, `adm_order_${o.id}`)]);
  });

  btns.push([
    inlineBtn("💳", "adm_orders_f_pending_payment"),
    inlineBtn("🆕", "adm_orders_f_new"),
    inlineBtn("⏳", "adm_orders_f_in_progress"),
    inlineBtn("✅", "adm_orders_f_completed"),
    inlineBtn("📦 الكل", "adm_orders"),
  ]);

  const navRow: any[] = [];
  if (page > 1) navRow.push(inlineBtn("⬅️ السابق", `adm_orders_p_${safeFilter}_${page - 1}`));
  if (page < totalPages && page < 100) navRow.push(inlineBtn("التالي ➡️", `adm_orders_p_${safeFilter}_${page + 1}`));
  if (navRow.length) btns.push(navRow);
  btns.push([inlineBtn("🔄 تحديث", `adm_orders_p_${safeFilter}_${page}`)]);

  btns.push([inlineBtn("🔙 لوحة التحكم", "admin_panel")]);
  await editMsg(chatId, msgId, text, { inline_keyboard: btns });
}

async function adminOrderDetail(chatId: number, msgId: number, orderId: string) {
  const { data: order } = await supabase.from("orders")
    .select("*, packages(name, price, games:game_id(name)), client:bot_user_id(first_name, username, telegram_id), booster:assigned_booster_id(first_name, username, telegram_id)")
    .eq("id", orderId).single();

  if (!order) return editMsg(chatId, msgId, "❌ الطلب غير موجود.", backBtn("adm_orders"));

  const statusLabel: Record<string, string> = { pending_payment: "💳 بانتظار الدفع", new: "🆕 جديد (دفع مؤكد)", in_progress: "⏳ قيد التنفيذ", completed: "✅ مكتمل", cancelled: "❌ ملغي", delivered: "📬 تم التسليم" };

  let text = `📋 <b>تفاصيل الطلب (أدمن)</b>\n\n`;
  text += `📋 ID: <code>${order.id.slice(0, 8)}</code>\n`;
  text += `🎮 ${relationOne(relationOne(order.packages)?.games)?.name || "-"} — ${relationOne(order.packages)?.name || "-"}\n`;
  text += `💲 السعر: $${order.final_price} | ربح المعزز: $${order.booster_profit}\n`;
  text += `📌 الحالة: ${statusLabel[order.status] || order.status}\n`;
  text += `👤 العميل: ${order.client?.first_name || order.client?.username || "-"}\n`;
  text += `🎮 المعزز: ${order.booster?.first_name || order.booster?.username || "غير معيّن"}\n`;
  text += `📅 ${new Date(order.created_at).toLocaleDateString("ar")}\n`;
  if (order.notes) text += `📝 ${order.notes}\n`;

  const btns: any[][] = [];

  // Admin can confirm payment (move from pending_payment → new)
  if (order.status === "pending_payment") {
    btns.push([inlineBtn("💳 تأكيد الدفع", `adm_order_status_${orderId}_new`)]);
  }

  if (order.status !== "completed" && order.status !== "cancelled") {
    const statusOptions: { label: string; value: string }[] = [];
    if (order.status !== "in_progress") statusOptions.push({ label: "⏳ قيد التنفيذ", value: "in_progress" });
    text += "\n\nℹ️ التسليم وتأكيد الاستلام يتمان عبر حساب المعزز والعميل لضمان تسجيل المستحقات تلقائياً.\n";
    statusOptions.push({ label: "❌ إلغاء", value: "cancelled" });
    const statusCodes: Record<string, string> = {
      new: "n", in_progress: "p", delivered: "d", completed: "c", cancelled: "x",
    };
    btns.push(statusOptions.map(s => inlineBtn(s.label, `adm_os_${orderId}_${statusCodes[s.value]}`)));
  }

  if (!order.assigned_booster_id && (order.status === "new" || order.status === "in_progress")) {
    btns.push([inlineBtn("🎮 تعيين معزز", `adm_order_assign_${orderId}`)]);
  }

  btns.push([inlineBtn("🔙 الطلبات", "adm_orders"), inlineBtn("🛡️ التحكم", "admin_panel")]);
  await editMsg(chatId, msgId, text, { inline_keyboard: btns });
}

async function adminChangeOrderStatus(chatId: number, msgId: number, orderId: string, newStatus: string) {
  if (newStatus === "completed" || newStatus === "delivered") {
    return editMsg(chatId, msgId,
      "⚠️ لا يمكن للإدارة تجاوز مراحل التسليم أو الإكمال. المعزز يسلّم الطلب والعميل يؤكد الاستلام عبر المسار المالي الذري.",
      backBtn(`adm_order_${orderId}`)
    );
  }
  const allowedStatuses = ["new", "in_progress", "delivered", "completed", "cancelled"];
  if (!allowedStatuses.includes(newStatus)) return editMsg(chatId, msgId, "❌ حالة الطلب غير مسموح بها.", backBtn("adm_orders"));
  const { data: currentOrder } = await supabase.from("orders").select("status, booster_profit, assigned_booster_id").eq("id", orderId).maybeSingle();
  if (!currentOrder) return editMsg(chatId, msgId, "❌ الطلب غير موجود.", backBtn("adm_orders"));
  if (newStatus === "completed" && currentOrder.assigned_booster_id && Number(currentOrder.booster_profit || 0) > 0) {
    return editMsg(chatId, msgId, "⚠️ إكمال الطلب من لوحة الإدارة متوقف حتى تفعيل تسجيل أرباح المعزز بشكل ذري.", backBtn(`adm_order_${orderId}`));
  }
  const { data: changedOrder, error } = await supabase.from("orders").update({ status: newStatus }).eq("id", orderId).eq("status", currentOrder.status).select("id").maybeSingle();
  if (error || !changedOrder) return editMsg(chatId, msgId, "⚠️ لم تتغير حالة الطلب؛ ربما تم تحديثه من جهة أخرى.", backBtn("adm_orders"));

  // Notify client
  const { data: order } = await supabase.from("orders")
    .select("bot_user_id, packages(name, games:game_id(name)), assigned_booster_id").eq("id", orderId).single();
  if (order) {
    const { data: client } = await supabase.from("bot_users").select("telegram_id").eq("id", order.bot_user_id).single();
    const statusLabel: Record<string, string> = { new: "تم تأكيد الدفع ✅ — بانتظار تعيين معزز", in_progress: "قيد التنفيذ ⏳", completed: "مكتمل ✅", cancelled: "ملغي ❌", delivered: "تم التسليم 📬" };
    if (client?.telegram_id) {
      await send(client.telegram_id, `📦 <b>تحديث الطلب</b>\n\n${relationOne(order.packages)?.name || "طلب"}\nالحالة الجديدة: <b>${statusLabel[newStatus] || newStatus}</b>`);
    }

    // If status changed to "new" (payment confirmed), notify boosters about available order
    if (newStatus === "new") {
      // Get game_id from the order's package
      const { data: orderPkg } = await supabase.from("orders")
        .select("package_id, packages(game_id)").eq("id", orderId).single();
      const gameId = relationOne(orderPkg?.packages)?.game_id;
      if (gameId) {
        const { data: boosterGames } = await supabase.from("booster_games").select("bot_user_id").eq("game_id", gameId);
        if (boosterGames?.length) {
          const boosterIds = boosterGames.map((bg: any) => bg.bot_user_id);
          const { data: boosters } = await supabase.from("bot_users")
            .select("telegram_id").in("id", boosterIds)
            .eq("user_type", "booster").eq("is_blocked", false);
          if (boosters) {
            for (const b of boosters) {
              try {
                await send(b.telegram_id,
                  `🔔 <b>طلب جديد متاح!</b>\n\n🎮 ${relationOne(relationOne(order.packages)?.games)?.name || "-"}\n📦 ${relationOne(order.packages)?.name || "-"}\n\n⚡ سارع بقبول الطلب!`,
                  { inline_keyboard: [[inlineBtn("📋 عرض الطلبات", "menu_my_orders")]] }
                );
              } catch (_) { /* skip */ }
            }
          }
        }
      }
    }
  }

  await adminOrderDetail(chatId, msgId, orderId);
}

async function adminAssignBooster(chatId: number, msgId: number, orderId: string) {
  const { data: order } = await supabase.from("orders").select("packages(game_id)").eq("id", orderId).single();
  const gameId = relationOne(order?.packages)?.game_id;

  let boosterIds: string[] = [];
  if (gameId) {
    const { data: bg } = await supabase.from("booster_games").select("bot_user_id").eq("game_id", gameId);
    boosterIds = (bg || []).map(b => b.bot_user_id);
  }

  let query = supabase.from("bot_users").select("id, first_name, username").eq("user_type", "booster").eq("is_blocked", false);
  if (boosterIds.length > 0) query = query.in("id", boosterIds);
  const { data: boosters } = await query.limit(10);

  if (!boosters?.length) return editMsg(chatId, msgId, "❌ لا يوجد معززون متاحون.", backBtn(`adm_order_${orderId}`));

  // Keep the full order ID in the admin's persisted state; Telegram callback_data
  // can carry only 64 bytes, so the button contains the booster ID only.
  userStates[chatId] = {
    ...(userStates[chatId] || {}),
    adminAssignOrderId: orderId,
    adminAssignMessageId: msgId,
  };
  const btns = boosters.map(b => [inlineBtn(`🎮 ${b.first_name || b.username || b.id.slice(0, 6)}`, `adm_as_${b.id}`)]);
  btns.push([inlineBtn("🔙 الطلب", `adm_order_${orderId}`)]);

  await editMsg(chatId, msgId, `🎮 <b>اختر معزز للتعيين:</b>`, { inline_keyboard: btns });
}

async function adminConfirmAssign(chatId: number, msgId: number, orderId: string, boosterId: string) {
  const { data: booster } = await supabase.from("bot_users").select("id, telegram_id, is_blocked, user_type").eq("id", boosterId).maybeSingle();
  const { data: kyc } = await supabase.from("kyc_verifications").select("status").eq("bot_user_id", boosterId).maybeSingle();
  if (!booster || booster.is_blocked || booster.user_type !== "booster" || kyc?.status !== "approved") {
    return editMsg(chatId, msgId, "❌ لا يمكن تعيين هذا الحساب؛ يجب أن يكون معززًا نشطًا وموثقًا.", backBtn(`adm_order_${orderId}`));
  }
  const { data: assigned, error: assignError } = await supabase.from("orders").update({ assigned_booster_id: boosterId, status: "in_progress" })
    .eq("id", orderId).eq("status", "new").is("assigned_booster_id", null).select("id").maybeSingle();
  if (assignError || !assigned) return editMsg(chatId, msgId, "⚠️ لم يعد الطلب متاحًا للتعيين.", backBtn(`adm_order_${orderId}`));
  const { data: order } = await supabase.from("orders").select("booster_profit, bot_user_id, packages(name, games:game_id(name))").eq("id", orderId).single();
  if (booster?.telegram_id && order) {
    await send(booster.telegram_id,
      `🎉 <b>تم تعيينك لطلب جديد!</b>\n\n🎮 ${relationOne(relationOne(order.packages)?.games)?.name || "-"}\n📦 ${relationOne(order.packages)?.name || "-"}\n💰 الربح: $${order.booster_profit}`,
      { inline_keyboard: [[inlineBtn("📋 طلباتي", "menu_my_orders")]] }
    );
  }

  // Notify client
  if (order) {
    const { data: client } = await supabase.from("bot_users").select("telegram_id").eq("id", order.bot_user_id).single();
    if (client?.telegram_id) {
      await send(client.telegram_id,
        `⚡ <b>تم تعيين معزز لطلبك!</b>\n\n📦 ${relationOne(order.packages)?.name}\n\nالمعزز بدأ العمل على طلبك.`,
        { inline_keyboard: [[inlineBtn("📋 طلباتي", "menu_my_orders")]] }
      );
    }
  }

  await adminOrderDetail(chatId, msgId, orderId);
}

// ─── Admin: Users ──────────────────────────────────────
async function adminShowUsers(chatId: number, msgId: number, filter = "all", requestedPage = 1) {
  const PAGE_SIZE = 8;
  const allowedFilters = new Set(["all", "booster", "client", "marketer", "seller", "pending"]);
  if (!allowedFilters.has(filter)) return editMsg(chatId, msgId, "❌ تصنيف المستخدمين غير صالح.", backBtn("admin_panel"));
  const safeFilter = filter;
  const requested = Math.min(100, Math.max(1, Math.floor(Number.isFinite(requestedPage) ? requestedPage : 1)));

  const loadPage = async (page: number) => {
    let query = supabase.from("bot_users")
      .select("id, first_name, username, user_type, is_blocked, created_at", { count: "exact" })
      .order("created_at", { ascending: false }).order("id", { ascending: false });
    if (safeFilter !== "all") query = query.eq("user_type", safeFilter);
    return await query.range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  };

  const initial = await loadPage(requested);
  if (initial.error) {
    console.error("Admin user list query failed:", initial.error.message);
    return editMsg(chatId, msgId, "⚠️ تعذر تحميل المستخدمين حالياً. حاول التحديث.", {
      inline_keyboard: [[inlineBtn("🔄 إعادة المحاولة", `adm_users_p_${safeFilter}_${requested}`)], [inlineBtn("🔙 لوحة التحكم", "admin_panel")]],
    });
  }

  const total = initial.count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(requested, totalPages);
  const result = page === requested ? initial : await loadPage(page);
  if (result.error) {
    console.error("Admin user page reload failed:", result.error.message);
    return editMsg(chatId, msgId, "⚠️ تعذر تحميل صفحة المستخدمين المطلوبة.", backBtn("admin_panel"));
  }
  const users = result.data || [];
  if (!users.length) return editMsg(chatId, msgId, "👥 لا يوجد مستخدمون بهذا التصنيف.", backBtn("admin_panel"));

  const typeLabels: Record<string, string> = { booster: "🎮", client: "👤", marketer: "📢", seller: "🏪", pending: "⏳" };
  let text = `👥 <b>المستخدمون</b> (${safeFilter})\nالصفحة <b>${page}</b> من <b>${totalPages}</b> • الإجمالي: <b>${total}</b>\n\n`;
  const btns: any[][] = [];

  users.forEach((u, i) => {
    const blocked = u.is_blocked ? "🚫" : "";
    const displayName = escapeTelegramHtml(u.first_name || u.username || "مستخدم");
    const username = escapeTelegramHtml(u.username || "-");
    text += `${(page - 1) * PAGE_SIZE + i + 1}. ${typeLabels[u.user_type] || "👤"} ${blocked} <b>${displayName}</b>\n`;
    text += `   @${username} | ${u.user_type}\n\n`;
    btns.push([inlineBtn(`${typeLabels[u.user_type] || "👤"} ${(u.first_name || u.username || u.id).slice(0, 24)}`, `adm_user_${u.id}`)]);
  });

  btns.push([
    inlineBtn("🎮 معززين", "adm_users_f_booster"),
    inlineBtn("👤 عملاء", "adm_users_f_client"),
    inlineBtn("📢 مسوقين", "adm_users_f_marketer"),
    inlineBtn("📦 الكل", "adm_users"),
  ]);

  const navRow: any[] = [];
  if (page > 1) navRow.push(inlineBtn("⬅️ السابق", `adm_users_p_${safeFilter}_${page - 1}`));
  if (page < totalPages && page < 100) navRow.push(inlineBtn("التالي ➡️", `adm_users_p_${safeFilter}_${page + 1}`));
  if (navRow.length) btns.push(navRow);
  btns.push([inlineBtn("🔄 تحديث", `adm_users_p_${safeFilter}_${page}`)]);
  btns.push([inlineBtn("🔙 لوحة التحكم", "admin_panel")]);
  await editMsg(chatId, msgId, text, { inline_keyboard: btns });
}

async function adminUserDetail(chatId: number, msgId: number, userId: string) {
  const { data: user } = await supabase.from("bot_users")
    .select("id, first_name, last_name, username, telegram_id, user_type, is_blocked, created_at")
    .eq("id", userId).maybeSingle();
  if (!user) return editMsg(chatId, msgId, "❌ المستخدم غير موجود.", backBtn("adm_users"));

  const { count: orderCount } = await supabase.from("orders").select("id", { count: "exact", head: true }).eq("bot_user_id", userId);
  const { data: wallet } = await supabase.from("wallets").select("balance, total_earned").eq("bot_user_id", userId).maybeSingle();

  const typeLabels: Record<string, string> = { booster: "معزز 🎮", client: "عميل 👤", marketer: "مسوّق 📢", seller: "بائع 🏪" };
  const firstName = escapeTelegramHtml(user.first_name || "-");
  const lastName = escapeTelegramHtml(user.last_name || "");
  const username = escapeTelegramHtml(user.username || "-");

  let text = `👤 <b>تفاصيل المستخدم</b>\n\n`;
  text += `📌 الاسم: ${firstName} ${lastName}\n`;
  text += `📱 يوزر: @${username}\n`;
  text += `🆔 Telegram: <code>${user.telegram_id}</code>\n`;
  text += `📌 النوع: ${typeLabels[user.user_type] || escapeTelegramHtml(user.user_type)}\n`;
  text += `${user.is_blocked ? "🚫 محظور" : "✅ نشط"}\n`;
  text += `📦 طلبات: ${orderCount || 0}\n`;
  if (wallet) text += `💰 رصيد: $${wallet.balance} | أرباح: $${wallet.total_earned}\n`;
  text += `📅 التسجيل: ${new Date(user.created_at).toLocaleDateString("ar")}\n`;

  const btns: any[][] = [];
  btns.push([inlineBtn(user.is_blocked ? "✅ إلغاء الحظر" : "🚫 حظر", `adm_user_block_${userId}`)]);
  btns.push([inlineBtn("📩 إرسال رسالة", `adm_user_msg_${userId}`)]);
  btns.push([inlineBtn("🔙 المستخدمون", "adm_users"), inlineBtn("🛡️ التحكم", "admin_panel")]);

  await editMsg(chatId, msgId, text, { inline_keyboard: btns });
}

async function adminToggleBlock(chatId: number, msgId: number, userId: string) {
  const { data: user } = await supabase.from("bot_users").select("is_blocked, telegram_id").eq("id", userId).single();
  if (!user) return;
  const newBlocked = !user.is_blocked;
  await supabase.from("bot_users").update({ is_blocked: newBlocked }).eq("id", userId);

  if (user.telegram_id) {
    await send(user.telegram_id, newBlocked ? "⛔ تم حظر حسابك من قبل الإدارة." : "✅ تم إلغاء حظر حسابك. يمكنك استخدام البوت مجدداً.");
  }

  await adminUserDetail(chatId, msgId, userId);
}

async function adminSendMsgPrompt(chatId: number, msgId: number, userId: string, actorBotUserId: string) {
  userStates[chatId] = { step: "admin_send_msg", targetUserId: userId, actorBotUserId };
  await saveState(chatId);
  await editMsg(chatId, msgId, `📩 <b>إرسال رسالة</b>\n\nاكتب الرسالة التي تريد إرسالها لهذا المستخدم:`);
}

async function adminSendMsg(chatId: number, text: string) {
  const state = userStates[chatId];
  if (!state || state.step !== "admin_send_msg") return;

  const { targetUserId, actorBotUserId } = state;
  if (!actorBotUserId || !await hasAdminPermission(actorBotUserId, "users")) {
    await clearPersistedState(chatId);
    return send(chatId, "🚫 انتهت صلاحية تنفيذ هذه العملية.");
  }
  const { data: actor } = await supabase.from("bot_users").select("telegram_id").eq("id", actorBotUserId).maybeSingle();
  if (!actor?.telegram_id || String(actor.telegram_id) !== String(chatId)) {
    await clearPersistedState(chatId);
    return send(chatId, "🚫 تعذر التحقق من هوية المشرف.");
  }
  delete userStates[chatId];
  await clearPersistedState(chatId);

  const { data: target } = await supabase.from("bot_users").select("telegram_id, first_name").eq("id", targetUserId).single();
  if (!target?.telegram_id) return send(chatId, "❌ لم يتم العثور على المستخدم.");

  await send(target.telegram_id, `📩 <b>رسالة من الإدارة:</b>\n\n${escapeTelegramHtml(text.trim().slice(0, 2000))}`);
  await send(chatId, `✅ تم إرسال الرسالة إلى ${target.first_name || "المستخدم"}.`,
    { inline_keyboard: [[inlineBtn("👥 المستخدمون", "adm_users"), inlineBtn("🛡️ التحكم", "admin_panel")]] }
  );
}

// ─── Admin: Broadcast ──────────────────────────────────
async function adminBroadcastPrompt(chatId: number, msgId: number, actorBotUserId: string) {
  userStates[chatId] = { step: "admin_broadcast", actorBotUserId };
  await saveState(chatId);
  await editMsg(chatId, msgId, `📢 <b>رسالة جماعية</b>\n\nاكتب الرسالة التي تريد إرسالها لجميع المستخدمين:`);
}

async function adminSendBroadcast(chatId: number, text: string) {
  const state = userStates[chatId];
  if (!state || state.step !== "admin_broadcast") return;
  const actorBotUserId = state.actorBotUserId;
  if (!actorBotUserId || !await hasAdminPermission(actorBotUserId, "broadcast")) {
    await clearPersistedState(chatId);
    return send(chatId, "🚫 انتهت صلاحية تنفيذ الإرسال الجماعي.");
  }
  const { data: actor } = await supabase.from("bot_users").select("telegram_id").eq("id", actorBotUserId).maybeSingle();
  if (!actor?.telegram_id || String(actor.telegram_id) !== String(chatId)) {
    await clearPersistedState(chatId);
    return send(chatId, "🚫 تعذر التحقق من هوية المشرف.");
  }
  delete userStates[chatId];
  await clearPersistedState(chatId);

  const broadcastText = text.trim().slice(0, 2000);
  if (!broadcastText) return send(chatId, "❌ لا يمكن إرسال إعلان فارغ.");

  const { data: users, error: usersError } = await supabase.from("bot_users")
    .select("telegram_id").eq("is_blocked", false);
  if (usersError) throw usersError;
  if (!users?.length) return send(chatId, "❌ لا يوجد مستخدمون.");

  const { data: broadcast, error: broadcastInsertError } = await supabase.from("broadcasts").insert({
    message: broadcastText,
    total_count: users.length,
    sent_count: 0,
    status: "sending",
  }).select("id").single();
  if (broadcastInsertError || !broadcast?.id) {
    throw broadcastInsertError || new Error("Broadcast record could not be created");
  }

  let sent = 0;
  for (const u of users) {
    try {
      const result = await send(
        u.telegram_id,
        `📢 <b>إعلان:</b>\\n\\n${escapeTelegramHtml(broadcastText)}`
      );
      if (result?.ok === true) sent++;
    } catch (_) { /* failed delivery is not counted as sent */ }
  }

  const { error: broadcastUpdateError } = await supabase.from("broadcasts").update({
    sent_count: sent,
    status: sent === users.length ? "sent" : "partial",
  }).eq("id", broadcast.id).eq("status", "sending");
  if (broadcastUpdateError) throw broadcastUpdateError;

  await send(chatId,
    `📢 <b>اكتمل تنفيذ الإرسال الجماعي</b>\\n\\n✅ نجح: ${sent}\\n⚠️ لم يصل: ${users.length - sent}\\n👥 الإجمالي: ${users.length}`,
    { inline_keyboard: [[inlineBtn("🛡️ لوحة التحكم", "admin_panel")]] }
  );
}

// ─── Admin: Withdrawals ────────────────────────────────
async function adminShowWithdrawals(chatId: number, msgId: number, requestedPage = 1) {
  const PAGE_SIZE = 5;
  const requested = Math.min(100, Math.max(1, Math.floor(Number.isFinite(requestedPage) ? requestedPage : 1)));
  const loadPage = async (page: number) => await supabase.from("withdraw_requests")
    .select("id, amount, status, payment_method, created_at, bot_user_id, bot_users:bot_user_id(first_name, username)", { count: "exact" })
    .eq("status", "pending")
    .order("created_at", { ascending: true }).order("id", { ascending: true })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

  const initial = await loadPage(requested);
  if (initial.error) {
    console.error("Admin withdrawal list query failed:", initial.error.message);
    return editMsg(chatId, msgId, "⚠️ تعذر تحميل طلبات السحب حالياً. حاول التحديث بعد قليل.", {
      inline_keyboard: [[inlineBtn("🔄 إعادة المحاولة", `adm_wd_p_${requested}`)], [inlineBtn("🔙 لوحة التحكم", "admin_panel")]],
    });
  }

  const total = initial.count ?? 0;
  if (!total) return editMsg(chatId, msgId, "💳 لا توجد طلبات سحب معلقة.", {
    inline_keyboard: [[inlineBtn("🔄 تحديث", "adm_withdrawals")], [inlineBtn("🔙 لوحة التحكم", "admin_panel")]],
  });

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const page = Math.min(requested, totalPages);
  let requests = initial.data || [];
  if (page !== requested) {
    const corrected = await loadPage(page);
    if (corrected.error) {
      console.error("Admin withdrawal page correction failed:", corrected.error.message);
      return editMsg(chatId, msgId, "⚠️ تعذر تحميل الصفحة المطلوبة. حاول التحديث.", backBtn("admin_panel"));
    }
    requests = corrected.data || [];
  }
  if (!requests.length) return editMsg(chatId, msgId, "💳 لا توجد طلبات في هذه الصفحة.", backBtn("admin_panel"));

  const methodLabels: Record<string, string> = { vodafone: "فودافون كاش", instapay: "انستاباي", bank: "تحويل بنكي", usdt: "USDT" };
  let text = `💳 <b>طلبات السحب المعلقة</b>\nالصفحة <b>${page}</b> من <b>${totalPages}</b> • الإجمالي: <b>${total}</b>\n\n`;
  text += "⚠️ إجراءات الموافقة والرفض متوقفة مؤقتًا حتى تتم معالجة الرصيد والطلب داخل معاملة واحدة.\n\n";
  const btns: any[][] = [];
  requests.forEach((r, i) => {
    const user = (r as any).bot_users;
    text += `${(page - 1) * PAGE_SIZE + i + 1}. <b>$${r.amount}</b> — ${methodLabels[r.payment_method || ""] || r.payment_method || "-"}\n`;
    text += `   👤 ${user?.first_name || user?.username || "-"}\n`;
    text += `   📅 ${new Date(r.created_at).toLocaleDateString("ar")}\n\n`;
  });

  const navRow: any[] = [];
  if (page > 1) navRow.push(inlineBtn("⬅️ السابق", `adm_wd_p_${page - 1}`));
  if (page < totalPages && page < 100) navRow.push(inlineBtn("التالي ➡️", `adm_wd_p_${page + 1}`));
  if (navRow.length) btns.push(navRow);
  btns.push([inlineBtn("🔄 تحديث", `adm_wd_p_${page}`)]);
  btns.push([inlineBtn("🔙 لوحة التحكم", "admin_panel")]);
  await editMsg(chatId, msgId, text, { inline_keyboard: btns });
}

// ─── Admin: Stats ──────────────────────────────────────
async function adminShowStats(chatId: number, msgId: number) {
  const [ordersAll, ordersNew, ordersCompleted, usersAll] = await Promise.all([
    supabase.from("orders").select("id", { count: "exact", head: true }),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "new"),
    supabase.from("orders").select("id", { count: "exact", head: true }).eq("status", "completed"),
    supabase.from("bot_users").select("id", { count: "exact", head: true }),
  ]);

  if (ordersAll.error || ordersNew.error || ordersCompleted.error || usersAll.error) {
    console.error("Admin statistics query failed; one or more aggregate counts were unavailable.");
    return editMsg(chatId, msgId, "⚠️ تعذر تحميل إحصائيات المنصة حالياً. حاول التحديث.", {
      inline_keyboard: [[inlineBtn("🔄 تحديث", "adm_stats")], [inlineBtn("🔙 لوحة التحكم", "admin_panel")]],
    });
  }

  const text = `📊 <b>إحصائيات المنصة</b>\n\n` +
    `📦 إجمالي الطلبات: <b>${ordersAll.count || 0}</b>\n` +
    `🆕 طلبات جديدة: <b>${ordersNew.count || 0}</b>\n` +
    `✅ مكتملة: <b>${ordersCompleted.count || 0}</b>\n\n` +
    `👥 إجمالي المستخدمين: <b>${usersAll.count || 0}</b>\n\n` +
    "🔐 تفاصيل الأرصدة والمعاملات المالية متاحة فقط داخل مساراتها المحمية في لوحة الموقع.";

  await editMsg(chatId, msgId, text, backBtn("admin_panel"));
}

// ─── Help ──────────────────────────────────────────────
function helpMessageText() {
  return `🛟 <b>مركز المساعدة — XproBOOST</b>\n\n` +
    `اختر القسم المناسب للوصول إلى إرشادات مختصرة:\n\n` +
    `📦 الطلبات والخدمات — تصفح الخدمات ومتابعة الطلبات.\n` +
    `👤 الحساب والإعدادات — إدارة ملفك وتفضيلاتك.\n` +
    `🛡️ الأمان — حماية حسابك وبياناتك.\n\n` +
    `📞 الدعم: @XproBOOST_Support\n` +
    `🌐 الموقع: ${PUBLIC_APP_URL}`;
}

function helpKeyboard() {
  return { inline_keyboard: [
    [inlineBtn("📦 الطلبات والخدمات", "help_topic_orders")],
    [inlineBtn("👤 الحساب والإعدادات", "help_topic_account")],
    [inlineBtn("🛡️ أمان الحساب", "help_topic_safety")],
    [inlineBtn("🎫 الدعم الفني", "menu_chat")],
    [inlineBtn("🏠 الرئيسية", "menu_main")]
  ]};
}

function showHelp(chatId: number, msgId: number) {
  return editMsg(chatId, msgId, helpMessageText(), helpKeyboard());
}
function showHelpTopic(chatId: number, msgId: number, topic: string) {
  const topics: Record<string, { title: string; body: string }> = {
    orders: { title: "📦 الطلبات والخدمات", body: "• تصفح الألعاب والخدمات من قائمة الخدمات والأسعار.\n• راجع تفاصيل الخدمة قبل المتابعة.\n• تابع حالة الطلب من «طلباتي».\n• لا ترسل كلمة المرور أو رموز التحقق داخل المحادثة." },
    account: { title: "👤 الحساب والإعدادات", body: "• استخدم الإعدادات لمراجعة نوع حسابك وربط حساب الموقع.\n• استخدم حسابك الشخصي فقط.\n• لا تشارك رموز تسجيل الدخول أو بيانات الاسترداد." },
    safety: { title: "🛡️ أمان الحساب", body: "• لا تشارك كلمة المرور أو رموز التحقق أو رموز الاسترداد.\n• لا تثق في روابط مجهولة تدّعي أنها دعم رسمي.\n• عند الشك، تواصل مع الدعم من داخل البوت." }
  };
  const item = topics[topic];
  if (!item) return showHelp(chatId, msgId);
  return editMsg(chatId, msgId, `<b>${item.title}</b>\n\n${item.body}`, {
    inline_keyboard: [
      [inlineBtn("↩️ مركز المساعدة", "menu_help")],
      [inlineBtn("🎫 التواصل مع الدعم", "menu_chat"), inlineBtn("🏠 الرئيسية", "menu_main")]
    ]
  });
}

// ─── Submit Rating ─────────────────────────────────────
async function submitRating(chatId: number, msgId: number | null, orderId: string, ratingValue: number, clientBotUserId: string, comment: string | null) {
  if (!Number.isInteger(ratingValue) || ratingValue < 1 || ratingValue > 5) {
    return send(chatId, "❌ التقييم يجب أن يكون من 1 إلى 5.");
  }
  const { data: order } = await supabase.from("orders")
    .select("assigned_booster_id, bot_user_id, status").eq("id", orderId).eq("bot_user_id", clientBotUserId).maybeSingle();

  if (order && order.status === "completed" && order.assigned_booster_id) {
    const insertData: any = {
      order_id: orderId,
      booster_bot_user_id: order.assigned_booster_id,
      client_bot_user_id: clientBotUserId,
      rating: ratingValue,
    };
    if (comment) insertData.comment = comment;

    const { error } = await supabase.from("booster_ratings").insert(insertData);

    const stars = "⭐".repeat(ratingValue);
    const commentText = comment ? `\n💬 تعليقك: "${comment}"` : "";

    if (!error) {
      const successMsg = `✅ <b>شكراً لتقييمك!</b>\n\n${stars} (${ratingValue}/5)${commentText}\n\nنقدّر رأيك ونسعى دائماً لتحسين الخدمة.`;
      const kb = { inline_keyboard: [[inlineBtn("📦 طلب جديد", "menu_new_order"), inlineBtn("🏠 الرئيسية", "menu_main")]] };

      if (msgId) {
        await editMsg(chatId, msgId, successMsg, kb);
      } else {
        await send(chatId, successMsg, kb);
      }

      const { data: booster } = await supabase.from("bot_users").select("telegram_id").eq("id", order.assigned_booster_id).single();
      if (booster?.telegram_id) {
        const boosterComment = comment ? `\n💬 التعليق: "${comment}"` : "";
        await send(booster.telegram_id,
          `⭐ <b>تقييم جديد!</b>\n\nحصلت على تقييم ${stars} (${ratingValue}/5) من عميل.${boosterComment}\nاستمر في العمل الرائع! 💪`,
        );
      }
    } else {
      const errMsg = `✅ تم تأكيد الاستلام! (تم التقييم مسبقاً)`;
      const kb = { inline_keyboard: [[inlineBtn("🏠 الرئيسية", "menu_main")]] };
      if (msgId) await editMsg(chatId, msgId, errMsg, kb);
      else await send(chatId, errMsg, kb);
    }
  }
}

// ─── Notify handler ────────────────────────────────────
async function handleNotify(body: any) {
  const { telegram_id, message } = body;
  if (telegram_id && message) {
    await send(telegram_id, message);
    return new Response(JSON.stringify({ ok: true }), { headers: corsHeaders });
  }
  return new Response(JSON.stringify({ error: "Missing params" }), { status: 400, headers: corsHeaders });
}

// ─── Handle text messages ──────────────────────────────
async function handleTextMessage(chatId: number, from: any, text: string, botUser: any) {
  await loadState(chatId);
  const state = userStates[chatId];
  if (!state) return;

  // Never allow a persisted conversation to be continued by another Telegram user.
  if (state.botUserId && state.botUserId !== botUser.id) {
    await clearPersistedState(chatId);
    return send(chatId, "انتهت الجلسة لعدم تطابق صاحب المحادثة. ابدأ من جديد عبر /menu.");
  }
  if (state.step === "admin_send_msg" || state.step === "admin_broadcast") {
    const requiredStatePermission = state.step === "admin_send_msg" ? "users" : "broadcast";
    if (!state.actorBotUserId || state.actorBotUserId !== botUser.id ||
        !await hasAdminPermission(botUser.id, requiredStatePermission)) {
      await clearPersistedState(chatId);
      return send(chatId, "🚫 انتهت صلاحية جلسة الإدارة أو لا تملك الصلاحية المطلوبة.");
    }
  }

  // Chat with admin
  if (state.step === "chat_admin_msg") {
    await sendChatToAdmin(chatId, text);
    return;
  }

  // Sell account flow
  if (state.step?.startsWith("sell_")) {
    const handled = await handleSellFlow(chatId, text);
    if (handled) return;
  }

  // Rating comment flow
  if (state.step === "rating_comment") {
    const { orderId, ratingValue, clientBotUserId } = state;
    const comment = text.trim().substring(0, 500);
    await clearPersistedState(chatId);
    await submitRating(chatId, null, orderId, ratingValue, clientBotUserId, comment);
    return;
  }

  // Legacy withdrawal conversations are stopped without creating requests or reserving funds.
  if (state.step === "withdraw_details") {
    await clearPersistedState(chatId);
    delete userStates[chatId];
    await send(chatId, "⚠️ طلبات السحب متوقفة مؤقتًا لحماية الأرصدة. لم يتم إنشاء طلب أو حجز أي مبلغ.", backBtn("menu_wallet"));
    return;
  }

  // Dispute reason flow
  if (state.step === "dispute_reason") {
    await submitDispute(chatId, text);
    return;
  }

  // Admin: send message to user
  if (state.step === "admin_send_msg") {
    await adminSendMsg(chatId, text);
    return;
  }

  // Admin: broadcast
  if (state.step === "admin_broadcast") {
    await adminSendBroadcast(chatId, text);
    return;
  }

  // Custom auction bid
  if (state.step === "auc_custom_amount") {
    await clearPersistedState(chatId);
    return send(chatId, "⚠️ المزايدة متوقفة مؤقتًا لحين تفعيل المعالجة الذرية. لم يتم تسجيل أي مزايدة.", backBtn("menu_auctions"));
  }

  // Custom withdraw amount
  if (state.step === "withdraw_custom_amount") {
    await clearPersistedState(chatId);
    delete userStates[chatId];
    await send(chatId, "⚠️ طلبات السحب متوقفة مؤقتًا لحماية الأرصدة. لم يتم إنشاء طلب أو حجز أي مبلغ.", backBtn("menu_wallet"));
    return;
  }

  // Order note flow (existing order)
  if (state.step === "order_note") {
    const note = text.trim().slice(0, 500);
    const { data: noteUpdated, error: noteError } = await supabase.from("orders").update({ notes: note })
      .eq("id", state.orderId).eq("assigned_booster_id", botUser.id)
      .in("status", ["new", "in_progress"]).select("id").maybeSingle();
    await clearPersistedState(chatId);
    if (noteError || !noteUpdated) return send(chatId, "❌ لم يتم تحديث الملاحظة؛ يجب أن تكون المعزز المعيّن والطلب ما زال مفتوحًا.");
    await send(chatId, `✅ تم إضافة الملاحظة.`, { inline_keyboard: [[inlineBtn("📋 طلباتي", "menu_my_orders"), inlineBtn("🏠 الرئيسية", "menu_main")]] });
    return;
  }

  // Smart order: custom quantity
  if (state.step === "order_custom_qty") {
    const num = parseInt(text.trim());
    const qc = getQuantityConfig(state.service);
    if (isNaN(num) || num < qc.min || num > qc.max) {
      await send(chatId, `❌ يرجى إرسال رقم بين <b>${fmtNum(qc.min)}</b> و <b>${fmtNum(qc.max)}</b>:`, undefined);
      return;
    }
    userStates[chatId] = { ...state, step: "order_qty", quantity: num };
    await saveState(chatId);
    const disc = await getDiscountForQuantity(num);
    const price = calcPrice(state.service, num, [], disc.discount_percentage);
    await send(chatId,
      `✅ الكمية: <b>${fmtNum(num)} ${state.service?.unit_label || ""}</b>\n` +
      (disc.discount_percentage > 0 ? `🏷 خصم: <b>-${disc.discount_percentage}%</b>\n` : "") +
      `💰 السعر: <b>${fmtPrice(price.final)}</b>\n` +
      `⏱ الوقت: ~${price.estHours} ساعة\n\n` +
      `اختر الخطوة التالية:`,
      { inline_keyboard: [
        [inlineBtn("⚡ الإضافات", `om_${state.serviceId}`)],
        [inlineBtn("📋 ملخص الطلب", `ou_${state.serviceId}`)],
        [inlineBtn("🔙 تغيير الكمية", `os_${state.serviceId}`)],
      ]}
    );
    return;
  }

  // Smart order: add note
  if (state.step === "order_add_note") {
    userStates[chatId] = { ...state, step: "order_qty", notes: text.trim().substring(0, 500) };
    await saveState(chatId);
    await send(chatId,
      `✅ تم إضافة الملاحظة: <i>"${text.trim().substring(0, 100)}"</i>`,
      { inline_keyboard: [[inlineBtn("📋 ملخص الطلب", `ou_${state.serviceId}`)]] }
    );
    return;
  }

  // Smart order: enter coupon code
  if (state.step === "order_enter_coupon") {
    const code = text.trim().toUpperCase();
    // Calculate current price to validate coupon
    const { data: service } = await supabase.from("services").select("*").eq("id", state.serviceId).single();
    if (!service) { await send(chatId, "❌ خطأ في الخدمة."); return; }
    const qty = state.quantity || 1;
    const selectedModIds = state.selectedModifiers || [];
    const { data: allMods } = await supabase.from("dynamic_modifiers").select("*").eq("is_active", true);
    const activeMods = (allMods || []).filter((m: any) => selectedModIds.includes(m.id));
    const disc = await getDiscountForQuantity(qty);
    const price = calcPrice(service, qty, activeMods, disc.discount_percentage);

    const result = await validateCoupon(code, price.final);
    if (!result.valid) {
      await send(chatId, `${result.error}\n\nأرسل كود آخر أو اضغط تخطي:`,
        { inline_keyboard: [[inlineBtn("⏭ تخطي", `ou_${state.serviceId}`)]] });
      return;
    }

    userStates[chatId] = { ...state, step: "order_qty", couponCode: code };
    await saveState(chatId);
    await send(chatId,
      `✅ <b>تم تطبيق الكوبون!</b>\n\n` +
      `🎟 الكود: <code>${code}</code>\n` +
      `💰 الخصم: <b>${fmtPrice(result.discountAmount || 0)}</b>\n` +
      `💵 السعر بعد الخصم: <b>${fmtPrice(Math.max(price.final - (result.discountAmount || 0), 5))}</b>`,
      { inline_keyboard: [[inlineBtn("📋 ملخص الطلب", `ou_${state.serviceId}`)]] }
    );
    return;
  }

  // KYC flow
  if (state.step === "kyc_name") {
    await supabase.from("kyc_verifications").upsert({
      bot_user_id: state.botUserId,
      full_name: text.trim(),
      status: "pending",
    }, { onConflict: "bot_user_id" });
    userStates[chatId] = { ...state, step: "kyc_name_confirm", name: text.trim() };
    await saveState(chatId);
    await send(chatId,
      `📝 <b>الخطوة 1/4 — تأكيد الاسم</b>\n\n` +
      `الاسم: <b>${text.trim()}</b>\n\n` +
      `هل هذا صحيح؟`,
      { inline_keyboard: [
        [inlineBtn("✅ نعم، صحيح", "kyc_confirm_name"), inlineBtn("✏️ تعديل", "kyc_redo_name")],
      ]}
    );
  } else if (state.step === "kyc_email") {
    await supabase.from("kyc_verifications").update({ email: text.trim() }).eq("bot_user_id", state.botUserId);
    userStates[chatId] = { ...state, step: "kyc_email_confirm", email: text.trim() };
    await saveState(chatId);
    await send(chatId,
      `📧 <b>الخطوة 2/4 — تأكيد الإيميل</b>\n\n` +
      `الإيميل: <b>${text.trim()}</b>\n\n` +
      `هل هذا صحيح؟`,
      { inline_keyboard: [
        [inlineBtn("✅ نعم، صحيح", "kyc_confirm_email"), inlineBtn("✏️ تعديل", "kyc_redo_email")],
      ]}
    );
  } else if (state.step === "link_email") {
    // Legacy persisted email-link states are deliberately not accepted:
    // an email address is not proof of ownership of a site account.
    await clearPersistedState(chatId);
    await send(chatId,
      "🔐 لأمان حسابك، تم إيقاف الربط باستخدام البريد الإلكتروني. سجّل الدخول إلى الموقع وأنشئ رابط ربط مؤقتًا من صفحة ربط Telegram.",
      { inline_keyboard: [[{ text: "🔗 فتح صفحة الربط الآمن", url: `${PUBLIC_APP_URL}/account/link-telegram` }]] }
    );
  }
  if (userStates[chatId]) await saveState(chatId);
}

// ─── Handle photo messages (KYC photos) ────────────────
async function handlePhotoMessage(chatId: number, photo: any, botUser: any) {
  await loadState(chatId);
  const state = userStates[chatId];
  if (!state) return;

  const fileId = photo[photo.length - 1].file_id;
  const fileInfo = await tg("getFile", { file_id: fileId });
  const filePath = fileInfo.result?.file_path;
  const fileUrl = `https://api.telegram.org/file/bot${BOT_TOKEN}/${filePath}`;

  if (state.step === "kyc_id_photo") {
    await supabase.from("kyc_verifications").update({ id_photo_url: fileUrl }).eq("bot_user_id", state.botUserId);
    userStates[chatId] = { ...state, step: "kyc_id_photo_confirm" };
    await saveState(chatId);
    await send(chatId,
      `📸 <b>الخطوة 3/4 — تأكيد صورة الهوية</b>\n\n` +
      `✅ تم استلام الصورة.\n\n` +
      `هل الصورة واضحة ومقروءة؟`,
      { inline_keyboard: [
        [inlineBtn("✅ نعم، واضحة", "kyc_confirm_id_photo"), inlineBtn("🔄 إعادة الإرسال", "kyc_redo_id_photo")],
      ]}
    );
  } else if (state.step === "kyc_selfie") {
    await supabase.from("kyc_verifications").update({ selfie_photo_url: fileUrl }).eq("bot_user_id", state.botUserId);
    userStates[chatId] = { ...state, step: "kyc_selfie_confirm" };
    await saveState(chatId);
    await send(chatId,
      `🤳 <b>الخطوة 4/4 — تأكيد السيلفي</b>\n\n` +
      `✅ تم استلام السيلفي.\n\n` +
      `هل الصورة واضحة وتظهر وجهك مع الوثيقة؟`,
      { inline_keyboard: [
        [inlineBtn("✅ نعم، واضحة", "kyc_confirm_selfie"), inlineBtn("🔄 إعادة الإرسال", "kyc_redo_selfie")],
      ]}
    );
  } else if (state.step === "payment_proof_upload") {
    // Re-check ownership and payment state at upload time; callback data/state alone is not authorization.
    const orderId = state.paymentProofOrderId;
    if (!orderId || state.botUserId !== botUser.id) {
      await clearPersistedState(chatId);
      return send(chatId, "❌ تعذر التحقق من ملكية الطلب. ابدأ من قائمة طلباتك.");
    }

    const { data: ownedOrder } = await supabase.from("orders")
      .select("id, status")
      .eq("id", orderId)
      .eq("bot_user_id", botUser.id)
      .maybeSingle();

    if (!ownedOrder || ownedOrder.status !== "pending_payment") {
      await clearPersistedState(chatId);
      return send(chatId, "❌ هذا الطلب غير تابع لحسابك أو لم يعد في انتظار الدفع.");
    }

    try {
      const ext = (filePath?.split(".").pop() || "").toLowerCase();
      const allowedExtensions = ["jpg", "jpeg", "png", "webp"];
      if (!allowedExtensions.includes(ext)) {
        return send(chatId, "❌ صيغة الصورة غير مدعومة. أرسل صورة JPG أو PNG أو WEBP.");
      }

      const fileRes = await fetch(fileUrl);
      if (!fileRes.ok) throw new Error("تعذر تنزيل الصورة من Telegram");
      const fileBlob = await fileRes.arrayBuffer();
      if (fileBlob.byteLength > 8 * 1024 * 1024) {
        return send(chatId, "❌ حجم الصورة أكبر من الحد المسموح (8 ميجابايت).");
      }

      const mimeType = ext === "png" ? "image/png" : ext === "webp" ? "image/webp" : "image/jpeg";
      const storagePath = `${orderId}/${crypto.randomUUID()}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from("payment-proofs")
        .upload(storagePath, fileBlob, { contentType: mimeType, upsert: false });

      if (uploadErr) {
        await send(chatId, `❌ فشل رفع الصورة: ${uploadErr.message}`);
        return;
      }

      // Store the private object path, never a public URL. Admins create short-lived signed URLs.
      // Conditional owner + status filter prevents writing a proof to another user's or processed order.
      const { data: updatedOrder, error: updateError } = await supabase.from("orders").update({
        payment_proof_url: storagePath,
        status: "new",
      })
        .eq("id", orderId)
        .eq("bot_user_id", botUser.id)
        .eq("status", "pending_payment")
        .select("id")
        .maybeSingle();

      if (updateError || !updatedOrder) {
        await supabase.storage.from("payment-proofs").remove([storagePath]);
        await send(chatId, "⚠️ لم يتم ربط الإيصال بالطلب؛ ربما تمت معالجته بالفعل. أعد فتح طلباتك.");
        return;
      }

      // Clear state
      delete userStates[chatId];
      await supabase.from("bot_user_states").delete().eq("chat_id", chatId);

      await send(chatId,
        `✅ <b>تم إرسال إثبات الدفع بنجاح!</b>\n\n` +
        `📋 رقم الطلب: <code>${orderId.slice(0, 8)}</code>\n\n` +
        `⏳ يقوم الأدمن الآن بالتحقق من الدفع.\n` +
        `سيتم إشعارك فور التأكيد وتعيين معزز لطلبك.`,
        { inline_keyboard: [
          [inlineBtn("📋 طلباتي", "menu_my_orders"), inlineBtn("🏠 الرئيسية", "menu_main")],
        ]}
      );

      // Notify admin with proof
const { data: clientBu } = await supabase.from("bot_users").select("first_name, username").eq("id", botUser.id).single();
      const clientName = clientBu?.username ? `@${clientBu.username}` : clientBu?.first_name || "عميل";
      const { data: ord } = await supabase.from("orders").select("final_price, packages(name, games:game_id(name))").eq("id", orderId).single();

      const { data: signedProof, error: signedProofError } = await supabase.storage
        .from("payment-proofs")
        .createSignedUrl(storagePath, 300);
      if (signedProofError || !signedProof?.signedUrl) {
        console.error("Could not create temporary payment proof URL:", signedProofError);
        await sendToAdmins( `⚠️ وصل إثبات الدفع للطلب ${orderId.slice(0, 8)} لكن تعذر إنشاء رابط مؤقت. افتح الطلب من لوحة الإدارة.`);
      } else {
      await sendToAdmins(
        `💳 <b>إثبات دفع جديد!</b>\n\n` +
        `👤 ${clientName}\n` +
        `📦 ${relationOne(ord?.packages)?.name || "طلب"}\n` +
        `🎮 ${relationOne(relationOne(ord?.packages)?.games)?.name || "-"}\n` +
        `💰 ${fmtPrice(+(ord?.final_price || 0))}\n` +
        `📋 <code>${orderId.slice(0, 8)}</code>\n` +
        `📸 <a href="${signedProof.signedUrl}">عرض الإثبات (ينتهي خلال 5 دقائق)</a>\n\n` +
        `⚡ يرجى التحقق وتعيين معزز.`,
        { inline_keyboard: [
          [inlineBtn("⚙️ عرض الطلب", `adm_order_${orderId}`)],
          [inlineBtn("📦 كل الطلبات", "adm_orders")],
        ]}
      );
      }
    } catch (err: any) {
      await send(chatId, `❌ حدث خطأ أثناء رفع الإثبات: ${err.message}`);
    }
    return;
  }
  if (userStates[chatId]) await saveState(chatId);
}

// ─── Self-heal: ensure webhook is registered on cold start ───
let webhookChecked = false;
async function ensureWebhook() {
  if (webhookChecked) return;
  webhookChecked = true;
  try {
    const WEBHOOK_SECRET = Deno.env.get("TELEGRAM_WEBHOOK_SECRET") || "";
    if (!BOT_TOKEN || !WEBHOOK_SECRET) return;
    const expectedUrl = `${SUPABASE_URL}/functions/v1/telegram-bot`;
    const infoRes = await fetch(`${API}/getWebhookInfo`);
    const info = await infoRes.json();
    if (!infoRes.ok || !info?.ok) throw new Error("Telegram getWebhookInfo failed.");
    const currentUrl = info?.result?.url;
    const lastErr: string = info?.result?.last_error_message || "";
    const needsReset = currentUrl !== expectedUrl || /401|unauthorized|wrong response/i.test(lastErr);
    if (needsReset) {
      const setRes = await fetch(`${API}/setWebhook`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: expectedUrl,
          secret_token: WEBHOOK_SECRET,
          allowed_updates: ["message", "callback_query", "edited_message"],
          drop_pending_updates: false,
        }),
      });
      const setResult = await setRes.json();
      if (!setRes.ok || !setResult?.ok) throw new Error("Telegram setWebhook failed.");
      console.info("[ensureWebhook] repaired Telegram webhook.");
    } else {
      console.log(`[ensureWebhook] ok: ${currentUrl}`);
    }
  } catch (e) {
    webhookChecked = false;
    console.error("[ensureWebhook] failed:", e);
  }
}

// Register a small, truthful command menu once per isolate. Existing handlers remain authoritative.
let telegramCommandsChecked = false;
async function ensureTelegramCommands() {
  if (telegramCommandsChecked) return;
  telegramCommandsChecked = true;
  try {
    const defaults = [
      { command: "start", description: "بدء البوت أو فتح حسابك" },
      { command: "menu", description: "فتح القائمة الرئيسية" },
      { command: "help", description: "مركز المساعدة والدعم" },
      { command: "status", description: "تشخيص البوت — للإدارة فقط" },
      { command: "referral", description: "عرض كود الإحالة والإحالات الخاصة بك" },
    ];
    const overrides = await getPublishedCommandOverrides(supabase, "telegram");
    const commands = defaults.flatMap((item) => {
      const override = overrides.get(item.command);
      if (override && !override.enabled) return [];
      return [{ ...item, description: override?.description ?? item.description }];
    });
    const result = await tg("setMyCommands", { commands });
    if (!result?.ok) {
      telegramCommandsChecked = false;
      console.warn("[ensureTelegramCommands] Telegram command menu could not be synchronized.");
    }
  } catch (error) {
    telegramCommandsChecked = false;
    console.warn("[ensureTelegramCommands] command menu sync failed:", error);
  }
}

// ─── Main Handler ──────────────────────────────────────
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method === "GET") {
    // Public uptime probes receive no webhook diagnostics or bot metadata.
    return new Response(JSON.stringify({ ok: true, service: "telegram-bot" }), {
      headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
    });
  }

  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { ...corsHeaders, "Content-Type": "application/json", Allow: "GET, POST, OPTIONS" },
    });
  }

  try {
    const contentLength = Number(req.headers.get("content-length") || "0");
    if (Number.isFinite(contentLength) && contentLength > 64 * 1024) {
      return new Response(JSON.stringify({ error: "Payload too large" }), { status: 413, headers: corsHeaders });
    }
    const rawBody = await req.text();
    if (new TextEncoder().encode(rawBody).byteLength > 64 * 1024) {
      return new Response(JSON.stringify({ error: "Payload too large" }), { status: 413, headers: corsHeaders });
    }
    if (!req.headers.get("content-type")?.toLowerCase().includes("application/json")) {
      return new Response(JSON.stringify({ error: "Content-Type must be application/json" }), { status: 415, headers: corsHeaders });
    }

    let body: Record<string, any>;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return new Response(JSON.stringify({ error: "Invalid JSON" }), { status: 400, headers: corsHeaders });
    }
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return new Response(JSON.stringify({ error: "Invalid request body" }), { status: 400, headers: corsHeaders });
    }

    const WEBHOOK_SECRET = Deno.env.get("TELEGRAM_WEBHOOK_SECRET") || "";
    const tgSecretHeader = req.headers.get("x-telegram-bot-api-secret-token");
    const internalSecretHeader = req.headers.get("x-internal-secret");
    const authHeader = req.headers.get("Authorization");
    const isFromTelegram = WEBHOOK_SECRET.length > 0 && tgSecretHeader === WEBHOOK_SECRET;
    const isInternalCall = WEBHOOK_SECRET.length > 0 && internalSecretHeader === WEBHOOK_SECRET;

    let isAdminUser = false;
    if (body.action) {
      // Action endpoints: internal secret OR authenticated admin/employee/booster.
      // Central Super Admin access is authoritative even when legacy has_role() is stale.
      let allowed = isInternalCall;
      if (!allowed && authHeader?.startsWith("Bearer ")) {
        const token = authHeader.slice("Bearer ".length);
        const authClient = createClient(SUPABASE_URL, Deno.env.get("SUPABASE_ANON_KEY")!);
        const { data: ud, error: authError } = await authClient.auth.getUser(token);
        if (!authError && ud?.user) {
          const [checks, centralAccessResult] = await Promise.all([
            Promise.all([
              supabase.rpc("has_role", { _user_id: ud.user.id, _role: "admin" }),
              supabase.rpc("has_role", { _user_id: ud.user.id, _role: "employee" }),
              supabase.rpc("has_role", { _user_id: ud.user.id, _role: "booster" }),
            ]),
            supabase.from("admin_access")
              .select("access_level, is_active")
              .eq("user_id", ud.user.id)
              .maybeSingle(),
          ]);
          const centralSuperAdmin = !centralAccessResult.error &&
            centralAccessResult.data?.is_active === true &&
            centralAccessResult.data?.access_level === "super_admin";
          isAdminUser = checks[0]?.data === true || centralSuperAdmin;
          allowed = checks.some((check: any) => check?.data === true) || centralSuperAdmin;
        }
      }
      if (!allowed) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      if (["set_webhook", "get_webhook_info"].includes(String(body.action)) && !isInternalCall && !isAdminUser) {
        return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
    } else {
      // Incoming Telegram update — must come from Telegram (secret_token verified).
      if (!isFromTelegram) {
        return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      // Only a webhook request authenticated by Telegram may trigger webhook maintenance.
      void ensureWebhook();
      void ensureTelegramCommands();
    }

    if (body.action === "set_webhook") {
      const webhookUrl = `${SUPABASE_URL}/functions/v1/telegram-bot`;
      const res = await fetch(`${API}/setWebhook`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: webhookUrl,
          secret_token: WEBHOOK_SECRET,
          allowed_updates: ["message", "callback_query", "edited_message"],
          drop_pending_updates: false,
        }),
      });
      const result = await res.json();
      return new Response(JSON.stringify(result), {
        status: res.ok && result?.ok ? 200 : 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (body.action === "get_webhook_info") {
      const res = await fetch(`${API}/getWebhookInfo`);
      const result = await res.json();
      return new Response(JSON.stringify(result), {
        status: res.ok && result?.ok ? 200 : 502,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (body.action === "notify") {
      return handleNotify(body);
    }

    if (body.action === "notify_boosters_new_order") {
      const { game_id, order_id, game_name, package_name, price } = body;
      if (!game_id) {
        return new Response(JSON.stringify({ error: "Missing game_id" }), { status: 400, headers: corsHeaders });
      }
      const { data: boosterGames } = await supabase.from("booster_games").select("bot_user_id").eq("game_id", game_id);
      let notified = 0;
      if (boosterGames?.length) {
        const boosterIds = boosterGames.map((bg: any) => bg.bot_user_id);
        const { data: boosters } = await supabase.from("bot_users")
          .select("telegram_id").in("id", boosterIds)
          .eq("user_type", "booster").eq("is_blocked", false);
        if (boosters) {
          const msg = `🔔 <b>طلب جديد متاح!</b>\n\n🎮 اللعبة: <b>${game_name || "-"}</b>\n📦 الباقة: <b>${package_name || "-"}</b>\n💲 السعر: <b>$${price || 0}</b>\n\n⚡ سارع بقبول الطلب!`;
          for (const b of boosters) {
            try {
              await send(b.telegram_id, msg, {
                inline_keyboard: [[inlineBtn("📋 عرض الطلبات المتاحة", "menu_my_orders")]]
              });
              notified++;
            } catch (_) { /* skip */ }
          }
        }
      }
      return new Response(JSON.stringify({ ok: true, notified }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const message = body.message;
    const callback = body.callback_query;

    // Conversation state is keyed by chat_id in the current schema. Until the
    // schema is migrated to per-user state keys, only private chats are safe.
    const updateChat = message?.chat ?? callback?.message?.chat;
    if (updateChat && updateChat.type !== "private") {
      if (callback?.id) await answerCb(callback.id, "استخدم البوت في محادثة خاصة لحماية بياناتك.");
      return new Response("OK", { headers: corsHeaders });
    }

    console.log("Incoming update:", JSON.stringify({ has_message: !!message, has_callback: !!callback, callback_data: callback?.data }));

    // Handle /start command
    if (message?.text?.startsWith("/start")) {
      const user = await ensureUser(message.from);
      if (!user || user.is_blocked) {
        await send(message.chat.id, "⛔ تم حظر حسابك.");
        return new Response("OK", { headers: corsHeaders });
      }

      const startParam = message.text.split(" ")[1];
      if (startParam?.startsWith("adm_")) {
        const token = startParam.slice("adm_".length);
        const { data: linked, error: linkError } = await supabase.rpc("consume_telegram_admin_link_challenge", {
          p_token: token,
          p_telegram_id: message.from.id,
          p_username: message.from.username || null,
          p_first_name: message.from.first_name || null,
          p_last_name: message.from.last_name || null,
        });

        if (linkError || linked !== true) {
          const reason = linkError?.message || "";
          const messageText = reason.includes("telegram_account_linked_to_other_site_user")
            ? "⚠️ هذا الحساب مرتبط بملف موقع آخر. استخدم حساب Telegram غير مرتبط أو راجع الدعم."
            : reason.includes("telegram_account_already_linked")
            ? "⚠️ حساب Telegram هذا مرتبط بالفعل بحساب إدارة آخر."
            : "⚠️ رابط حساب الإدارة غير صالح أو منتهي أو مستخدم من قبل. أنشئ رابطًا جديدًا من لوحة الإدارة.";
          await send(message.chat.id, messageText, {
            inline_keyboard: [[{ text: "🔐 فتح إعدادات ربط الإدارة", url: `${PUBLIC_APP_URL}/dashboard/telegram-admin` }]],
          });
          return new Response("OK", { headers: corsHeaders });
        }

        await clearPersistedState(message.chat.id);
        const linkedUserType = user.user_type === "pending" ? "client" : (user.user_type || "client");
        if (user.user_type === "pending") {
          await supabase.from("bot_users").update({ user_type: linkedUserType }).eq("id", user.id);
        }
        await send(message.chat.id, "✅ تم ربط حساب Telegram الإداري بنجاح. أصبحت صلاحيات الإدارة مستقلة عن حساب الموظف، مع الاحتفاظ بسجل الموظف وبياناته.");
        await sendMainMenu(message.chat.id, message.from.first_name || "مدير النظام", linkedUserType, user.id);
        return new Response("OK", { headers: corsHeaders });
      }

      if (startParam?.startsWith("link_")) {
        const token = startParam.slice("link_".length);
        const { data: linkedUserId, error: linkError } = await supabase.rpc("consume_telegram_link_challenge", {
          p_token: token,
          p_telegram_id: message.from.id,
        });

        if (linkError || !linkedUserId) {
          const messageText = linkError?.message?.includes("telegram_profile_requires_reconciliation")
            ? "⚠️ حساب Telegram يحتوي على بيانات سابقة مرتبطة به. لم يتم حذف أو نقل أي سجل؛ يلزم مراجعة الدعم قبل إتمام الربط."
            : "⚠️ رابط الربط غير صالح أو منتهي أو مستخدم من قبل. أنشئ رابطًا جديدًا من حسابك على الموقع.";
          await send(message.chat.id, messageText,
            { inline_keyboard: [[{ text: "🔐 إنشاء رابط جديد", url: `${PUBLIC_APP_URL}/account/link-telegram` }], [inlineBtn("💬 الدعم", "menu_chat")]] }
          );
          return new Response("OK", { headers: corsHeaders });
        }

        await clearPersistedState(message.chat.id);
        const { data: linkedBotUser } = await supabase.from("bot_users")
          .select("id, user_type, is_blocked")
          .eq("telegram_id", message.from.id)
          .maybeSingle();

        if (!linkedBotUser || linkedBotUser.is_blocked) {
          await send(message.chat.id, "❌ تعذر إكمال الربط. تواصل مع الدعم.");
          return new Response("OK", { headers: corsHeaders });
        }

        const linkedUserType = linkedBotUser.user_type === "pending" ? "client" : (linkedBotUser.user_type || "client");
        if (linkedBotUser.user_type === "pending") {
          const { error: userTypeError } = await supabase.from("bot_users")
            .update({ user_type: linkedUserType })
            .eq("id", linkedBotUser.id);
          if (userTypeError) {
            console.error("Telegram link succeeded but default bot profile type could not be initialized.");
          }
        }

        await sendMainMenu(message.chat.id, message.from.first_name || "صديقي", linkedUserType, linkedBotUser.id);
        return new Response("OK", { headers: corsHeaders });
      }

      if (startParam?.startsWith("ref_")) {
        const refCode = startParam.replace("ref_", "");
        const { data: referrerCode } = await supabase.from("referral_codes").select("bot_user_id").eq("code", refCode).eq("is_active", true).single();
        if (referrerCode && referrerCode.bot_user_id !== user.id) {
          await supabase.from("referrals").upsert({
            referrer_bot_user_id: referrerCode.bot_user_id,
            referred_bot_user_id: user.id,
          }, { onConflict: "referred_bot_user_id" });
        }
      }

      if (user.user_type === "pending") {
        await showRegistration(message.chat.id, message.from.first_name || "صديقي");
      } else {
        await sendMainMenu(message.chat.id, message.from.first_name || "صديقي", user.user_type, user.id);
      }
      return new Response("OK", { headers: corsHeaders });
    }

    if (message?.text === "/menu") {
      const user = await ensureUser(message.from);
      if (user && !user.is_blocked) {
        await sendMainMenu(message.chat.id, message.from.first_name || "صديقي", user.user_type, user.id);
      }
      return new Response("OK", { headers: corsHeaders });
    }

    if (/^\/referral(?:@\w+)?(?:\s|$)/i.test(String(message?.text ?? ""))) {
      const user = await ensureUser(message.from);
      if (!user || user.is_blocked) {
        await send(message.chat.id, "⛔ لا يمكن عرض الإحالات لهذا الحساب.");
        return new Response("OK", { headers: corsHeaders });
      }
      if (user.user_type === "pending") {
        await showRegistration(message.chat.id, message.from.first_name || "صديقي");
        return new Response("OK", { headers: corsHeaders });
      }
      const placeholder = await send(message.chat.id, "⏳ جارٍ تحميل كود الإحالة والإحالات الخاصة بك...");
      const referralMessageId = Number(placeholder?.result?.message_id);
      if (!placeholder?.ok || !Number.isSafeInteger(referralMessageId)) {
        await send(message.chat.id, "⚠️ تعذر فتح الإحالات الآن. حاول مرة أخرى من القائمة الرئيسية.");
        return new Response("OK", { headers: corsHeaders });
      }
      await showMyReferrals(message.chat.id, referralMessageId, user.id);
      return new Response("OK", { headers: corsHeaders });
    }

    if (/^\/help(?:@\w+)?(?:\s|$)/i.test(String(message?.text ?? ""))) {
      const user = await ensureUser(message.from);
      if (!user || user.is_blocked) {
        await send(message.chat.id, "⛔ لا يمكن فتح المساعدة لهذا الحساب.");
        return new Response("OK", { headers: corsHeaders });
      }
      await send(message.chat.id, helpMessageText(), helpKeyboard());
      return new Response("OK", { headers: corsHeaders });
    }

    // /status — admin diagnostics: webhook state + recent updates + last errors
    if (message?.text === "/status") {
      const user = await ensureUser(message.from);
      if (!user) return new Response("OK", { headers: corsHeaders });

      const admin = await isAdmin(user.id);
      if (!admin) {
        await send(message.chat.id, "🚫 هذا الأمر متاح للإدمن فقط.");
        return new Response("OK", { headers: corsHeaders });
      }

      try {
        // 1) Webhook info from Telegram
        const wh = await tg("getWebhookInfo", {});
        const info = wh?.result || {};
        const secretSet = !!info.has_custom_certificate || !!info.url;

        // 2) Recent bot activity — messages processed in last 24h (state updates as proxy)
        const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
        const { count: activeUsers24h } = await supabase
          .from("bot_user_states")
          .select("chat_id", { count: "exact", head: true })
          .gte("updated_at", since);

        const { count: totalUsers } = await supabase
          .from("bot_users")
          .select("id", { count: "exact", head: true });

        // 3) Recent orders (last 5)
        const { data: recentOrders } = await supabase
          .from("orders")
          .select("id, status, created_at")
          .order("created_at", { ascending: false })
          .limit(5);

        const escapeHtml = (s: string) =>
          s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

        let text = `🩺 <b>حالة البوت</b>\n\n`;
        text += `<b>📡 Webhook</b>\n`;
        text += `• URL: ${info.url ? "✅ مسجّل" : "❌ غير مسجّل"}\n`;
        if (info.url) text += `  <code>${escapeHtml(String(info.url).slice(0, 80))}</code>\n`;
        text += `• السر: ${secretSet ? "✅" : "⚠️"}\n`;
        text += `• التحديثات المعلّقة: <b>${info.pending_update_count ?? 0}</b>\n`;
        text += `• آخر خطأ: ${
          info.last_error_message
            ? `❌ <code>${escapeHtml(String(info.last_error_message).slice(0, 120))}</code>`
            : "✅ لا يوجد"
        }\n`;
        if (info.last_error_date) {
          text += `  <i>${new Date(info.last_error_date * 1000).toLocaleString("ar")}</i>\n`;
        }
        if (info.last_synchronization_error_date) {
          text += `• آخر خطأ مزامنة: <i>${new Date(info.last_synchronization_error_date * 1000).toLocaleString("ar")}</i>\n`;
        }
        text += `• max_connections: ${info.max_connections ?? "-"}\n`;
        text += `• allowed_updates: ${(info.allowed_updates || []).join(", ") || "الكل"}\n\n`;

        text += `<b>📊 النشاط</b>\n`;
        text += `• مستخدمين نشطين (24س): <b>${activeUsers24h ?? 0}</b>\n`;
        text += `• إجمالي مستخدمين البوت: <b>${totalUsers ?? 0}</b>\n\n`;

        text += `<b>🧾 آخر الطلبات</b>\n`;
        if (recentOrders && recentOrders.length) {
          for (const o of recentOrders) {
            const t = new Date(o.created_at).toLocaleString("ar", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" });
            text += `• <code>${String(o.id).slice(0, 8)}</code> — ${o.status} — ${t}\n`;
          }
        } else {
          text += `لا توجد طلبات حديثة.\n`;
        }

        await send(message.chat.id, text, {
          inline_keyboard: [
            [inlineBtn("🔄 تحديث", "status_refresh"), inlineBtn("🔧 إعادة تسجيل Webhook", "status_reset_webhook")],
            [inlineBtn("🏠 الرئيسية", "menu_main")],
          ],
        });
      } catch (err: any) {
        console.error("/status error:", err);
        await send(message.chat.id, `❌ فشل جلب الحالة:\n<code>${String(err?.message || err).slice(0, 200)}</code>`);
      }
      return new Response("OK", { headers: corsHeaders });
    }



    if (message?.text && !message.text.startsWith("/")) {
      const user = await ensureUser(message.from);
      if (user) await handleTextMessage(message.chat.id, message.from, message.text, user);
      return new Response("OK", { headers: corsHeaders });
    }

    if (message?.photo) {
      const user = await ensureUser(message.from);
      if (user) await handlePhotoMessage(message.chat.id, message.photo, user);
      return new Response("OK", { headers: corsHeaders });
    }

    // Handle callback queries
    if (callback) {
      // This bot uses private-chat keyboards, not Telegram inline-mode callbacks.
      // Reject callbacks without a chat message safely instead of throwing a 500.
      if (!callback.id || !callback.message?.chat?.id) {
        if (callback.id) await answerCb(callback.id, "افتح البوت من المحادثة الخاصة لاستخدام هذه الأزرار.");
        return new Response("OK", { headers: corsHeaders });
      }
      const chatId = callback.message.chat.id;
      const msgId = callback.message.message_id;
      const data = callback.data;
      const cbUser = await ensureUser(callback.from);

      if (!cbUser || cbUser.is_blocked) {
        await answerCb(callback.id, "⛔ حسابك محظور");
        return new Response("OK", { headers: corsHeaders });
      }

      const adminCallback = /^(admin_|adm_|status_)/.test(String(data || ""));
      const requiredPermission = adminCallback ? requiredAdminPermission(String(data || "")) : null;
      if (adminCallback && (!requiredPermission || !await hasAdminPermission(cbUser.id, requiredPermission))) {
        await answerCb(callback.id, "🚫 لا تملك الصلاحية المطلوبة لهذا الإجراء.");
        return new Response("OK", { headers: corsHeaders });
      }

      await loadState(chatId);
      const activeState = userStates[chatId];
      if (activeState?.botUserId && activeState.botUserId !== cbUser.id) {
        await clearPersistedState(chatId);
        await answerCb(callback.id, "انتهت الجلسة. ابدأ من جديد عبر /menu.");
        return new Response("OK", { headers: corsHeaders });
      }
      if (activeState?.step === "admin_send_msg" || activeState?.step === "admin_broadcast") {
        const requiredStatePermission = activeState.step === "admin_send_msg" ? "users" : "broadcast";
        if (!await hasAdminPermission(cbUser.id, requiredStatePermission) ||
            activeState.actorBotUserId !== cbUser.id) {
          await clearPersistedState(chatId);
          await answerCb(callback.id, "🚫 انتهت صلاحية العملية أو لا تملك صلاحيتها.");
          return new Response("OK", { headers: corsHeaders });
        }
      }
      // Acknowledge each valid callback exactly once, after authorization and session checks.
      await answerCb(callback.id);

      // ── /status actions (admin) ──
      if (data === "status_refresh" || data === "status_reset_webhook") {
        const admin = await isAdmin(cbUser.id);
        if (!admin) {
          await send(chatId, "🚫 لم تعد تملك صلاحية الإدارة لتنفيذ هذا الإجراء.");
          return new Response("OK", { headers: corsHeaders });
        }

        if (data === "status_reset_webhook") {
          try {
            const webhookUrl = `${SUPABASE_URL}/functions/v1/telegram-bot`;
            const secret = Deno.env.get("TELEGRAM_WEBHOOK_SECRET") || "";
            const res = await fetch(`${API}/setWebhook`, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ url: webhookUrl, secret_token: secret, drop_pending_updates: false }),
            });
            const j = await res.json();
            await send(chatId, j.ok ? "✅ تم إعادة تسجيل الـ Webhook." : `❌ فشل: <code>${JSON.stringify(j).slice(0, 200)}</code>`);
          } catch (e: any) {
            await send(chatId, `❌ خطأ: ${e.message}`);
          }
        }

        // Re-run /status inline
        try {
          const wh = await tg("getWebhookInfo", {});
          const info = wh?.result || {};
          const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
          const { count: activeUsers24h } = await supabase.from("bot_user_states").select("chat_id", { count: "exact", head: true }).gte("updated_at", since);
          const { count: totalUsers } = await supabase.from("bot_users").select("id", { count: "exact", head: true });
          const { data: recentOrders } = await supabase.from("orders").select("id, status, created_at").order("created_at", { ascending: false }).limit(5);
          const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

          let text = `🩺 <b>حالة البوت</b> <i>(محدَّث)</i>\n\n`;
          text += `<b>📡 Webhook</b>\n`;
          text += `• URL: ${info.url ? "✅" : "❌"}\n`;
          text += `• التحديثات المعلّقة: <b>${info.pending_update_count ?? 0}</b>\n`;
          text += `• آخر خطأ: ${info.last_error_message ? `❌ <code>${esc(String(info.last_error_message).slice(0, 120))}</code>` : "✅ لا يوجد"}\n`;
          if (info.last_error_date) text += `  <i>${new Date(info.last_error_date * 1000).toLocaleString("ar")}</i>\n`;
          text += `\n<b>📊 النشاط</b>\n• نشطون (24س): <b>${activeUsers24h ?? 0}</b>\n• إجمالي: <b>${totalUsers ?? 0}</b>\n\n`;
          text += `<b>🧾 آخر الطلبات</b>\n`;
          if (recentOrders?.length) {
            for (const o of recentOrders) {
              const t = new Date(o.created_at).toLocaleString("ar", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" });
              text += `• <code>${String(o.id).slice(0, 8)}</code> — ${o.status} — ${t}\n`;
            }
          } else text += `لا شيء\n`;

          await editMsg(chatId, msgId, text, {
            inline_keyboard: [
              [inlineBtn("🔄 تحديث", "status_refresh"), inlineBtn("🔧 إعادة تسجيل Webhook", "status_reset_webhook")],
              [inlineBtn("🏠 الرئيسية", "menu_main")],
            ],
          });
        } catch (e: any) {
          await send(chatId, `❌ ${e.message}`);
        }
        return new Response("OK", { headers: corsHeaders });
      }

      // ── Registration ──
      if (data.startsWith("reg_type_")) {
        const type = data.replace("reg_type_", "");
        await setUserType(chatId, msgId, cbUser.id, type);
      }
      else if (data === "skip_link") {
        await clearPersistedState(chatId);
        await editMsg(chatId, msgId, `✅ تم تخطي ربط الحساب.`, getMenuKeyboard(cbUser.user_type || "client"));
      }

      else if (data === "start_kyc" || data === "kyc_begin") {
        userStates[chatId] = { step: "kyc_name", botUserId: cbUser.id };
        await saveState(chatId);
        await editMsg(chatId, msgId,
          `📝 <b>الخطوة 1/4 — الاسم الكامل</b>\n\n` +
          `أرسل اسمك الكامل كما هو مكتوب في الهوية:`
        );
      }
      // ── KYC Step Confirmations ──
      else if (data === "kyc_confirm_name") {
        const state = userStates[chatId];
        if (state) {
          userStates[chatId] = { ...state, step: "kyc_email" };
          await saveState(chatId);
          await editMsg(chatId, msgId,
            `✅ تم تأكيد الاسم: <b>${state.name}</b>\n\n` +
            `📧 <b>الخطوة 2/4 — البريد الإلكتروني</b>\n\nأرسل بريدك الإلكتروني:`
          );
        }
      }
      else if (data === "kyc_redo_name") {
        const state = userStates[chatId];
        if (state) {
          userStates[chatId] = { ...state, step: "kyc_name" };
          await saveState(chatId);
          await editMsg(chatId, msgId, `✏️ أعد إرسال اسمك الكامل:`);
        }
      }
      else if (data === "kyc_confirm_email") {
        const state = userStates[chatId];
        if (state) {
          userStates[chatId] = { ...state, step: "kyc_id_photo" };
          await saveState(chatId);
          await editMsg(chatId, msgId,
            `✅ تم تأكيد الإيميل: <b>${state.email}</b>\n\n` +
            `📸 <b>الخطوة 3/4 — صورة الهوية</b>\n\n` +
            `أرسل صورة واضحة لهويتك / جواز سفرك / رخصة القيادة:`
          );
        }
      }
      else if (data === "kyc_redo_email") {
        const state = userStates[chatId];
        if (state) {
          userStates[chatId] = { ...state, step: "kyc_email" };
          await saveState(chatId);
          await editMsg(chatId, msgId, `✏️ أعد إرسال بريدك الإلكتروني:`);
        }
      }
      else if (data === "kyc_confirm_id_photo") {
        const state = userStates[chatId];
        if (state) {
          userStates[chatId] = { ...state, step: "kyc_selfie" };
          await saveState(chatId);
          await send(chatId,
            `✅ تم تأكيد صورة الهوية.\n\n` +
            `🤳 <b>الخطوة 4/4 — السيلفي</b>\n\n` +
            `أرسل سيلفي وأنت تمسك بالوثيقة بجانب وجهك:`
          );
        }
      }
      else if (data === "kyc_redo_id_photo") {
        const state = userStates[chatId];
        if (state) {
          userStates[chatId] = { ...state, step: "kyc_id_photo" };
          await saveState(chatId);
          await send(chatId, `🔄 أعد إرسال صورة الهوية (تأكد أنها واضحة ومقروءة):`);
        }
      }
      else if (data === "kyc_confirm_selfie") {
        const state = userStates[chatId];
        if (state) {
          userStates[chatId] = { ...state, step: "kyc_games" };
          await saveState(chatId);
          const { data: allGames } = await supabase.from("games").select("id, name").eq("is_active", true).order("name");
          const { data: myGames } = await supabase.from("booster_games").select("game_id").eq("bot_user_id", state.botUserId);
          const myGameIds = new Set((myGames || []).map(g => g.game_id));
          
          let text = `🎮 <b>الخطوة 5 — اختيار ألعابك</b>\n\n`;
          text += `اختر الألعاب التي تستطيع التعزيز فيها:\n`;
          text += `(اضغط على اللعبة لإضافتها أو إزالتها)\n\n`;
          if (myGames?.length) text += `الألعاب المختارة: ${myGames.length}\n`;
          
          const btns = (allGames || []).map(g => {
            const isSelected = myGameIds.has(g.id);
            return [inlineBtn(`${isSelected ? "✅" : "➕"} ${g.name}`, `kyc_toggle_game_${g.id}`)];
          });
          btns.push([inlineBtn("✅ انتهيت من اختيار الألعاب", "kyc_games_done")]);
          btns.push([inlineBtn("🔄 إعادة السيلفي", "kyc_redo_selfie")]);
          
          await send(chatId, text, { inline_keyboard: btns });
        }
      }
      else if (data === "kyc_redo_selfie") {
        const state = userStates[chatId];
        if (state) {
          userStates[chatId] = { ...state, step: "kyc_selfie" };
          await saveState(chatId);
          await send(chatId, `🔄 أعد إرسال السيلفي (تأكد أن وجهك والوثيقة واضحين):`);
        }
      }
      else if (data.startsWith("kyc_toggle_game_")) {
        const gameId = data.replace("kyc_toggle_game_", "");
        const state = userStates[chatId];
        if (state) {
          const { data: existing } = await supabase.from("booster_games").select("id").eq("bot_user_id", state.botUserId).eq("game_id", gameId).single();
          if (existing) {
            await supabase.from("booster_games").delete().eq("id", existing.id);
          } else {
            await supabase.from("booster_games").insert({ bot_user_id: state.botUserId, game_id: gameId });
          }
          const { data: allGames } = await supabase.from("games").select("id, name").eq("is_active", true).order("name");
          const { data: myGames } = await supabase.from("booster_games").select("game_id").eq("bot_user_id", state.botUserId);
          const myGameIds = new Set((myGames || []).map(g => g.game_id));
          
          let text = `🎮 <b>الخطوة 5 — اختيار ألعابك</b>\n\n`;
          text += `اختر الألعاب التي تستطيع التعزيز فيها:\n`;
          text += `✅ الألعاب المختارة: <b>${myGames?.length || 0}</b>\n`;
          
          const btns = (allGames || []).map(g => {
            const isSelected = myGameIds.has(g.id);
            return [inlineBtn(`${isSelected ? "✅" : "➕"} ${g.name}`, `kyc_toggle_game_${g.id}`)];
          });
          btns.push([inlineBtn("✅ انتهيت من اختيار الألعاب", "kyc_games_done")]);
          
          await editMsg(chatId, msgId, text, { inline_keyboard: btns });
        }
      }
      else if (data === "kyc_games_done") {
        const state = userStates[chatId];
        if (state) {
          const { data: myGames } = await supabase.from("booster_games").select("game_id, games:game_id(name)").eq("bot_user_id", state.botUserId);
          if (!myGames?.length) {
            await send(chatId, "⚠️ يجب اختيار لعبة واحدة على الأقل!");
            return new Response("OK", { headers: corsHeaders });
          }
          
          userStates[chatId] = { ...state, step: "kyc_review" };
          await saveState(chatId);
          const { data: kyc } = await supabase.from("kyc_verifications").select("*").eq("bot_user_id", state.botUserId).single();
          const gameNames = myGames.map((g: any) => g.games?.name || "لعبة").join("، ");
          
          await send(chatId,
            `🔍 <b>مراجعة بيانات التحقق</b>\n\n` +
            `👤 الاسم: <b>${kyc?.full_name || "-"}</b>\n` +
            `📧 الإيميل: <b>${kyc?.email || "-"}</b>\n` +
            `📸 صورة الهوية: ✅ تم الرفع\n` +
            `🤳 السيلفي: ✅ تم الرفع\n` +
            `🎮 الألعاب: <b>${gameNames}</b>\n\n` +
            `━━━━━━━━━━━━━━━━━━\n` +
            `تأكد من صحة جميع البيانات قبل الإرسال.`,
            { inline_keyboard: [
              [inlineBtn("✅ انتهيت — إرسال الطلب", "kyc_submit_final")],
              [inlineBtn("🔄 إعادة من البداية", "kyc_begin")],
              [inlineBtn("❌ إلغاء", "menu_main")],
            ]}
          );
        }
      }
      else if (data === "kyc_submit_final") {
        await clearPersistedState(chatId);
const { data: kyc } = await supabase.from("kyc_verifications").select("*, bot_user:bot_user_id(first_name, username, telegram_id)").eq("bot_user_id", cbUser.id).single();
        const userName = kyc?.bot_user?.username ? `@${kyc.bot_user.username}` : kyc?.bot_user?.first_name || "معزز جديد";
        
        await sendToAdmins(
          `🔔 <b>طلب تحقق جديد (KYC)</b>\n\n` +
          `👤 المعزز: <b>${userName}</b>\n` +
          `🆔 Telegram: <code>${kyc?.bot_user?.telegram_id}</code>\n` +
          `📝 الاسم: ${kyc?.full_name || "-"}\n` +
          `📧 الإيميل: ${kyc?.email || "-"}\n` +
          `📸 صورة الهوية: ${kyc?.id_photo_url ? "✅" : "❌"}\n` +
          `🤳 السيلفي: ${kyc?.selfie_photo_url ? "✅" : "❌"}\n\n` +
          `⚡ يرجى مراجعة الطلب من لوحة التحكم.`,
          { inline_keyboard: [[inlineBtn("🛡️ لوحة التحكم", "admin_panel")]] },
          "users",
        );

        await send(chatId,
          `✅ <b>تم إرسال طلب التحقق بنجاح!</b>\n\n` +
          `⏳ سيتم مراجعة طلبك من قبل الإدارة.\n` +
          `ستصلك رسالة فور اتخاذ القرار.`,
          getMenuKeyboard("booster")
        );
      }

      // ── Navigation ──
      else if (data === "menu_main") {
        await clearPersistedState(chatId);
        const userType = cbUser.user_type || "client";
        
        if (userType === "booster") {
          const kycStatus = await getBoosterKycStatus(cbUser.id);
          if (kycStatus !== "approved") {
            const statusMsg = !kycStatus
              ? `\n\n⚠️ <b>يجب إتمام التحقق (KYC) لتفعيل حسابك كمعزز.</b>`
              : kycStatus === "pending"
              ? `\n\n⏳ <b>طلب التحقق قيد المراجعة...</b>`
              : `\n\n❌ <b>تم رفض طلب التحقق.</b> يمكنك إعادة التقديم.`;
            
            await editMsg(chatId, msgId,
              `🎮 <b>مرحباً ${callback.from.first_name || "صديقي"} في XproBOOST!</b>` + statusMsg,
              boosterPendingMenuKeyboard()
            );
            return new Response("OK", { headers: corsHeaders });
          }
        }
        
        const adminFlag = await isAdmin(cbUser.id);
        await editMsg(chatId, msgId,
          `🎮 <b>مرحباً ${callback.from.first_name || "صديقي"} في XproBOOST!</b>\n\nاختر من القائمة:`,
          getMenuKeyboard(userType, adminFlag)
        );
      }
      else if (data === "menu_services") { await showGames(chatId, msgId, "svc_game"); }
      else if (data.startsWith("svc_games_page_")) {
        const match = data.match(/^svc_games_page_(svc_game|game_order)_(\d+)$/);
        if (match) await showGames(chatId, msgId, match[1], Number(match[2]));
      }
      else if (data.startsWith("svc_page_")) {
        const value = data.slice("svc_page_".length);
        const separator = value.lastIndexOf("_");
        const gameId = value.slice(0, separator);
        const page = Number(value.slice(separator + 1));
        if (separator > 0 && Number.isInteger(page) && page >= 0 && page <= 100) await showServices(chatId, msgId, gameId, page);
      }
      else if (data.startsWith("svc_game_")) { await showServices(chatId, msgId, data.replace("svc_game_", "")); }
      else if (data === "menu_new_order") { await showGames(chatId, msgId, "game_order"); }
      else if (data.startsWith("game_order_")) { console.log(`[CB] game_order_ detected, data=${data}`); await showOrderServices(chatId, msgId, data.replace("game_order_", "")); }
      // ── Smart order flow (short callbacks to stay under 64-byte Telegram limit) ──
      // os_{serviceId} = select service & show quantity
      else if (data.startsWith("os_page_")) {
        const value = data.slice("os_page_".length);
        const separator = value.lastIndexOf("_");
        const gameId = value.slice(0, separator);
        const page = Number(value.slice(separator + 1));
        if (separator > 0 && Number.isInteger(page) && page >= 0 && page <= 100) {
          await showOrderServices(chatId, msgId, gameId, page);
        }
      }
      else if (data.startsWith("os_")) {
        const serviceId = data.replace("os_", "");
        const state = userStates[chatId];
        const gameId = state?.orderGameId || state?.gameId;
        if (gameId) await showOrderQuantity(chatId, msgId, gameId, serviceId);
      }
      else if (data.startsWith("oqty_")) {
        const val = data.replace("oqty_", "");
        if (val === "custom") {
          const state = userStates[chatId];
          if (state) {
            userStates[chatId] = { ...state, step: "order_custom_qty" };
            await saveState(chatId);
            await editMsg(chatId, msgId, `✏️ <b>أرسل الكمية المطلوبة:</b>\n\n📏 النطاق: ${fmtNum(getQuantityConfig(state.service).min)} — ${fmtNum(getQuantityConfig(state.service).max)} ${state.service?.unit_label || ""}`);
          }
        } else {
          const qty = parseInt(val);
          const state = userStates[chatId];
          if (state && !isNaN(qty)) {
            userStates[chatId] = { ...state, quantity: qty };
            await saveState(chatId);
            await showOrderQuantity(chatId, msgId, state.gameId, state.serviceId);
          }
        }
      }
      // om_{serviceId} = show modifiers
      else if (data.startsWith("om_")) {
        const serviceId = data.replace("om_", "");
        const state = userStates[chatId];
        const gameId = state?.orderGameId || state?.gameId;
        if (gameId) await showOrderModifiers(chatId, msgId, gameId, serviceId);
      }
      else if (data.startsWith("otoggle_")) {
        const modId = data.replace("otoggle_", "");
        const state = userStates[chatId];
        if (state) {
          const mods = state.selectedModifiers || [];
          userStates[chatId] = {
            ...state,
            selectedModifiers: mods.includes(modId) ? mods.filter((m: string) => m !== modId) : [...mods, modId]
          };
          await saveState(chatId);
          await showOrderModifiers(chatId, msgId, state.gameId, state.serviceId);
        }
      }
      // ou_{serviceId} = show order summary
      else if (data.startsWith("ou_")) {
        const serviceId = data.replace("ou_", "");
        const state = userStates[chatId];
        const gameId = state?.orderGameId || state?.gameId;
        if (gameId) await showOrderSummary(chatId, msgId, gameId, serviceId);
      }
      // on_{serviceId} = add note
      else if (data.startsWith("on_")) {
        const serviceId = data.replace("on_", "");
        const state = userStates[chatId];
        if (state) {
          userStates[chatId] = { ...state, step: "order_add_note" };
          await saveState(chatId);
          await editMsg(chatId, msgId, `📝 <b>إضافة ملاحظة</b>\n\nاكتب ملاحظتك (مثلاً: الرانك الحالي، معلومات الحساب):`,
            { inline_keyboard: [[inlineBtn("⏭ تخطي", `ou_${serviceId}`)]] });
        }
      }
      // ocp_{serviceId} = enter coupon
      else if (data.startsWith("ocp_")) {
        const serviceId = data.replace("ocp_", "");
        const state = userStates[chatId];
        if (state) {
          userStates[chatId] = { ...state, step: "order_enter_coupon" };
          await saveState(chatId);
          await editMsg(chatId, msgId, `🎟 <b>إدخال كوبون خصم</b>\n\nأرسل كود الكوبون:`,
            { inline_keyboard: [[inlineBtn("⏭ تخطي", `ou_${serviceId}`)]] });
        }
      }
      // orc_{serviceId} = remove coupon
      else if (data.startsWith("orc_")) {
        const serviceId = data.replace("orc_", "");
        const state = userStates[chatId];
        if (state) {
          const gameId = state.orderGameId || state.gameId;
          userStates[chatId] = { ...state, couponCode: null };
          await saveState(chatId);
          if (gameId) await showOrderSummary(chatId, msgId, gameId, serviceId);
        }
      }
      // oc_{serviceId} = show payment method selection
      else if (data.startsWith("oc_")) {
        const serviceId = data.replace("oc_", "");
        const state = userStates[chatId];
        const gameId = state?.orderGameId || state?.gameId;
        if (gameId) await showPaymentMethodSelection(chatId, msgId, gameId, serviceId);
      }
      // opm_{methodId} = confirm order with selected payment method (or "wallet")
      else if (data.startsWith("opm_")) {
        const methodId = data.replace("opm_", "");
        const state = userStates[chatId];
        const gameId = state?.orderGameId || state?.gameId;
        const serviceId = state?.serviceId;
        // methodId can be "wallet" or a UUID
        if (gameId && serviceId) await placeSmartOrder(chatId, msgId, gameId, serviceId, cbUser.id, methodId);
      }
      // ── Payment proof upload ──
      else if (data.startsWith("pp_upload_")) {
        const orderId = data.replace("pp_upload_", "");
        const { data: ownedOrder } = await supabase.from("orders")
          .select("id, status")
          .eq("id", orderId)
          .eq("bot_user_id", cbUser.id)
          .maybeSingle();

        if (!ownedOrder || ownedOrder.status !== "pending_payment") {
          await editMsg(chatId, msgId, "❌ لا يمكن رفع إثبات لهذا الطلب. تحقق من طلباتك وحالة الدفع.", backBtn("menu_my_orders"));
          return new Response("OK", { headers: corsHeaders });
        }

        userStates[chatId] = {
          ...userStates[chatId],
          step: "payment_proof_upload",
          paymentProofOrderId: orderId,
          botUserId: cbUser.id,
        };
        await saveState(chatId);
        await editMsg(chatId, msgId,
          `📸 <b>إرسال إثبات الدفع</b>\n\n` +
          `📋 رقم الطلب: <code>${orderId.slice(0, 8)}</code>\n\n` +
          `📌 أرسل صورة إيصال التحويل أو لقطة شاشة للتحويل الآن:`,
          { inline_keyboard: [[inlineBtn("❌ إلغاء", "menu_my_orders")]] }
        );
      }
      // ── Payment confirmation ──
      else if (data.startsWith("payment_confirm_")) {
        const orderId = data.replace("payment_confirm_", "");
        await confirmPayment(chatId, msgId, orderId, cbUser.id);
      }
      // ── Client chat ──
      else if (data === "menu_chat") { await showClientChat(chatId, msgId, cbUser.id); }
      else if (data.startsWith("chat_admin_")) {
        const requestedUserId = data.slice("chat_admin_".length);
        if (requestedUserId !== cbUser.id) {
          await editMsg(chatId, msgId, "⚠️ هذا الزر لا يخص حسابك. افتح الدعم من قائمتك الرئيسية.");
        } else {
          await chatWithAdmin(chatId, msgId, cbUser.id);
        }
      }

      else if (data.startsWith("my_orders_page_")) {
        const page = Number(data.slice("my_orders_page_".length));
        if (Number.isInteger(page) && page >= 0 && page <= 100) {
          await showMyOrders(chatId, msgId, cbUser.id, cbUser.user_type || "client", page);
        }
      }
      else if (data === "menu_my_orders") { await showMyOrders(chatId, msgId, cbUser.id, cbUser.user_type || "client"); }

      // ── Order details ──
      else if (data.startsWith("order_detail_")) { await showOrderDetail(chatId, msgId, data.replace("order_detail_", ""), cbUser.id, cbUser.user_type || "client"); }

      // ── Booster order actions ──
      else if (data.startsWith("order_accept_confirm_")) { await confirmAcceptOrder(chatId, msgId, data.replace("order_accept_confirm_", ""), cbUser.id); }
      else if (data.startsWith("order_accept_")) { await acceptOrder(chatId, msgId, data.replace("order_accept_", ""), cbUser.id); }
      else if (data.startsWith("order_deliver_confirm_")) { await confirmDeliverOrder(chatId, msgId, data.replace("order_deliver_confirm_", ""), cbUser.id); }
      else if (data.startsWith("order_deliver_")) { await deliverOrder(chatId, msgId, data.replace("order_deliver_", ""), cbUser.id); }
      else if (data.startsWith("order_complete_")) { await completeOrder(chatId, msgId, data.replace("order_complete_", ""), cbUser.id); }
      else if (data.startsWith("order_cancel_confirm_")) { await confirmCancelOrder(chatId, msgId, data.replace("order_cancel_confirm_", ""), cbUser.id); }
      else if (data.startsWith("order_cancel_")) { await cancelOrder(chatId, msgId, data.replace("order_cancel_", "")); }
      else if (data.startsWith("order_note_")) {
        userStates[chatId] = { step: "order_note", orderId: data.replace("order_note_", "") };
        await saveState(chatId);
        await editMsg(chatId, msgId, `📝 <b>إضافة ملاحظة</b>\n\nاكتب ملاحظتك:`);
      }

      // ── Rating ──
      else if (data.startsWith("rate_skip_")) {
        const parts = data.split("_");
        const ratingValue = parseInt(parts[parts.length - 1]);
        const rOrderId = parts.slice(2, -1).join("_");
        await clearPersistedState(chatId);
        await submitRating(chatId, msgId, rOrderId, ratingValue, cbUser.id, null);
      }
      else if (data.startsWith("rate_")) {
        const parts = data.split("_");
        const ratingValue = parseInt(parts[parts.length - 1]);
        const rOrderId = parts.slice(1, -1).join("_");
        
        userStates[chatId] = { step: "rating_comment", orderId: rOrderId, ratingValue, clientBotUserId: cbUser.id };
        await saveState(chatId);
        
        const stars = "⭐".repeat(ratingValue);
        await editMsg(chatId, msgId,
          `${stars} (${ratingValue}/5)\n\n📝 <b>هل تريد إضافة تعليق؟</b>\n\nاكتب تعليقك أو اضغط "تخطي":`,
          { inline_keyboard: [[inlineBtn("⏭ تخطي", `rate_skip_${rOrderId}_${ratingValue}`)]] }
        );
      }

      // ── Wallet ──
      else if (data === "menu_wallet") { await showWallet(chatId, msgId, cbUser.id); }
      else if (data === "menu_client_wallet") { await showClientWallet(chatId, msgId, cbUser.id); }
      else if (data.startsWith("wallet_withdraw_") || data.startsWith("withdraw_amt_") || data.startsWith("withdraw_method_") || data.startsWith("withdraw_custom_")) {
        await editMsg(chatId, msgId, "⚠️ طلبات السحب متوقفة مؤقتًا لحماية الأرصدة. لم يتم إنشاء طلب أو حجز مبلغ.", backBtn("menu_wallet"));
      }
      else if (data.startsWith("wallet_history_")) { await showWithdrawHistory(chatId, msgId, data.replace("wallet_history_", "")); }

      // ── Marketplace ──
      else if (data === "menu_marketplace") { await showMarketplace(chatId, msgId); }
      else if (data.startsWith("mkt_view_")) { await viewMarketplaceAccount(chatId, msgId, data.replace("mkt_view_", "")); }
      else if (data.startsWith("mkt_buy_confirm_")) { await confirmBuyAccount(chatId, msgId, data.replace("mkt_buy_confirm_", "")); }
      else if (data.startsWith("mkt_buy_final_")) { await executeBuyAccount(chatId, msgId, data.replace("mkt_buy_final_", ""), cbUser.id); }

      // ── Sell account ──
      else if (data === "menu_sell_account") { await startSellAccount(chatId, msgId); }
      else if (data.startsWith("sell_game_")) { await selectSellGame(chatId, msgId, data.replace("sell_game_", ""), cbUser.id); }

      // ── Auctions ──
      else if (data === "menu_auctions") { await showAuctions(chatId, msgId); }
      else if (data.startsWith("auc_bid_")) { await showAuctionBid(chatId, msgId, data.replace("auc_bid_", "")); }
      else if (data.startsWith("auc_cf_")) {
        const auctionId = data.slice("auc_cf_".length);
        const pending = userStates[chatId]?.pendingAuctionBid;
        if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(auctionId) ||
            pending?.auctionId !== auctionId || pending?.messageId !== msgId || !Number.isSafeInteger(pending?.amount)) {
          await editMsg(chatId, msgId, "⚠️ انتهت صلاحية زر تأكيد المزايدة. افتح المزاد من جديد.", backBtn("menu_auctions"));
        } else {
          delete userStates[chatId].pendingAuctionBid;
          await saveState(chatId);
          await confirmAuctionBid(chatId, msgId, auctionId, pending.amount, cbUser.id);
        }
      }
      else if (data.startsWith("auc_confirm_")) {
        const parts = data.replace("auc_confirm_", "").split("_");
        await confirmAuctionBid(chatId, msgId, parts[0], parseInt(parts[1]), cbUser.id);
      }
      else if (data.startsWith("auc_place_")) {
        const parts = data.replace("auc_place_", "").split("_");
        await placeAuctionBid(chatId, msgId, parts[0], parseInt(parts[1]), cbUser.id);
      }
      else if (data.startsWith("auc_custom_")) {
        await editMsg(chatId, msgId, "⚠️ المزايدة متوقفة مؤقتًا لحين تفعيل المعالجة الذرية.", backBtn("menu_auctions"));
      }

      // ── Achievements ──
      else if (data === "menu_achievements") { await showAchievements(chatId, msgId, cbUser.id); }

      // ── Disputes ──
      else if (data === "menu_disputes") { await showDisputes(chatId, msgId, cbUser.id); }
      else if (data === "dispute_new") { await startNewDispute(chatId, msgId, cbUser.id); }
      else if (data.startsWith("dispute_order_")) { await startDisputeForOrder(chatId, msgId, data.replace("dispute_order_", ""), cbUser.id); }

      // ── Help ──
      else if (data.startsWith("help_topic_")) { await showHelpTopic(chatId, msgId, data.replace("help_topic_", "")); }
      else if (data === "menu_help") { await showHelp(chatId, msgId); }

      // ── Booster Games ──
      else if (data === "menu_my_games") { await showMyGames(chatId, msgId, cbUser.id); }
      else if (data.startsWith("toggle_game_")) { await toggleBoosterGame(chatId, msgId, cbUser.id, data.replace("toggle_game_", "")); }

      // ── KYC Status ──
      else if (data === "menu_kyc_status") { await showKYCStatus(chatId, msgId, cbUser.id); }

      // ── Referrals ──
      else if (data === "menu_my_referrals") { await showMyReferrals(chatId, msgId, cbUser.id); }
      else if (data === "menu_referral_earnings") { await showReferralEarnings(chatId, msgId, cbUser.id); }

      // ── Settings ──
      else if (data === "menu_settings") { await showSettings(chatId, msgId, cbUser.id, cbUser.user_type || "client"); }
      else if (data === "settings_link") {
        await editMsg(chatId, msgId,
          `🔗 <b>ربط الحساب بالموقع</b>\n\nلأمان حسابك، لا ترسل بريدك إلى البوت. افتح صفحة الربط وأنت مسجل الدخول، ثم استخدم الرابط المؤقت هنا:`,
          { inline_keyboard: [[{ text: "🔐 فتح صفحة الربط الآمن", url: `${PUBLIC_APP_URL}/account/link-telegram` }], [inlineBtn("🏠 القائمة الرئيسية", "menu_main")]] }
        );
      }
      else if (data === "settings_become_seller") { await becomeSeller(chatId, msgId, cbUser.id); }
      else if (data === "settings_change_type") {
        const { data: bu } = await supabase.from("bot_users").select("type_changes_count, user_type").eq("id", cbUser.id).single();
        const changesLeft = 2 - (bu?.type_changes_count || 0);
        if (changesLeft <= 0) {
          await editMsg(chatId, msgId, `❌ لقد استنفدت محاولات تغيير النوع (2/2).\n\n📩 تواصل مع الأدمن لتغيير النوع:`, { inline_keyboard: [[inlineBtn("📩 تواصل مع الأدمن", "settings_contact_admin_type")], [inlineBtn("🔙 رجوع", "menu_settings")]] });
        } else {
          const currentType = bu?.user_type || "client";
          const types = [
            { label: "🎮 معزز (Booster)", value: "booster" },
            { label: "👤 عميل (Client)", value: "client" },
            { label: "📢 مسوّق (Marketer)", value: "marketer" },
          ].filter(t => t.value !== currentType);
          await editMsg(chatId, msgId,
            `🔄 <b>تغيير نوع الحساب</b>\n\nالنوع الحالي: <b>${currentType}</b>\nالمحاولات المتبقية: <b>${changesLeft}/2</b>\n\n⚠️ اختر النوع الجديد بعناية:`,
            { inline_keyboard: [
              ...types.map(t => [inlineBtn(t.label, `settings_set_type_${t.value}`)]),
              [inlineBtn("❌ إلغاء", "menu_settings")],
            ]}
          );
        }
      }
      else if (data.startsWith("settings_set_type_")) {
        const newType = data.replace("settings_set_type_", "");
        if (!["booster", "client", "marketer"].includes(newType)) {
          await editMsg(chatId, msgId, "❌ نوع الحساب غير صالح.", backBtn("menu_settings"));
          return new Response("OK", { headers: corsHeaders });
        }
        const { data: bu } = await supabase.from("bot_users").select("type_changes_count").eq("id", cbUser.id).single();
        const changesLeft = 2 - (bu?.type_changes_count || 0);
        if (changesLeft <= 0) {
          await editMsg(chatId, msgId, `❌ لقد استنفدت محاولات تغيير النوع.`, backBtn("menu_settings"));
        } else {
          await supabase.from("bot_users").update({
            user_type: newType,
            type_changes_count: (bu?.type_changes_count || 0) + 1,
          }).eq("id", cbUser.id);
          const remaining = changesLeft - 1;
          const typeLabels: Record<string, string> = { booster: "معزز", client: "عميل", marketer: "مسوّق", seller: "بائع" };
          await editMsg(chatId, msgId,
            `✅ <b>تم تغيير نوع حسابك إلى: ${typeLabels[newType] || newType}</b>\n\n🔄 المحاولات المتبقية: <b>${remaining}/2</b>`,
            { inline_keyboard: [[inlineBtn("🏠 الرئيسية", "menu_main")]] }
          );
        }
      }
      else if (data === "settings_contact_admin_type") {
        const { data: bu } = await supabase.from("bot_users").select("username, first_name, user_type, telegram_id").eq("id", cbUser.id).single();
const userName = bu?.username ? `@${bu.username}` : bu?.first_name || "مستخدم";
        await sendToAdmins(
          `📩 <b>طلب تغيير نوع حساب</b>\n\n👤 المستخدم: ${userName}\n🆔 Telegram: <code>${bu?.telegram_id}</code>\n📌 النوع الحالي: ${bu?.user_type}\n\nالمستخدم استنفد محاولاته ويطلب تغيير النوع.`,
          undefined,
          "users",
        );
        await editMsg(chatId, msgId,
          `✅ <b>تم إرسال طلبك للأدمن</b>\n\nسيقوم الأدمن بتغيير نوع حسابك في أقرب وقت.`,
          { inline_keyboard: [[inlineBtn("🏠 الرئيسية", "menu_main")]] }
        );
      }

      // ── Admin Panel ──
      else if (data === "admin_panel") { await showAdminPanel(chatId, msgId, cbUser.id); }
      else if (data === "adm_orders") { await adminShowOrders(chatId, msgId); }
      else if (data.startsWith("adm_orders_f_")) { await adminShowOrders(chatId, msgId, data.replace("adm_orders_f_", "")); }
      else if (data.startsWith("adm_orders_p_")) {
        const payload = data.slice("adm_orders_p_".length);
        const separator = payload.lastIndexOf("_");
        const filter = separator >= 0 ? payload.slice(0, separator) : "all";
        const page = separator >= 0 ? Number(payload.slice(separator + 1)) : 1;
        if (Number.isInteger(page) && page >= 1 && page <= 100) {
          await adminShowOrders(chatId, msgId, filter, page);
        } else {
          await adminShowOrders(chatId, msgId, filter, 1);
        }
      }
      else if (data.startsWith("adm_os_")) {
        const match = data.match(/^adm_os_([0-9a-f-]{36})_([npdcx])$/i);
        const statusByCode: Record<string, string> = {
          n: "new", p: "in_progress", d: "delivered", c: "completed", x: "cancelled",
        };
        if (match) await adminChangeOrderStatus(chatId, msgId, match[1], statusByCode[match[2]]);
        else await editMsg(chatId, msgId, "❌ زر حالة الطلب غير صالح.", backBtn("adm_orders"));
      }
      // Legacy status callbacks remain supported for already-sent Telegram messages.
      else if (data.startsWith("adm_order_status_")) {
        const parts = data.replace("adm_order_status_", "").split("_");
        const status = parts.pop()!;
        const orderId = parts.join("_");
        await adminChangeOrderStatus(chatId, msgId, orderId, status);
      }
      else if (data.startsWith("adm_order_assign_")) { await adminAssignBooster(chatId, msgId, data.replace("adm_order_assign_", "")); }
      else if (data.startsWith("adm_as_")) {
        const boosterId = data.slice("adm_as_".length);
        const pending = userStates[chatId];
        const orderId = String(pending?.adminAssignOrderId ?? "");
        const pendingMessageId = Number(pending?.adminAssignMessageId);
        if (!/^[0-9a-f-]{36}$/i.test(orderId) ||
            !/^[0-9a-f-]{36}$/i.test(boosterId) ||
            pendingMessageId !== msgId) {
          await editMsg(chatId, msgId, "⚠️ انتهت صلاحية زر التعيين. افتح الطلب واختر المعزز مرة أخرى.", backBtn("adm_orders"));
        } else {
          delete pending.adminAssignOrderId;
          delete pending.adminAssignMessageId;
          await adminConfirmAssign(chatId, msgId, orderId, boosterId);
        }
      }
      // Legacy long callbacks remain supported for already-sent Telegram messages.
      else if (data.startsWith("adm_assign_")) {
        const rest = data.replace("adm_assign_", "");
        const orderId = rest.slice(0, 36);
        const boosterId = rest.slice(37);
        await adminConfirmAssign(chatId, msgId, orderId, boosterId);
      }
      else if (data.startsWith("adm_order_")) { await adminOrderDetail(chatId, msgId, data.replace("adm_order_", "")); }
      else if (data === "adm_users") { await adminShowUsers(chatId, msgId); }
      else if (data.startsWith("adm_users_f_")) { await adminShowUsers(chatId, msgId, data.replace("adm_users_f_", "")); }
      else if (data.startsWith("adm_users_p_")) {
        const parts = data.replace("adm_users_p_", "").split("_");
        await adminShowUsers(chatId, msgId, parts[0], parseInt(parts[1]));
      }
      else if (data.startsWith("adm_user_block_")) { await adminToggleBlock(chatId, msgId, data.replace("adm_user_block_", "")); }
      else if (data.startsWith("adm_user_msg_")) { await adminSendMsgPrompt(chatId, msgId, data.replace("adm_user_msg_", ""), cbUser.id); }
      else if (data.startsWith("adm_user_")) { await adminUserDetail(chatId, msgId, data.replace("adm_user_", "")); }
      else if (data === "adm_broadcast") { await adminBroadcastPrompt(chatId, msgId, cbUser.id); }
      else if (data === "adm_withdrawals") { await adminShowWithdrawals(chatId, msgId); }
      else if (data.startsWith("adm_wd_p_")) { await adminShowWithdrawals(chatId, msgId, parseInt(data.replace("adm_wd_p_", ""))); }
      else if (data.startsWith("adm_wd_approve_") || data.startsWith("adm_wd_reject_")) {
        await editMsg(chatId, msgId, "⚠️ معالجة السحب متوقفة مؤقتًا. لم يتم تغيير حالة الطلب أو رصيد المحفظة.", backBtn("adm_withdrawals"));
      }
      else if (data === "adm_kyc") { await adminShowKycQueue(chatId, msgId); }
      else if (data.startsWith("adm_kyc_f_")) { await adminShowKycQueue(chatId, msgId, data.slice("adm_kyc_f_".length)); }
      else if (data.startsWith("adm_kyc_p_")) {
        const payload = data.slice("adm_kyc_p_".length);
        const separator = payload.lastIndexOf("_");
        const filter = separator >= 0 ? payload.slice(0, separator) : "all";
        const page = separator >= 0 ? Number(payload.slice(separator + 1)) : 1;
        if (Number.isInteger(page) && page >= 1 && page <= 100) {
          await adminShowKycQueue(chatId, msgId, filter, page);
        } else {
          await editMsg(chatId, msgId, "❌ بيانات الصفحة غير صالحة.", backBtn("admin_panel"));
        }
      }
      else if (data === "adm_stats") { await adminShowStats(chatId, msgId); }

      if (userStates[chatId]) await saveState(chatId);
      return new Response("OK", { headers: corsHeaders });
    }

    return new Response("OK", { headers: corsHeaders });
  } catch (err) {
    console.error("Bot error:", err);
    return new Response(JSON.stringify({ error: "Internal server error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
