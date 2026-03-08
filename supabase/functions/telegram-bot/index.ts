import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

const BOT_TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN")!;
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const API = `https://api.telegram.org/bot${BOT_TOKEN}`;

// ─── State management (in-memory per function invocation) ──
const userStates: Record<number, any> = {};

// ─── Helpers ───────────────────────────────────────────
async function tg(method: string, body: Record<string, any>) {
  const res = await fetch(`${API}/${method}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  return res.json();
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
  await supabase.from("bot_users").update({ user_type: userType }).eq("id", botUserId);

  if (userType === "booster") {
    await editMsg(
      chatId, msgId,
      `🎮 <b>مرحباً بك كمعزز!</b>\n\n` +
      `لإكمال التسجيل، يرجى:\n` +
      `1️⃣ إرسال اسمك الكامل\n` +
      `2️⃣ إرسال الإيميل المسجل به في الموقع\n` +
      `3️⃣ إرسال صورة البطاقة/جواز السفر/رخصة القيادة\n` +
      `4️⃣ إرسال سيلفي مع الوثيقة\n\n` +
      `📝 <b>أرسل اسمك الكامل الآن:</b>`,
    );
    // Set state to expect name
    userStates[chatId] = { step: "kyc_name", botUserId };
  } else if (userType === "marketer") {
    // Generate referral code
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
      `🔗 رابط البوت: https://t.me/XproBOOST_Bot?start=ref_${code}\n` +
      `🌐 رابط الموقع: https://xproboost.lovable.app/login?ref=${code}\n\n` +
      `💰 ستحصل على عمولة من كل طلب أو حساب يتم عبر رابطك!\n\n` +
      `هل تريد ربط حسابك بالموقع؟ أرسل الإيميل المسجل به:`,
      { inline_keyboard: [[inlineBtn("⏭️ تخطي الربط", "skip_link")]] }
    );
    userStates[chatId] = { step: "link_email", botUserId };
  } else {
    // Client - direct to main menu
    await editMsg(
      chatId, msgId,
      `👤 <b>مرحباً بك كعميل!</b>\n\n` +
      `هل تريد ربط حسابك بالموقع؟ أرسل الإيميل المسجل به:`,
      { inline_keyboard: [[inlineBtn("⏭️ تخطي", "skip_link"), inlineBtn("🏠 القائمة الرئيسية", "menu_main")]] }
    );
    userStates[chatId] = { step: "link_email", botUserId };
  }
}

// ─── Main Menu ─────────────────────────────────────────
function mainMenuKeyboard(userType: string) {
  const base = [
    [inlineBtn("🎮 الخدمات والأسعار", "menu_services"), inlineBtn("📦 طلب جديد", "menu_new_order")],
    [inlineBtn("📋 طلباتي", "menu_my_orders"), inlineBtn("💰 محفظتي", "menu_wallet")],
    [inlineBtn("🏪 سوق الحسابات", "menu_marketplace"), inlineBtn("🏆 المزادات", "menu_auctions")],
  ];

  if (userType === "booster") {
    base.push([inlineBtn("🎮 ألعابي", "menu_my_games"), inlineBtn("📊 إنجازاتي", "menu_achievements")]);
    base.push([inlineBtn("🔑 حالة التحقق", "menu_kyc_status")]);
  }
  if (userType === "marketer") {
    base.push([inlineBtn("📢 إحالاتي", "menu_my_referrals"), inlineBtn("💰 أرباح التسويق", "menu_referral_earnings")]);
  }
  base.push([inlineBtn("⚖️ النزاعات", "menu_disputes"), inlineBtn("ℹ️ المساعدة", "menu_help")]);
  return { inline_keyboard: base };
}

async function sendMainMenu(chatId: number, name: string, userType: string) {
  const typeLabels: Record<string, string> = { booster: "معزز", client: "عميل", marketer: "مسوّق" };
  await send(
    chatId,
    `🎮 <b>مرحباً ${name} في XproBOOST!</b>\n` +
    `📌 نوع الحساب: <b>${typeLabels[userType] || userType}</b>\n\n` +
    `اختر من القائمة:`,
    mainMenuKeyboard(userType)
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
    myGames.forEach((g, i) => {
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

  await editMsg(chatId, msgId, text, backBtn("menu_main"));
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
    text += `💰 نسبة العمولة: ${refCode.commission_rate}%\n\n`;
  }

  if (referrals?.length) {
    text += `<b>المستخدمون المُحالون:</b>\n`;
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
async function showGames(chatId: number, msgId: number, action: string) {
  const { data: games } = await supabase
    .from("games").select("id, name").eq("is_active", true).order("name");

  if (!games?.length) return editMsg(chatId, msgId, "❌ لا توجد ألعاب متاحة حالياً.", backBtn("menu_main"));

  const kb = {
    inline_keyboard: [
      ...games.map(g => [inlineBtn(`🎮 ${g.name}`, `${action}_${g.id}`)]),
      [inlineBtn("🔙 القائمة الرئيسية", "menu_main")],
    ],
  };
  await editMsg(chatId, msgId, `<b>اختر اللعبة:</b>`, kb);
}

async function showServices(chatId: number, msgId: number, gameId: string) {
  const { data: services } = await supabase
    .from("services").select("id, name, base_price, pricing_type, unit_label, description")
    .eq("game_id", gameId).eq("is_active", true).order("sort_order");
  const { data: game } = await supabase.from("games").select("name").eq("id", gameId).single();

  if (!services?.length) return editMsg(chatId, msgId, `❌ لا توجد خدمات متاحة لـ ${game?.name || "هذه اللعبة"}.`, backBtn("menu_services"));

  let text = `<b>🎮 خدمات ${game?.name}:</b>\n\n`;
  services.forEach((s, i) => {
    text += `${i + 1}. <b>${s.name}</b>\n   💲 السعر: $${s.base_price}`;
    if (s.unit_label) text += ` / ${s.unit_label}`;
    text += `\n`;
    if (s.description) text += `   📝 ${s.description}\n`;
    text += `\n`;
  });

  await editMsg(chatId, msgId, text, {
    inline_keyboard: [
      [inlineBtn("📦 طلب من هذه اللعبة", `game_order_${gameId}`)],
      [inlineBtn("🔙 الألعاب", "menu_services"), inlineBtn("🏠 الرئيسية", "menu_main")],
    ],
  });
}

// ─── New Order ─────────────────────────────────────────
async function showPackages(chatId: number, msgId: number, gameId: string) {
  const { data: packages } = await supabase
    .from("packages").select("id, name, price, description")
    .eq("game_id", gameId).eq("is_active", true).order("price");
  const { data: game } = await supabase.from("games").select("name").eq("id", gameId).single();

  if (!packages?.length) return editMsg(chatId, msgId, `❌ لا توجد باقات متاحة لـ ${game?.name}.`, backBtn("menu_new_order"));

  await editMsg(chatId, msgId, `<b>📦 باقات ${game?.name}:</b>\nاختر الباقة المناسبة:`, {
    inline_keyboard: [
      ...packages.map(p => [inlineBtn(`📦 ${p.name} — $${p.price}`, `pkg_select_${p.id}`)]),
      [inlineBtn("🔙 الألعاب", "menu_new_order"), inlineBtn("🏠 الرئيسية", "menu_main")],
    ],
  });
}

async function confirmOrder(chatId: number, msgId: number, packageId: string) {
  const { data: pkg } = await supabase.from("packages").select("*, games:game_id(name)").eq("id", packageId).single();
  if (!pkg) return editMsg(chatId, msgId, "❌ الباقة غير موجودة.", backBtn("menu_main"));

  await editMsg(chatId, msgId,
    `<b>🛒 تأكيد الطلب</b>\n\n` +
    `🎮 اللعبة: <b>${pkg.games?.name}</b>\n📦 الباقة: <b>${pkg.name}</b>\n💲 السعر: <b>$${pkg.price}</b>\n` +
    (pkg.description ? `📝 ${pkg.description}\n` : "") + `\n⚠️ هل تؤكد الطلب؟`,
    { inline_keyboard: [[inlineBtn("✅ تأكيد الطلب", `order_confirm_${packageId}`), inlineBtn("❌ إلغاء", "menu_main")]] }
  );
}

async function placeOrder(chatId: number, msgId: number, packageId: string, botUserId: string) {
  const { data: pkg } = await supabase.from("packages").select("*, games:game_id(name)").eq("id", packageId).single();
  if (!pkg) return editMsg(chatId, msgId, "❌ خطأ في الباقة.", backBtn("menu_main"));

  const commission = pkg.price * 0.15;

  // Check if user was referred
  const { data: referral } = await supabase.from("referrals").select("referrer_bot_user_id").eq("referred_bot_user_id", botUserId).single();

  const orderData: any = {
    bot_user_id: botUserId,
    package_id: packageId,
    service_id: null,
    status: "new",
    base_amount: pkg.price,
    final_price: pkg.price,
    commission_rate: 15,
    commission_amount: commission,
    booster_profit: pkg.price - commission,
  };
  if (referral) orderData.referred_by_bot_user_id = referral.referrer_bot_user_id;

  const { data: order, error } = await supabase.from("orders").insert(orderData).select("id").single();

  if (error) return editMsg(chatId, msgId, `❌ حدث خطأ: ${error.message}`, backBtn("menu_main"));

  // Track referral earnings
  if (referral) {
    const { data: refCode } = await supabase.from("referral_codes").select("commission_rate").eq("bot_user_id", referral.referrer_bot_user_id).single();
    const rate = refCode?.commission_rate || 5;
    const refEarning = pkg.price * (rate / 100);
    await supabase.from("referral_earnings").insert({
      referrer_bot_user_id: referral.referrer_bot_user_id,
      order_id: order!.id,
      amount: refEarning,
      commission_rate: rate,
      source_type: "order",
    });
  }

  await editMsg(chatId, msgId,
    `✅ <b>تم إنشاء الطلب بنجاح!</b>\n\n🎮 ${pkg.games?.name} — ${pkg.name}\n💲 $${pkg.price}\n📋 رقم الطلب: <code>${order!.id.slice(0, 8)}</code>\n\nسيتم تعيين معزز لطلبك قريباً.`,
    { inline_keyboard: [[inlineBtn("📋 طلباتي", "menu_my_orders"), inlineBtn("🏠 الرئيسية", "menu_main")]] }
  );
}

// ─── My Orders (filtered for boosters by their games) ──
async function showMyOrders(chatId: number, msgId: number, botUserId: string, userType: string) {
  let query = supabase.from("orders")
    .select("id, status, final_price, created_at, booster_profit, assigned_booster_id, packages(name, game_id, games:game_id(name))")
    .order("created_at", { ascending: false })
    .limit(10);

  if (userType === "booster") {
    // Show orders assigned to this booster OR available orders in their games
    const { data: myGames } = await supabase.from("booster_games").select("game_id").eq("bot_user_id", botUserId);
    const gameIds = (myGames || []).map(g => g.game_id);

    if (gameIds.length > 0) {
      // Get assigned orders + available orders in their games
      const { data: assignedOrders } = await supabase.from("orders")
        .select("id, status, final_price, booster_profit, created_at, assigned_booster_id, packages(name, game_id, games:game_id(name))")
        .eq("assigned_booster_id", botUserId)
        .order("created_at", { ascending: false }).limit(10);

      const { data: availableOrders } = await supabase.from("orders")
        .select("id, status, final_price, booster_profit, created_at, assigned_booster_id, packages!inner(name, game_id, games:game_id(name))")
        .is("assigned_booster_id", null)
        .eq("status", "new")
        .in("packages.game_id", gameIds)
        .order("created_at", { ascending: false }).limit(10);

      const allOrders = [...(assignedOrders || []), ...(availableOrders || [])];
      return formatOrders(chatId, msgId, allOrders, true);
    }
  }

  if (userType === "client") {
    query = query.eq("bot_user_id", botUserId);
  }

  const { data: orders } = await query;
  return formatOrders(chatId, msgId, orders || [], userType === "booster");
}

async function formatOrders(chatId: number, msgId: number, orders: any[], isBooster: boolean) {
  if (!orders.length) return editMsg(chatId, msgId, "📋 لا توجد طلبات.", backBtn("menu_main"));

  const statusEmoji: Record<string, string> = { new: "🆕", in_progress: "⏳", completed: "✅", cancelled: "❌" };
  const statusLabel: Record<string, string> = { new: "جديد", in_progress: "قيد التنفيذ", completed: "مكتمل", cancelled: "ملغي" };

  let text = `<b>📋 ${isBooster ? "الطلبات المتاحة والمعيّنة" : "طلباتي"}:</b>\n\n`;
  orders.forEach((o, i) => {
    const emoji = statusEmoji[o.status] || "📦";
    const assigned = o.assigned_booster_id ? "✅ معيّن" : "🔓 متاح";
    text += `${i + 1}. ${emoji} <b>${o.packages?.name || "باقة"}</b>\n`;
    text += `   🎮 ${o.packages?.games?.name || "-"} | 💲 $${isBooster ? (o.booster_profit || 0) : o.final_price}\n`;
    text += `   📌 ${statusLabel[o.status] || o.status}${isBooster ? ` | ${assigned}` : ""}\n\n`;
  });

  await editMsg(chatId, msgId, text, {
    inline_keyboard: [
      [inlineBtn("📦 طلب جديد", "menu_new_order")],
      [inlineBtn("🏠 الرئيسية", "menu_main")],
    ],
  });
}

// ─── Wallet ────────────────────────────────────────────
async function showWallet(chatId: number, msgId: number, botUserId: string) {
  const { data: wallet } = await supabase.from("wallets").select("*").eq("bot_user_id", botUserId).single();
  if (!wallet) return editMsg(chatId, msgId, "💰 <b>محفظتك</b>\n\nلا توجد محفظة مرتبطة بحسابك بعد.", backBtn("menu_main"));

  await editMsg(chatId, msgId,
    `💰 <b>محفظتي</b>\n\n💵 الرصيد: <b>$${wallet.balance}</b>\n📈 إجمالي الأرباح: <b>$${wallet.total_earned}</b>\n📤 تم سحبها: <b>$${wallet.total_withdrawn}</b>\n⏳ معلّق: <b>$${wallet.pending_withdrawal}</b>`,
    { inline_keyboard: [[inlineBtn("📤 طلب سحب", `wallet_withdraw_${wallet.id}`)], [inlineBtn("📜 سجل السحوبات", `wallet_history_${botUserId}`)], [inlineBtn("🏠 الرئيسية", "menu_main")]] }
  );
}

async function showWithdrawHistory(chatId: number, msgId: number, botUserId: string) {
  const { data: requests } = await supabase.from("withdraw_requests")
    .select("amount, status, payment_method, created_at")
    .eq("bot_user_id", botUserId).order("created_at", { ascending: false }).limit(10);

  if (!requests?.length) return editMsg(chatId, msgId, "📜 لا توجد طلبات سحب سابقة.", backBtn("menu_wallet"));

  const st: Record<string, string> = { pending: "⏳ قيد المراجعة", approved: "✅ مقبول", rejected: "❌ مرفوض" };
  let text = `<b>📜 سجل طلبات السحب:</b>\n\n`;
  requests.forEach((r, i) => {
    text += `${i + 1}. $${r.amount} — ${r.payment_method || "-"}\n   ${st[r.status] || r.status} | ${new Date(r.created_at).toLocaleDateString("ar")}\n\n`;
  });
  await editMsg(chatId, msgId, text, backBtn("menu_wallet"));
}

// ─── Marketplace ───────────────────────────────────────
async function showMarketplace(chatId: number, msgId: number) {
  const { data: accounts } = await supabase.from("marketplace_accounts")
    .select("id, title, price, game_id, games:game_id(name), is_featured")
    .eq("status", "approved").order("is_featured", { ascending: false }).order("created_at", { ascending: false }).limit(10);

  if (!accounts?.length) return editMsg(chatId, msgId, "🏪 <b>سوق الحسابات</b>\n\nلا توجد حسابات معروضة حالياً.", backBtn("menu_main"));

  let text = `🏪 <b>سوق الحسابات</b>\n\n`;
  const btns: any[] = [];
  accounts.forEach((a, i) => {
    text += `${i + 1}. ${a.is_featured ? "⭐ " : ""}<b>${a.title}</b>\n   🎮 ${a.games?.name || "-"} | 💲 $${a.price}\n\n`;
    btns.push([inlineBtn(`👁️ ${a.title.slice(0, 25)}`, `mkt_view_${a.id}`)]);
  });
  btns.push([inlineBtn("🏠 الرئيسية", "menu_main")]);
  await editMsg(chatId, msgId, text, { inline_keyboard: btns });
}

async function viewMarketplaceAccount(chatId: number, msgId: number, accountId: string) {
  const { data: acc } = await supabase.from("marketplace_accounts").select("*, games:game_id(name)").eq("id", accountId).single();
  if (!acc) return editMsg(chatId, msgId, "❌ الحساب غير موجود.", backBtn("menu_marketplace"));

  await editMsg(chatId, msgId,
    `🏪 <b>${acc.title}</b>\n\n🎮 اللعبة: ${acc.games?.name}\n💲 السعر: <b>$${acc.price}</b>\n` +
    (acc.description ? `📝 ${acc.description}\n` : "") + (acc.is_featured ? `⭐ حساب مميز\n` : ""),
    { inline_keyboard: [[inlineBtn("🛒 شراء هذا الحساب", `mkt_buy_${accountId}`)], [inlineBtn("🔙 السوق", "menu_marketplace"), inlineBtn("🏠 الرئيسية", "menu_main")]] }
  );
}

async function confirmBuyAccount(chatId: number, msgId: number, accountId: string, botUserId: string) {
  const { data: acc } = await supabase.from("marketplace_accounts")
    .select("title, price, seller_bot_user_id").eq("id", accountId).eq("status", "approved").single();
  if (!acc) return editMsg(chatId, msgId, "❌ الحساب غير متاح.", backBtn("menu_marketplace"));

  const commissionRate = 10;
  const commissionAmount = acc.price * (commissionRate / 100);
  const { error } = await supabase.from("escrow_transactions").insert({
    account_id: accountId,
    buyer_bot_user_id: botUserId,
    seller_bot_user_id: acc.seller_bot_user_id || botUserId,
    amount: acc.price,
    commission_rate: commissionRate,
    commission_amount: commissionAmount,
    seller_payout: acc.price - commissionAmount,
    status: "held",
  });
  if (error) return editMsg(chatId, msgId, `❌ خطأ: ${error.message}`, backBtn("menu_marketplace"));

  await supabase.from("marketplace_accounts").update({ status: "sold", buyer_bot_user_id: botUserId }).eq("id", accountId);

  // Track referral earnings for marketplace
  const { data: referral } = await supabase.from("referrals").select("referrer_bot_user_id").eq("referred_bot_user_id", botUserId).single();
  if (referral) {
    const { data: refCode } = await supabase.from("referral_codes").select("commission_rate").eq("bot_user_id", referral.referrer_bot_user_id).single();
    const rate = refCode?.commission_rate || 5;
    await supabase.from("referral_earnings").insert({
      referrer_bot_user_id: referral.referrer_bot_user_id,
      account_id: accountId,
      amount: acc.price * (rate / 100),
      commission_rate: rate,
      source_type: "account",
    });
  }

  await editMsg(chatId, msgId,
    `✅ <b>تمت عملية الشراء!</b>\n\n📦 ${acc.title}\n💲 $${acc.price}\n\nتم حجز المبلغ في نظام الضمان.`,
    { inline_keyboard: [[inlineBtn("🏪 السوق", "menu_marketplace"), inlineBtn("🏠 الرئيسية", "menu_main")]] }
  );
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
    const orderName = a.orders?.packages?.name || "طلب";
    const gameName = a.orders?.packages?.games?.name || "";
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
  await editMsg(chatId, msgId,
    `🏆 <b>مزايدة</b>\n\n📦 ${auction.orders?.packages?.name || "طلب"}\n🎮 ${auction.orders?.packages?.games?.name || ""}\n💰 الحالية: $${auction.current_bid || 0}\n📌 الحد الأدنى: $${minNext}`,
    { inline_keyboard: [
      [inlineBtn(`💰 مزايدة بـ $${minNext}`, `auc_place_${auctionId}_${minNext}`)],
      [inlineBtn(`💰 مزايدة بـ $${minNext + 5}`, `auc_place_${auctionId}_${minNext + 5}`)],
      [inlineBtn("🔙 المزادات", "menu_auctions"), inlineBtn("🏠 الرئيسية", "menu_main")],
    ]}
  );
}

async function placeAuctionBid(chatId: number, msgId: number, auctionId: string, amount: number, botUserId: string) {
  const { data: auction } = await supabase.from("auctions").select("current_bid, min_bid, status").eq("id", auctionId).single();
  if (!auction || auction.status !== "active") return editMsg(chatId, msgId, "❌ المزاد غير متاح.", backBtn("menu_auctions"));

  const minBid = (auction.current_bid || auction.min_bid) + 1;
  if (amount < minBid) return editMsg(chatId, msgId, `❌ المبلغ أقل من الحد الأدنى ($${minBid}).`, backBtn("menu_auctions"));

  const { error } = await supabase.from("auction_bids").insert({ auction_id: auctionId, booster_bot_user_id: botUserId, bid_amount: amount });
  if (error) return editMsg(chatId, msgId, `❌ خطأ: ${error.message}`, backBtn("menu_auctions"));

  await supabase.from("auctions").update({ current_bid: amount, winning_booster_id: botUserId }).eq("id", auctionId);
  await editMsg(chatId, msgId,
    `✅ <b>تم تقديم مزايدتك!</b>\n💰 المبلغ: $${amount}`,
    { inline_keyboard: [[inlineBtn("🏆 المزادات", "menu_auctions"), inlineBtn("🏠 الرئيسية", "menu_main")]] }
  );
}

// ─── Achievements ──────────────────────────────────────
async function showAchievements(chatId: number, msgId: number, botUserId: string) {
  const { data: gam } = await supabase.from("booster_gamification").select("*").eq("bot_user_id", botUserId).single();
  if (!gam) return editMsg(chatId, msgId, "📊 <b>إنجازاتي</b>\n\nلا توجد بيانات. أكمل طلبات لكسب XP!", backBtn("menu_main"));

  const badges: Record<string, string> = { bronze: "🥉 برونزي", silver: "🥈 فضي", gold: "🥇 ذهبي", diamond: "💎 ماسي" };
  const xpNeeded = gam.level * 500;
  const bar = "█".repeat(Math.floor((gam.xp / xpNeeded) * 10)) + "░".repeat(10 - Math.floor((gam.xp / xpNeeded) * 10));

  await editMsg(chatId, msgId,
    `📊 <b>إنجازاتي</b>\n\n${badges[gam.badge] || "🥉"} الشارة: <b>${badges[gam.badge] || gam.badge}</b>\n📈 المستوى: <b>${gam.level}</b>\n⭐ XP: <b>${gam.xp}/${xpNeeded}</b>\n[${bar}]\n\n🔥 أيام متتالية: <b>${gam.streak_days}</b>\n📦 مكتملة: <b>${gam.total_orders_completed}</b>\n💰 أرباح: <b>$${gam.total_earnings}</b>`,
    backBtn("menu_main")
  );
}

// ─── Disputes ──────────────────────────────────────────
async function showDisputes(chatId: number, msgId: number, botUserId: string) {
  const { data: disputes } = await supabase.from("disputes")
    .select("id, reason, status, created_at").eq("reporter_bot_user_id", botUserId).order("created_at", { ascending: false }).limit(5);

  if (!disputes?.length) return editMsg(chatId, msgId, "⚖️ <b>النزاعات</b>\n\nلا توجد نزاعات.", backBtn("menu_main"));

  const st: Record<string, string> = { open: "🟡 مفتوح", resolved: "✅ محلول", rejected: "❌ مرفوض" };
  let text = `⚖️ <b>نزاعاتي:</b>\n\n`;
  disputes.forEach((d, i) => { text += `${i + 1}. ${st[d.status] || d.status}\n   📝 ${d.reason.slice(0, 60)}\n   📅 ${new Date(d.created_at).toLocaleDateString("ar")}\n\n`; });
  await editMsg(chatId, msgId, text, backBtn("menu_main"));
}

// ─── Help ──────────────────────────────────────────────
function showHelp(chatId: number, msgId: number) {
  return editMsg(chatId, msgId,
    `ℹ️ <b>المساعدة — XproBOOST</b>\n\n` +
    `🎮 <b>الخدمات</b> — استعرض الألعاب والأسعار\n` +
    `📦 <b>طلب جديد</b> — اختر لعبة وباقة واطلب\n` +
    `📋 <b>طلباتي</b> — تتبع حالة طلباتك\n` +
    `💰 <b>محفظتي</b> — إدارة الأرباح والسحب\n` +
    `🏪 <b>سوق الحسابات</b> — بيع وشراء\n` +
    `🏆 <b>المزادات</b> — مزايدة على طلبات VIP\n` +
    `📢 <b>التسويق</b> — اكسب عمولة من الإحالات\n` +
    `🎮 <b>ألعابي</b> (للمعززين) — اختر ألعابك\n\n` +
    `📞 الدعم: @XproBOOST_Support`,
    backBtn("menu_main")
  );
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

// ─── Handle text messages (KYC flow, link email) ───────
async function handleTextMessage(chatId: number, from: any, text: string, botUser: any) {
  const state = userStates[chatId];
  if (!state) return;

  if (state.step === "kyc_name") {
    await supabase.from("kyc_verifications").upsert({
      bot_user_id: state.botUserId,
      full_name: text.trim(),
      status: "pending",
    }, { onConflict: "bot_user_id" });
    userStates[chatId] = { ...state, step: "kyc_email" };
    await send(chatId, `✅ تم حفظ الاسم: <b>${text.trim()}</b>\n\n📧 <b>أرسل الآن الإيميل المسجل به في الموقع:</b>`);
  } else if (state.step === "kyc_email") {
    await supabase.from("kyc_verifications").update({ email: text.trim() }).eq("bot_user_id", state.botUserId);
    // Try to link to website account
    // (linking happens via email match in profiles)
    userStates[chatId] = { ...state, step: "kyc_id_photo" };
    await send(chatId, `✅ تم حفظ الإيميل.\n\n📸 <b>أرسل الآن صورة البطاقة أو جواز السفر أو رخصة القيادة:</b>`);
  } else if (state.step === "link_email") {
    // Link bot user to website account
    const email = text.trim().toLowerCase();
    const { data: profile } = await supabase.from("profiles").select("user_id").eq("display_name", email).single();
    // Also try matching by auth email
    if (profile) {
      await supabase.from("bot_users").update({ linked_auth_user_id: profile.user_id }).eq("id", state.botUserId);
      await send(chatId, `✅ تم ربط حسابك بالموقع!\n\nيمكنك الآن استخدام جميع الميزات.`, mainMenuKeyboard(botUser.user_type));
    } else {
      await send(chatId, `⚠️ لم يتم العثور على حساب بهذا الإيميل.\nتأكد من التسجيل في الموقع أولاً أو أرسل الإيميل مرة أخرى.`,
        { inline_keyboard: [[inlineBtn("⏭️ تخطي", "skip_link")]] }
      );
    }
    delete userStates[chatId];
  }
}

// ─── Handle photo messages (KYC photos) ────────────────
async function handlePhotoMessage(chatId: number, photo: any, botUser: any) {
  const state = userStates[chatId];
  if (!state) return;

  const fileId = photo[photo.length - 1].file_id;
  // Get file URL
  const fileInfo = await tg("getFile", { file_id: fileId });
  const filePath = fileInfo.result?.file_path;
  const fileUrl = `https://api.telegram.org/file/bot${BOT_TOKEN}/${filePath}`;

  if (state.step === "kyc_id_photo") {
    await supabase.from("kyc_verifications").update({ id_photo_url: fileUrl }).eq("bot_user_id", state.botUserId);
    userStates[chatId] = { ...state, step: "kyc_selfie" };
    await send(chatId, `✅ تم حفظ صورة الهوية.\n\n🤳 <b>أرسل الآن سيلفي وأنت تمسك بالوثيقة:</b>`);
  } else if (state.step === "kyc_selfie") {
    await supabase.from("kyc_verifications").update({ selfie_photo_url: fileUrl }).eq("bot_user_id", state.botUserId);
    delete userStates[chatId];
    await send(chatId,
      `✅ <b>تم إرسال طلب التحقق بنجاح!</b>\n\n` +
      `سيتم مراجعة طلبك من قبل الإدارة.\n` +
      `ستتلقى إشعاراً عند الموافقة. ⏳`,
      mainMenuKeyboard("booster")
    );
  }
}

// ─── Main Handler ──────────────────────────────────────
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const body = await req.json();

    // Admin notify action
    if (body.action === "notify") {
      return handleNotify(body);
    }

    const message = body.message;
    const callback = body.callback_query;

    // Handle /start command
    if (message?.text?.startsWith("/start")) {
      const user = await ensureUser(message.from);
      if (!user || user.is_blocked) {
        await send(message.chat.id, "⛔ تم حظر حسابك.");
        return new Response("OK", { headers: corsHeaders });
      }

      // Check for referral in /start
      const startParam = message.text.split(" ")[1];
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

      // If new user (pending type), show registration
      if (user.user_type === "pending") {
        await showRegistration(message.chat.id, message.from.first_name || "صديقي");
      } else {
        await sendMainMenu(message.chat.id, message.from.first_name || "صديقي", user.user_type);
      }
      return new Response("OK", { headers: corsHeaders });
    }

    // Handle text messages (for KYC/link flow)
    if (message?.text && !message.text.startsWith("/")) {
      const user = await ensureUser(message.from);
      if (user) await handleTextMessage(message.chat.id, message.from, message.text, user);
      return new Response("OK", { headers: corsHeaders });
    }

    // Handle photo messages (for KYC)
    if (message?.photo) {
      const user = await ensureUser(message.from);
      if (user) await handlePhotoMessage(message.chat.id, message.photo, user);
      return new Response("OK", { headers: corsHeaders });
    }

    // Handle callback queries
    if (callback) {
      const chatId = callback.message.chat.id;
      const msgId = callback.message.message_id;
      const data = callback.data;
      const cbUser = await ensureUser(callback.from);

      if (!cbUser || cbUser.is_blocked) {
        await answerCb(callback.id, "⛔ حسابك محظور");
        return new Response("OK", { headers: corsHeaders });
      }

      await answerCb(callback.id);

      // ── Registration ──
      if (data.startsWith("reg_type_")) {
        const type = data.replace("reg_type_", "");
        await setUserType(chatId, msgId, cbUser.id, type);
      }
      else if (data === "skip_link") {
        delete userStates[chatId];
        await editMsg(chatId, msgId, `✅ تم تخطي ربط الحساب.\n\nيمكنك ربطه لاحقاً من القائمة.`, mainMenuKeyboard(cbUser.user_type || "client"));
      }
      else if (data === "start_kyc") {
        userStates[chatId] = { step: "kyc_name", botUserId: cbUser.id };
        await editMsg(chatId, msgId, `📝 <b>بدء التحقق من الهوية</b>\n\nأرسل اسمك الكامل:`);
      }
      // ── Navigation ──
      else if (data === "menu_main") {
        await editMsg(chatId, msgId,
          `🎮 <b>مرحباً ${callback.from.first_name || "صديقي"} في XproBOOST!</b>\n\nاختر من القائمة:`,
          mainMenuKeyboard(cbUser.user_type || "client")
        );
      }
      else if (data === "menu_services") { await showGames(chatId, msgId, "svc_game"); }
      else if (data.startsWith("svc_game_")) { await showServices(chatId, msgId, data.replace("svc_game_", "")); }
      else if (data === "menu_new_order") { await showGames(chatId, msgId, "game_order"); }
      else if (data.startsWith("game_order_")) { await showPackages(chatId, msgId, data.replace("game_order_", "")); }
      else if (data.startsWith("pkg_select_")) { await confirmOrder(chatId, msgId, data.replace("pkg_select_", "")); }
      else if (data.startsWith("order_confirm_")) { await placeOrder(chatId, msgId, data.replace("order_confirm_", ""), cbUser.id); }
      else if (data === "menu_my_orders") { await showMyOrders(chatId, msgId, cbUser.id, cbUser.user_type || "client"); }
      else if (data === "menu_wallet") { await showWallet(chatId, msgId, cbUser.id); }
      else if (data.startsWith("wallet_withdraw_")) {
        await editMsg(chatId, msgId,
          `📤 <b>طلب سحب</b>\n\nلتقديم طلب سحب:\n🌐 https://xproboost.lovable.app/login`,
          backBtn("menu_wallet")
        );
      }
      else if (data.startsWith("wallet_history_")) { await showWithdrawHistory(chatId, msgId, data.replace("wallet_history_", "")); }
      else if (data === "menu_marketplace") { await showMarketplace(chatId, msgId); }
      else if (data.startsWith("mkt_view_")) { await viewMarketplaceAccount(chatId, msgId, data.replace("mkt_view_", "")); }
      else if (data.startsWith("mkt_buy_")) { await confirmBuyAccount(chatId, msgId, data.replace("mkt_buy_", ""), cbUser.id); }
      else if (data === "menu_auctions") { await showAuctions(chatId, msgId); }
      else if (data.startsWith("auc_bid_")) { await showAuctionBid(chatId, msgId, data.replace("auc_bid_", "")); }
      else if (data.startsWith("auc_place_")) {
        const parts = data.replace("auc_place_", "").split("_");
        await placeAuctionBid(chatId, msgId, parts[0], parseInt(parts[1]), cbUser.id);
      }
      else if (data === "menu_achievements") { await showAchievements(chatId, msgId, cbUser.id); }
      else if (data === "menu_disputes") { await showDisputes(chatId, msgId, cbUser.id); }
      else if (data === "menu_help") { showHelp(chatId, msgId); }
      // ── Booster Games ──
      else if (data === "menu_my_games") { await showMyGames(chatId, msgId, cbUser.id); }
      else if (data.startsWith("toggle_game_")) { await toggleBoosterGame(chatId, msgId, cbUser.id, data.replace("toggle_game_", "")); }
      // ── KYC Status ──
      else if (data === "menu_kyc_status") { await showKYCStatus(chatId, msgId, cbUser.id); }
      // ── Referrals ──
      else if (data === "menu_my_referrals") { await showMyReferrals(chatId, msgId, cbUser.id); }
      else if (data === "menu_referral_earnings") { await showReferralEarnings(chatId, msgId, cbUser.id); }

      return new Response("OK", { headers: corsHeaders });
    }

    return new Response("OK", { headers: corsHeaders });
  } catch (err) {
    console.error("Bot error:", err);
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: corsHeaders });
  }
});
