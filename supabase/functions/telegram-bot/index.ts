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

// ─── Ensure user exists ────────────────────────────────
async function ensureUser(from: any) {
  const { data } = await supabase
    .from("bot_users")
    .select("id, is_blocked")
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
    })
    .select("id, is_blocked")
    .single();

  return newUser;
}

// ─── Main Menu ─────────────────────────────────────────
function mainMenuKeyboard() {
  return {
    inline_keyboard: [
      [inlineBtn("🎮 الخدمات والأسعار", "menu_services"), inlineBtn("📦 طلب جديد", "menu_new_order")],
      [inlineBtn("📋 طلباتي", "menu_my_orders"), inlineBtn("💰 محفظتي", "menu_wallet")],
      [inlineBtn("🏪 سوق الحسابات", "menu_marketplace"), inlineBtn("🏆 المزادات", "menu_auctions")],
      [inlineBtn("📊 إنجازاتي", "menu_achievements"), inlineBtn("⚖️ النزاعات", "menu_disputes")],
      [inlineBtn("ℹ️ المساعدة", "menu_help")],
    ],
  };
}

async function sendMainMenu(chatId: number, name: string) {
  await send(
    chatId,
    `🎮 <b>مرحباً ${name} في XproBOOST!</b>\n\n` +
    `أفضل منصة لتعزيز الألعاب وبيع الحسابات.\n` +
    `اختر من القائمة:`,
    mainMenuKeyboard()
  );
}

// ─── Services ──────────────────────────────────────────
async function showGames(chatId: number, msgId: number, action: string) {
  const { data: games } = await supabase
    .from("games")
    .select("id, name")
    .eq("is_active", true)
    .order("name");

  if (!games?.length) {
    return editMsg(chatId, msgId, "❌ لا توجد ألعاب متاحة حالياً.", backBtn("menu_main"));
  }

  const kb = {
    inline_keyboard: [
      ...(games.map(g => [inlineBtn(`🎮 ${g.name}`, `${action}_${g.id}`)]) ),
      [inlineBtn("🔙 القائمة الرئيسية", "menu_main")],
    ],
  };
  await editMsg(chatId, msgId, `<b>اختر اللعبة:</b>`, kb);
}

async function showServices(chatId: number, msgId: number, gameId: string) {
  const { data: services } = await supabase
    .from("services")
    .select("id, name, base_price, pricing_type, unit_label, description")
    .eq("game_id", gameId)
    .eq("is_active", true)
    .order("sort_order");

  const { data: game } = await supabase.from("games").select("name").eq("id", gameId).single();

  if (!services?.length) {
    return editMsg(chatId, msgId, `❌ لا توجد خدمات متاحة لـ ${game?.name || "هذه اللعبة"}.`, backBtn("menu_services"));
  }

  let text = `<b>🎮 خدمات ${game?.name}:</b>\n\n`;
  services.forEach((s, i) => {
    text += `${i + 1}. <b>${s.name}</b>\n`;
    text += `   💲 السعر: $${s.base_price}`;
    if (s.unit_label) text += ` / ${s.unit_label}`;
    text += `\n`;
    if (s.description) text += `   📝 ${s.description}\n`;
    text += `\n`;
  });

  const kb = {
    inline_keyboard: [
      [inlineBtn("📦 طلب من هذه اللعبة", `game_order_${gameId}`)],
      [inlineBtn("🔙 الألعاب", "menu_services"), inlineBtn("🏠 الرئيسية", "menu_main")],
    ],
  };
  await editMsg(chatId, msgId, text, kb);
}

// ─── New Order ─────────────────────────────────────────
async function showPackages(chatId: number, msgId: number, gameId: string) {
  const { data: packages } = await supabase
    .from("packages")
    .select("id, name, price, description")
    .eq("game_id", gameId)
    .eq("is_active", true)
    .order("price");

  const { data: game } = await supabase.from("games").select("name").eq("id", gameId).single();

  if (!packages?.length) {
    return editMsg(chatId, msgId, `❌ لا توجد باقات متاحة لـ ${game?.name}.`, backBtn("menu_new_order"));
  }

  const kb = {
    inline_keyboard: [
      ...packages.map(p => [inlineBtn(`📦 ${p.name} — $${p.price}`, `pkg_select_${p.id}`)]),
      [inlineBtn("🔙 الألعاب", "menu_new_order"), inlineBtn("🏠 الرئيسية", "menu_main")],
    ],
  };
  await editMsg(chatId, msgId, `<b>📦 باقات ${game?.name}:</b>\nاختر الباقة المناسبة:`, kb);
}

async function confirmOrder(chatId: number, msgId: number, packageId: string) {
  const { data: pkg } = await supabase
    .from("packages")
    .select("*, games:game_id(name)")
    .eq("id", packageId)
    .single();

  if (!pkg) return editMsg(chatId, msgId, "❌ الباقة غير موجودة.", backBtn("menu_main"));

  const commission = pkg.price * 0.15;
  const text =
    `<b>🛒 تأكيد الطلب</b>\n\n` +
    `🎮 اللعبة: <b>${pkg.games?.name}</b>\n` +
    `📦 الباقة: <b>${pkg.name}</b>\n` +
    `💲 السعر: <b>$${pkg.price}</b>\n` +
    (pkg.description ? `📝 ${pkg.description}\n` : "") +
    `\n⚠️ هل تؤكد الطلب؟`;

  const kb = {
    inline_keyboard: [
      [inlineBtn("✅ تأكيد الطلب", `order_confirm_${packageId}`), inlineBtn("❌ إلغاء", "menu_main")],
    ],
  };
  await editMsg(chatId, msgId, text, kb);
}

async function placeOrder(chatId: number, msgId: number, packageId: string, botUserId: string) {
  const { data: pkg } = await supabase
    .from("packages")
    .select("*, games:game_id(name)")
    .eq("id", packageId)
    .single();

  if (!pkg) return editMsg(chatId, msgId, "❌ خطأ في الباقة.", backBtn("menu_main"));

  const commission = pkg.price * 0.15;
  const { data: order, error } = await supabase
    .from("orders")
    .insert({
      bot_user_id: botUserId,
      package_id: packageId,
      service_id: null,
      status: "new",
      base_amount: pkg.price,
      final_price: pkg.price,
      commission_rate: 15,
      commission_amount: commission,
      booster_profit: pkg.price - commission,
    })
    .select("id")
    .single();

  if (error) {
    return editMsg(chatId, msgId, `❌ حدث خطأ: ${error.message}`, backBtn("menu_main"));
  }

  await editMsg(
    chatId,
    msgId,
    `✅ <b>تم إنشاء الطلب بنجاح!</b>\n\n` +
    `🎮 ${pkg.games?.name} — ${pkg.name}\n` +
    `💲 $${pkg.price}\n` +
    `📋 رقم الطلب: <code>${order!.id.slice(0, 8)}</code>\n\n` +
    `سيتم تعيين معزز لطلبك قريباً.`,
    { inline_keyboard: [[inlineBtn("📋 طلباتي", "menu_my_orders"), inlineBtn("🏠 الرئيسية", "menu_main")]] }
  );
}

// ─── My Orders ─────────────────────────────────────────
async function showMyOrders(chatId: number, msgId: number, botUserId: string) {
  const { data: orders } = await supabase
    .from("orders")
    .select("id, status, final_price, created_at, packages(name, games:game_id(name))")
    .eq("bot_user_id", botUserId)
    .order("created_at", { ascending: false })
    .limit(10);

  if (!orders?.length) {
    return editMsg(chatId, msgId, "📋 لا توجد لديك طلبات بعد.", backBtn("menu_main"));
  }

  const statusEmoji: Record<string, string> = {
    new: "🆕", in_progress: "⏳", completed: "✅", cancelled: "❌",
  };
  const statusLabel: Record<string, string> = {
    new: "جديد", in_progress: "قيد التنفيذ", completed: "مكتمل", cancelled: "ملغي",
  };

  let text = `<b>📋 طلباتي (آخر 10):</b>\n\n`;
  orders.forEach((o, i) => {
    const emoji = statusEmoji[o.status] || "📦";
    text += `${i + 1}. ${emoji} <b>${o.packages?.name || "باقة"}</b>\n`;
    text += `   🎮 ${o.packages?.games?.name || "-"} | 💲 $${o.final_price}\n`;
    text += `   📌 ${statusLabel[o.status] || o.status} | ${new Date(o.created_at).toLocaleDateString("ar")}\n\n`;
  });

  const kb = {
    inline_keyboard: [
      [inlineBtn("📦 طلب جديد", "menu_new_order")],
      [inlineBtn("🏠 الرئيسية", "menu_main")],
    ],
  };
  await editMsg(chatId, msgId, text, kb);
}

// ─── Wallet ────────────────────────────────────────────
async function showWallet(chatId: number, msgId: number, botUserId: string) {
  const { data: wallet } = await supabase
    .from("wallets")
    .select("*")
    .eq("bot_user_id", botUserId)
    .single();

  if (!wallet) {
    return editMsg(
      chatId, msgId,
      "💰 <b>محفظتك</b>\n\nلا توجد محفظة مرتبطة بحسابك بعد.\nستُنشأ تلقائياً عند أول أرباح.",
      backBtn("menu_main")
    );
  }

  const text =
    `💰 <b>محفظتي</b>\n\n` +
    `💵 الرصيد الحالي: <b>$${wallet.balance}</b>\n` +
    `📈 إجمالي الأرباح: <b>$${wallet.total_earned}</b>\n` +
    `📤 تم سحبها: <b>$${wallet.total_withdrawn}</b>\n` +
    `⏳ معلّق: <b>$${wallet.pending_withdrawal}</b>`;

  const kb = {
    inline_keyboard: [
      [inlineBtn("📤 طلب سحب", `wallet_withdraw_${wallet.id}`)],
      [inlineBtn("📜 سجل السحوبات", `wallet_history_${botUserId}`)],
      [inlineBtn("🏠 الرئيسية", "menu_main")],
    ],
  };
  await editMsg(chatId, msgId, text, kb);
}

async function showWithdrawHistory(chatId: number, msgId: number, botUserId: string) {
  const { data: requests } = await supabase
    .from("withdraw_requests")
    .select("amount, status, payment_method, created_at")
    .eq("bot_user_id", botUserId)
    .order("created_at", { ascending: false })
    .limit(10);

  if (!requests?.length) {
    return editMsg(chatId, msgId, "📜 لا توجد طلبات سحب سابقة.", backBtn("menu_wallet"));
  }

  const st: Record<string, string> = { pending: "⏳ قيد المراجعة", approved: "✅ مقبول", rejected: "❌ مرفوض" };
  let text = `<b>📜 سجل طلبات السحب:</b>\n\n`;
  requests.forEach((r, i) => {
    text += `${i + 1}. $${r.amount} — ${r.payment_method || "-"}\n`;
    text += `   ${st[r.status] || r.status} | ${new Date(r.created_at).toLocaleDateString("ar")}\n\n`;
  });

  await editMsg(chatId, msgId, text, backBtn("menu_wallet"));
}

// ─── Marketplace ───────────────────────────────────────
async function showMarketplace(chatId: number, msgId: number) {
  const { data: accounts } = await supabase
    .from("marketplace_accounts")
    .select("id, title, price, game_id, games:game_id(name), is_featured")
    .eq("status", "approved")
    .order("is_featured", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(10);

  if (!accounts?.length) {
    return editMsg(chatId, msgId, "🏪 <b>سوق الحسابات</b>\n\nلا توجد حسابات معروضة حالياً.", backBtn("menu_main"));
  }

  let text = `🏪 <b>سوق الحسابات</b>\n\n`;
  const btns: any[] = [];
  accounts.forEach((a, i) => {
    const featured = a.is_featured ? "⭐ " : "";
    text += `${i + 1}. ${featured}<b>${a.title}</b>\n`;
    text += `   🎮 ${a.games?.name || "-"} | 💲 $${a.price}\n\n`;
    btns.push([inlineBtn(`👁️ ${a.title.slice(0, 25)}`, `mkt_view_${a.id}`)]);
  });

  btns.push([inlineBtn("🏠 الرئيسية", "menu_main")]);
  await editMsg(chatId, msgId, text, { inline_keyboard: btns });
}

async function viewMarketplaceAccount(chatId: number, msgId: number, accountId: string) {
  const { data: acc } = await supabase
    .from("marketplace_accounts")
    .select("*, games:game_id(name)")
    .eq("id", accountId)
    .single();

  if (!acc) return editMsg(chatId, msgId, "❌ الحساب غير موجود.", backBtn("menu_marketplace"));

  const text =
    `🏪 <b>${acc.title}</b>\n\n` +
    `🎮 اللعبة: ${acc.games?.name}\n` +
    `💲 السعر: <b>$${acc.price}</b>\n` +
    (acc.description ? `📝 ${acc.description}\n` : "") +
    (acc.is_featured ? `⭐ حساب مميز\n` : "");

  const kb = {
    inline_keyboard: [
      [inlineBtn("🛒 شراء هذا الحساب", `mkt_buy_${accountId}`)],
      [inlineBtn("🔙 السوق", "menu_marketplace"), inlineBtn("🏠 الرئيسية", "menu_main")],
    ],
  };
  await editMsg(chatId, msgId, text, kb);
}

async function confirmBuyAccount(chatId: number, msgId: number, accountId: string, botUserId: string) {
  const { data: acc } = await supabase
    .from("marketplace_accounts")
    .select("title, price, seller_bot_user_id")
    .eq("id", accountId)
    .eq("status", "approved")
    .single();

  if (!acc) return editMsg(chatId, msgId, "❌ الحساب غير متاح.", backBtn("menu_marketplace"));

  // Create escrow transaction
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

  // Mark as sold
  await supabase.from("marketplace_accounts").update({ status: "sold", buyer_bot_user_id: botUserId }).eq("id", accountId);

  await editMsg(
    chatId, msgId,
    `✅ <b>تمت عملية الشراء!</b>\n\n` +
    `📦 ${acc.title}\n💲 $${acc.price}\n\n` +
    `تم حجز المبلغ في نظام الضمان. سيتم تسليم الحساب قريباً.`,
    { inline_keyboard: [[inlineBtn("🏪 السوق", "menu_marketplace"), inlineBtn("🏠 الرئيسية", "menu_main")]] }
  );
}

// ─── Auctions ──────────────────────────────────────────
async function showAuctions(chatId: number, msgId: number) {
  const { data: auctions } = await supabase
    .from("auctions")
    .select("id, min_bid, current_bid, ends_at, status, type, orders:order_id(packages(name, games:game_id(name)))")
    .eq("status", "active")
    .order("ends_at")
    .limit(10);

  if (!auctions?.length) {
    return editMsg(chatId, msgId, "🏆 <b>المزادات</b>\n\nلا توجد مزادات نشطة حالياً.", backBtn("menu_main"));
  }

  let text = `🏆 <b>المزادات النشطة:</b>\n\n`;
  const btns: any[] = [];
  auctions.forEach((a, i) => {
    const orderName = a.orders?.packages?.name || "طلب";
    const gameName = a.orders?.packages?.games?.name || "";
    const remaining = Math.max(0, Math.floor((new Date(a.ends_at).getTime() - Date.now()) / 3600000));
    text += `${i + 1}. <b>${orderName}</b> ${gameName ? `(${gameName})` : ""}\n`;
    text += `   💰 الحد الأدنى: $${a.min_bid} | المزايدة الحالية: $${a.current_bid || 0}\n`;
    text += `   ⏰ متبقي: ${remaining} ساعة\n\n`;
    btns.push([inlineBtn(`🏆 مزايدة — ${orderName.slice(0, 20)}`, `auc_bid_${a.id}`)]);
  });

  btns.push([inlineBtn("🏠 الرئيسية", "menu_main")]);
  await editMsg(chatId, msgId, text, { inline_keyboard: btns });
}

async function showAuctionBid(chatId: number, msgId: number, auctionId: string) {
  const { data: auction } = await supabase
    .from("auctions")
    .select("*, orders:order_id(packages(name, games:game_id(name)))")
    .eq("id", auctionId)
    .single();

  if (!auction || auction.status !== "active") {
    return editMsg(chatId, msgId, "❌ هذا المزاد غير متاح.", backBtn("menu_auctions"));
  }

  const minNext = (auction.current_bid || auction.min_bid) + 1;
  const text =
    `🏆 <b>مزايدة</b>\n\n` +
    `📦 ${auction.orders?.packages?.name || "طلب"}\n` +
    `🎮 ${auction.orders?.packages?.games?.name || ""}\n` +
    `💰 المزايدة الحالية: $${auction.current_bid || 0}\n` +
    `📌 الحد الأدنى للمزايدة التالية: $${minNext}\n\n` +
    `لتقديم مزايدة، أرسل المبلغ كرقم (مثال: <code>${minNext}</code>)`;

  // Store state for next message
  await editMsg(chatId, msgId, text, {
    inline_keyboard: [
      [inlineBtn(`💰 مزايدة بـ $${minNext}`, `auc_place_${auctionId}_${minNext}`)],
      [inlineBtn(`💰 مزايدة بـ $${minNext + 5}`, `auc_place_${auctionId}_${minNext + 5}`)],
      [inlineBtn("🔙 المزادات", "menu_auctions"), inlineBtn("🏠 الرئيسية", "menu_main")],
    ],
  });
}

async function placeAuctionBid(chatId: number, msgId: number, auctionId: string, amount: number, botUserId: string) {
  const { data: auction } = await supabase.from("auctions").select("current_bid, min_bid, status").eq("id", auctionId).single();
  if (!auction || auction.status !== "active") {
    return editMsg(chatId, msgId, "❌ المزاد غير متاح.", backBtn("menu_auctions"));
  }

  const minBid = (auction.current_bid || auction.min_bid) + 1;
  if (amount < minBid) {
    return editMsg(chatId, msgId, `❌ المبلغ أقل من الحد الأدنى ($${minBid}).`, backBtn("menu_auctions"));
  }

  const { error } = await supabase.from("auction_bids").insert({
    auction_id: auctionId,
    booster_bot_user_id: botUserId,
    bid_amount: amount,
  });
  if (error) return editMsg(chatId, msgId, `❌ خطأ: ${error.message}`, backBtn("menu_auctions"));

  await supabase.from("auctions").update({ current_bid: amount, winning_booster_id: botUserId }).eq("id", auctionId);

  await editMsg(
    chatId, msgId,
    `✅ <b>تم تقديم مزايدتك بنجاح!</b>\n💰 المبلغ: $${amount}\n\nستُعلم بالنتيجة عند انتهاء المزاد.`,
    { inline_keyboard: [[inlineBtn("🏆 المزادات", "menu_auctions"), inlineBtn("🏠 الرئيسية", "menu_main")]] }
  );
}

// ─── Achievements ──────────────────────────────────────
async function showAchievements(chatId: number, msgId: number, botUserId: string) {
  const { data: gam } = await supabase
    .from("booster_gamification")
    .select("*")
    .eq("bot_user_id", botUserId)
    .single();

  if (!gam) {
    return editMsg(chatId, msgId, "📊 <b>إنجازاتي</b>\n\nلا توجد بيانات إنجازات بعد. أكمل طلبات لكسب XP!", backBtn("menu_main"));
  }

  const badges: Record<string, string> = { bronze: "🥉 برونزي", silver: "🥈 فضي", gold: "🥇 ذهبي", diamond: "💎 ماسي" };
  const xpNeeded = gam.level * 500;
  const bar = "█".repeat(Math.floor((gam.xp / xpNeeded) * 10)) + "░".repeat(10 - Math.floor((gam.xp / xpNeeded) * 10));

  const text =
    `📊 <b>إنجازاتي</b>\n\n` +
    `${badges[gam.badge] || "🥉"} الشارة: <b>${badges[gam.badge] || gam.badge}</b>\n` +
    `📈 المستوى: <b>${gam.level}</b>\n` +
    `⭐ XP: <b>${gam.xp}/${xpNeeded}</b>\n` +
    `[${bar}]\n\n` +
    `🔥 أيام متتالية: <b>${gam.streak_days}</b>\n` +
    `📦 طلبات مكتملة: <b>${gam.total_orders_completed}</b>\n` +
    `💰 إجمالي الأرباح: <b>$${gam.total_earnings}</b>\n` +
    `📅 XP الشهر: <b>${gam.monthly_xp}</b>`;

  await editMsg(chatId, msgId, text, backBtn("menu_main"));
}

// ─── Disputes ──────────────────────────────────────────
async function showDisputes(chatId: number, msgId: number, botUserId: string) {
  const { data: disputes } = await supabase
    .from("disputes")
    .select("id, reason, status, created_at")
    .eq("reporter_bot_user_id", botUserId)
    .order("created_at", { ascending: false })
    .limit(5);

  if (!disputes?.length) {
    return editMsg(chatId, msgId, "⚖️ <b>النزاعات</b>\n\nلا توجد نزاعات مسجلة.", backBtn("menu_main"));
  }

  const st: Record<string, string> = { open: "🟡 مفتوح", resolved: "✅ محلول", rejected: "❌ مرفوض" };
  let text = `⚖️ <b>نزاعاتي:</b>\n\n`;
  disputes.forEach((d, i) => {
    text += `${i + 1}. ${st[d.status] || d.status}\n`;
    text += `   📝 ${d.reason.slice(0, 60)}\n`;
    text += `   📅 ${new Date(d.created_at).toLocaleDateString("ar")}\n\n`;
  });

  await editMsg(chatId, msgId, text, backBtn("menu_main"));
}

// ─── Help ──────────────────────────────────────────────
function showHelp(chatId: number, msgId: number) {
  const text =
    `ℹ️ <b>المساعدة — XproBOOST</b>\n\n` +
    `🎮 <b>الخدمات</b> — استعرض الألعاب والأسعار\n` +
    `📦 <b>طلب جديد</b> — اختر لعبة وباقة واطلب\n` +
    `📋 <b>طلباتي</b> — تتبع حالة طلباتك\n` +
    `💰 <b>محفظتي</b> — إدارة الأرباح والسحب\n` +
    `🏪 <b>سوق الحسابات</b> — بيع وشراء حسابات\n` +
    `🏆 <b>المزادات</b> — مزايدة على طلبات VIP\n` +
    `📊 <b>إنجازاتي</b> — مستواك ونقاط XP\n` +
    `⚖️ <b>النزاعات</b> — تقديم ومتابعة النزاعات\n\n` +
    `📞 للتواصل مع الإدارة: @XproBOOST_Support`;

  return editMsg(chatId, msgId, text, backBtn("menu_main"));
}

// ─── Utility ───────────────────────────────────────────
function backBtn(target: string) {
  return { inline_keyboard: [[inlineBtn("🔙 رجوع", target)]] };
}

// ─── Notify (for admin broadcasts) ─────────────────────
async function handleNotify(body: any) {
  const { telegram_id, message } = body;
  if (telegram_id && message) {
    await send(telegram_id, message);
    return new Response(JSON.stringify({ ok: true }), { headers: corsHeaders });
  }
  return new Response(JSON.stringify({ error: "Missing params" }), { status: 400, headers: corsHeaders });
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
        await send(message.chat.id, "⛔ تم حظر حسابك. تواصل مع الإدارة.");
        return new Response("OK", { headers: corsHeaders });
      }
      await sendMainMenu(message.chat.id, message.from.first_name || "صديقي");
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

      // ── Navigation ──
      if (data === "menu_main") {
        await editMsg(chatId, msgId,
          `🎮 <b>مرحباً ${callback.from.first_name || "صديقي"} في XproBOOST!</b>\n\nاختر من القائمة:`,
          mainMenuKeyboard()
        );
      }
      else if (data === "menu_services") {
        await showGames(chatId, msgId, "svc_game");
      }
      else if (data.startsWith("svc_game_")) {
        await showServices(chatId, msgId, data.replace("svc_game_", ""));
      }
      else if (data === "menu_new_order") {
        await showGames(chatId, msgId, "game_order");
      }
      else if (data.startsWith("game_order_")) {
        await showPackages(chatId, msgId, data.replace("game_order_", ""));
      }
      else if (data.startsWith("pkg_select_")) {
        await confirmOrder(chatId, msgId, data.replace("pkg_select_", ""));
      }
      else if (data.startsWith("order_confirm_")) {
        await placeOrder(chatId, msgId, data.replace("order_confirm_", ""), cbUser.id);
      }
      else if (data === "menu_my_orders") {
        await showMyOrders(chatId, msgId, cbUser.id);
      }
      else if (data === "menu_wallet") {
        await showWallet(chatId, msgId, cbUser.id);
      }
      else if (data.startsWith("wallet_withdraw_")) {
        await editMsg(chatId, msgId,
          `📤 <b>طلب سحب</b>\n\nلتقديم طلب سحب، يرجى استخدام لوحة التحكم على الموقع:\n🌐 https://xproboost.lovable.app/login\n\nأو تواصل مع الإدارة.`,
          backBtn("menu_wallet")
        );
      }
      else if (data.startsWith("wallet_history_")) {
        await showWithdrawHistory(chatId, msgId, data.replace("wallet_history_", ""));
      }
      else if (data === "menu_marketplace") {
        await showMarketplace(chatId, msgId);
      }
      else if (data.startsWith("mkt_view_")) {
        await viewMarketplaceAccount(chatId, msgId, data.replace("mkt_view_", ""));
      }
      else if (data.startsWith("mkt_buy_")) {
        await confirmBuyAccount(chatId, msgId, data.replace("mkt_buy_", ""), cbUser.id);
      }
      else if (data === "menu_auctions") {
        await showAuctions(chatId, msgId);
      }
      else if (data.startsWith("auc_bid_")) {
        await showAuctionBid(chatId, msgId, data.replace("auc_bid_", ""));
      }
      else if (data.startsWith("auc_place_")) {
        const parts = data.replace("auc_place_", "").split("_");
        const aucId = parts[0];
        const amount = parseInt(parts[1]);
        await placeAuctionBid(chatId, msgId, aucId, amount, cbUser.id);
      }
      else if (data === "menu_achievements") {
        await showAchievements(chatId, msgId, cbUser.id);
      }
      else if (data === "menu_disputes") {
        await showDisputes(chatId, msgId, cbUser.id);
      }
      else if (data === "menu_help") {
        await showHelp(chatId, msgId);
      }

      return new Response("OK", { headers: corsHeaders });
    }

    return new Response("OK", { headers: corsHeaders });
  } catch (err) {
    console.error("Bot error:", err);
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: corsHeaders });
  }
});
