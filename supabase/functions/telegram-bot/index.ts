import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  const BOT_TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN")!;
  const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
  const SUPABASE_SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_KEY);

  const json = (data: any, status = 200) =>
    new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  const send = async (method: string, body: any) => {
    const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const result = await res.json();
    if (!result.ok) console.error(`Telegram API error [${method}]:`, JSON.stringify(result));
    return result;
  };

  const reply = (chatId: number, text: string, extra?: any) =>
    send("sendMessage", { chat_id: chatId, text, parse_mode: "HTML", ...extra });

  const editMsg = (chatId: number, messageId: number, text: string, extra?: any) =>
    send("editMessageText", { chat_id: chatId, message_id: messageId, text, parse_mode: "HTML", ...extra });

  const getUserId = async (telegramId: number) => {
    const { data } = await supabase.from("bot_users").select("id").eq("telegram_id", telegramId).single();
    return data?.id;
  };

  const statusEmoji: Record<string, string> = { new: "🆕", in_progress: "⏳", completed: "✅", cancelled: "❌" };
  const statusAr: Record<string, string> = { new: "جديد", in_progress: "قيد التنفيذ", completed: "مكتمل", cancelled: "ملغي" };

  // ─── Main Menu Keyboard ───
  const mainMenu = {
    reply_markup: {
      inline_keyboard: [
        [{ text: "🎮 الباقات", callback_data: "menu_boost" }, { text: "💰 الأسعار", callback_data: "menu_prices" }],
        [{ text: "🧮 حاسبة التكلفة", callback_data: "menu_calc" }, { text: "🛒 طلب جديد", callback_data: "menu_order" }],
        [{ text: "📦 طلباتي", callback_data: "menu_status" }, { text: "❌ إلغاء طلب", callback_data: "menu_cancel" }],
        [{ text: "💵 الرصيد", callback_data: "menu_balance" }, { text: "✅ المكتملة", callback_data: "menu_completed" }],
        [{ text: "📊 إحصائياتي", callback_data: "menu_stats" }, { text: "👤 ملفي", callback_data: "menu_profile" }],
        [{ text: "🏪 سوق الحسابات", callback_data: "menu_marketplace" }, { text: "📤 بيع حساب", callback_data: "menu_sell" }],
        [{ text: "🔨 المزادات", callback_data: "menu_bid" }, { text: "⚠️ نزاع", callback_data: "menu_dispute" }],
        [{ text: "🌐 الموقع الرسمي", url: "https://xproboost.lovable.app" }, { text: "🆘 المساعدة", callback_data: "menu_help" }],
      ],
    },
  };

  const backButton = [{ text: "🔙 القائمة الرئيسية", callback_data: "menu_main" }];

  try {
    const body = await req.json();

    // ─── Dashboard Actions ───
    if (body.action === "notify") {
      await reply(body.telegram_id, body.message);
      return json({ ok: true });
    }

    if (body.action === "broadcast") {
      const { data: users } = await supabase.from("bot_users").select("telegram_id").eq("is_blocked", false);
      const total = users?.length || 0;
      let sent = 0;
      const { data: broadcast } = await supabase.from("broadcasts").insert({ message: body.message, total_count: total, status: "sending" }).select().single();
      for (const user of users || []) {
        try { await reply(user.telegram_id, body.message); sent++; } catch (_) {}
      }
      if (broadcast) await supabase.from("broadcasts").update({ sent_count: sent, status: "completed" }).eq("id", broadcast.id);
      return json({ ok: true, sent, total });
    }

    if (body.action === "set-webhook") {
      const result = await send("setWebhook", { url: `${SUPABASE_URL}/functions/v1/telegram-bot` });
      return json(result);
    }

    // ─── Telegram Webhook ───
    const message = body.message;
    const callback = body.callback_query;

    // ═══════════════════════════════════════
    // Handle text messages (only /start needed)
    // ═══════════════════════════════════════
    if (message) {
      const chatId = message.chat.id;
      const text = (message.text || "").trim();
      const from = message.from;

      // Upsert user
      await supabase.from("bot_users").upsert({
        telegram_id: chatId,
        username: from.username || null,
        first_name: from.first_name || null,
        last_name: from.last_name || null,
      }, { onConflict: "telegram_id" });

      // Block check
      const { data: botUser } = await supabase.from("bot_users").select("is_blocked").eq("telegram_id", chatId).single();
      if (botUser?.is_blocked) return json({ ok: true });

      // /sell_submit handling (requires typed text)
      if (text.startsWith("/sell_submit ")) {
        const userId = await getUserId(chatId);
        if (!userId) { await reply(chatId, "❌ لم يتم العثور على حسابك"); return json({ ok: true }); }
        const parts = text.replace("/sell_submit ", "").split("|").map((p: string) => p.trim());
        if (parts.length < 3) {
          await reply(chatId, "❌ التنسيق: <code>/sell_submit اللعبة | العنوان | السعر | الوصف</code>");
          return json({ ok: true });
        }
        const [gameName, title, priceStr, desc] = parts;
        const price = parseFloat(priceStr);
        if (isNaN(price) || price <= 0) { await reply(chatId, "❌ السعر غير صالح"); return json({ ok: true }); }
        const { data: game } = await supabase.from("games").select("id").ilike("name", `%${gameName}%`).single();
        if (!game) { await reply(chatId, "❌ لم يتم العثور على اللعبة"); return json({ ok: true }); }
        await supabase.from("marketplace_accounts").insert({
          seller_bot_user_id: userId, game_id: game.id, title, price, description: desc || null, status: "pending_review",
        });
        await reply(chatId, `✅ <b>تم إرسال حسابك للمراجعة!</b>\n📦 ${title}\n💵 $${price}`, {
          reply_markup: { inline_keyboard: [backButton] },
        });
        return json({ ok: true });
      }

      // /place_bid handling (requires typed text)
      if (text.startsWith("/place_bid ")) {
        const userId = await getUserId(chatId);
        if (!userId) { await reply(chatId, "❌ لم يتم العثور على حسابك"); return json({ ok: true }); }
        const parts = text.replace("/place_bid ", "").split(" ");
        if (parts.length < 2) { await reply(chatId, "❌ التنسيق: <code>/place_bid [المعرف] [المبلغ]</code>"); return json({ ok: true }); }
        const bidAmount = parseFloat(parts[1]);
        if (isNaN(bidAmount) || bidAmount <= 0) { await reply(chatId, "❌ المبلغ غير صالح"); return json({ ok: true }); }
        const { data: auctions } = await supabase.from("auctions").select("id, min_bid, current_bid, status, ends_at").eq("status", "active");
        const auction = auctions?.find(a => a.id.startsWith(parts[0]));
        if (!auction) { await reply(chatId, "❌ المزاد غير موجود أو منتهي"); return json({ ok: true }); }
        if (new Date(auction.ends_at).getTime() < Date.now()) { await reply(chatId, "❌ انتهى وقت المزاد"); return json({ ok: true }); }
        const minReq = auction.current_bid ? Number(auction.current_bid) + 1 : Number(auction.min_bid);
        if (bidAmount < minReq) { await reply(chatId, `❌ الحد الأدنى $${minReq}`); return json({ ok: true }); }
        await supabase.from("auction_bids").insert({ auction_id: auction.id, booster_bot_user_id: userId, bid_amount: bidAmount });
        await supabase.from("auctions").update({ current_bid: bidAmount }).eq("id", auction.id);
        await reply(chatId, `✅ <b>تم تقديم عرضك!</b>\n💵 المبلغ: <b>$${bidAmount}</b>`, {
          reply_markup: { inline_keyboard: [[{ text: "🔨 عودة للمزادات", callback_data: "menu_bid" }], backButton] },
        });
        return json({ ok: true });
      }

      // /submit_dispute handling (requires typed text)
      if (text.startsWith("/submit_dispute ")) {
        const userId = await getUserId(chatId);
        if (!userId) { await reply(chatId, "❌ لم يتم العثور على حسابك"); return json({ ok: true }); }
        const rest = text.replace("/submit_dispute ", "");
        const spaceIdx = rest.indexOf(" ");
        if (spaceIdx === -1) { await reply(chatId, "❌ يرجى كتابة سبب النزاع"); return json({ ok: true }); }
        const orderPrefix = rest.substring(0, spaceIdx);
        const reason = rest.substring(spaceIdx + 1).trim();
        if (!reason) { await reply(chatId, "❌ يرجى كتابة سبب النزاع"); return json({ ok: true }); }
        const { data: orders } = await supabase.from("orders").select("id").eq("bot_user_id", userId);
        const order = orders?.find(o => o.id.startsWith(orderPrefix));
        if (!order) { await reply(chatId, "❌ لم يتم العثور على الطلب"); return json({ ok: true }); }
        const { data: existing } = await supabase.from("disputes").select("id").eq("order_id", order.id).eq("status", "open");
        if (existing?.length) { await reply(chatId, "⚠️ يوجد نزاع مفتوح بالفعل"); return json({ ok: true }); }
        await supabase.from("disputes").insert({ order_id: order.id, reporter_bot_user_id: userId, reason });
        await reply(chatId, `✅ <b>تم تقديم النزاع!</b>\n📋 السبب: ${reason}\nسيتم مراجعته من الإدارة.`, {
          reply_markup: { inline_keyboard: [backButton] },
        });
        return json({ ok: true });
      }

      // For /start or any other message → show main menu
      await reply(chatId, [
        "🎮 <b>مرحباً بك في Xpro BOOST!</b>",
        "",
        "نقدم أفضل خدمات تعزيز الألعاب 🚀",
        "",
        "🌐 <a href=\"https://xproboost.lovable.app\">زُر موقعنا الرسمي</a>",
        "",
        "اختر من القائمة أدناه:",
      ].join("\n"), mainMenu);
    }

    // ═══════════════════════════════════════
    // Handle Callback Queries (ALL navigation)
    // ═══════════════════════════════════════
    if (callback) {
      const chatId = callback.message.chat.id;
      const msgId = callback.message.message_id;
      const data = callback.data;
      await send("answerCallbackQuery", { callback_query_id: callback.id });

      // ─── Main Menu ───
      if (data === "menu_main") {
        await editMsg(chatId, msgId, [
          "🎮 <b>Xpro BOOST</b>",
          "",
          "🌐 <a href=\"https://xproboost.lovable.app\">زُر موقعنا الرسمي</a>",
          "",
          "اختر من القائمة أدناه:",
        ].join("\n"), mainMenu);
      }

      // ─── Boost: Show Games ───
      if (data === "menu_boost") {
        const { data: games } = await supabase.from("games").select("id, name").eq("is_active", true);
        if (!games?.length) {
          await editMsg(chatId, msgId, "❌ لا توجد ألعاب متاحة حالياً", { reply_markup: { inline_keyboard: [backButton] } });
        } else {
          await editMsg(chatId, msgId, "🎮 <b>اختر اللعبة لعرض الباقات:</b>", {
            reply_markup: {
              inline_keyboard: [
                ...games.map((g) => [{ text: `🎮 ${g.name}`, callback_data: `game_${g.id}` }]),
                backButton,
              ],
            },
          });
        }
      }

      if (data.startsWith("game_")) {
        const gameId = data.replace("game_", "");
        const { data: packages } = await supabase.from("packages").select("id, name, price, description").eq("game_id", gameId).eq("is_active", true);
        if (!packages?.length) {
          await editMsg(chatId, msgId, "❌ لا توجد باقات متاحة لهذه اللعبة", { reply_markup: { inline_keyboard: [[{ text: "🔙 الألعاب", callback_data: "menu_boost" }], backButton] } });
        } else {
          let msg = "📦 <b>الباقات المتاحة:</b>\n\n";
          packages.forEach((p) => { msg += `• <b>${p.name}</b> - $${p.price}\n  ${p.description || ""}\n\n`; });
          await editMsg(chatId, msgId, msg, {
            reply_markup: { inline_keyboard: [[{ text: "🔙 الألعاب", callback_data: "menu_boost" }], backButton] },
          });
        }
      }

      // ─── Prices ───
      if (data === "menu_prices") {
        const { data: games } = await supabase.from("games").select("id, name").eq("is_active", true);
        if (!games?.length) {
          await editMsg(chatId, msgId, "❌ لا توجد ألعاب متاحة حالياً", { reply_markup: { inline_keyboard: [backButton] } });
        } else {
          await editMsg(chatId, msgId, "💰 <b>اختر اللعبة لعرض الأسعار:</b>", {
            reply_markup: {
              inline_keyboard: [
                ...games.map((g) => [{ text: `💰 ${g.name}`, callback_data: `prices_${g.id}` }]),
                backButton,
              ],
            },
          });
        }
      }

      if (data.startsWith("prices_")) {
        const gameId = data.replace("prices_", "");
        const { data: services } = await supabase.from("services").select("name, service_type, pricing_type, base_price, min_price, max_price, unit_label").eq("game_id", gameId).eq("is_active", true).order("sort_order");
        const { data: game } = await supabase.from("games").select("name").eq("id", gameId).single();
        if (!services?.length) {
          await editMsg(chatId, msgId, "❌ لا توجد خدمات متاحة", { reply_markup: { inline_keyboard: [[{ text: "🔙 الأسعار", callback_data: "menu_prices" }], backButton] } });
        } else {
          const types: Record<string, string> = { rank_boost: "🏆", trophy_push: "🏅", coaching: "🎓", accounts: "🛒", resource_farming: "⛏", challenge: "🏆", event: "🎪" };
          let msg = `💰 <b>أسعار ${game?.name}:</b>\n\n`;
          services.forEach((s) => {
            const icon = types[s.service_type] || "📦";
            if (s.pricing_type === "range") msg += `${icon} <b>${s.name}</b>: $${s.min_price} – $${s.max_price}\n`;
            else if (s.pricing_type === "perUnit") msg += `${icon} <b>${s.name}</b>: $${s.base_price} / ${s.unit_label || "وحدة"}\n`;
            else msg += `${icon} <b>${s.name}</b>: $${s.base_price}\n`;
          });
          const { data: mods } = await supabase.from("dynamic_modifiers").select("name_ar, name, percentage_increase").eq("is_active", true);
          if (mods?.length) {
            msg += "\n⚡ <b>إضافات:</b>\n";
            mods.forEach((m) => { msg += `• ${m.name_ar || m.name}: +${m.percentage_increase}%\n`; });
          }
          await editMsg(chatId, msgId, msg, { reply_markup: { inline_keyboard: [[{ text: "🔙 الأسعار", callback_data: "menu_prices" }], backButton] } });
        }
      }

      // ─── Calculator ───
      if (data === "menu_calc") {
        const { data: games } = await supabase.from("games").select("id, name").eq("is_active", true);
        if (!games?.length) {
          await editMsg(chatId, msgId, "❌ لا توجد ألعاب متاحة", { reply_markup: { inline_keyboard: [backButton] } });
        } else {
          await editMsg(chatId, msgId, "🧮 <b>حاسبة الأسعار</b>\nاختر اللعبة:", {
            reply_markup: {
              inline_keyboard: [
                ...games.map((g) => [{ text: `🧮 ${g.name}`, callback_data: `calc_game_${g.id}` }]),
                backButton,
              ],
            },
          });
        }
      }

      if (data.startsWith("calc_game_")) {
        const gameId = data.replace("calc_game_", "");
        const { data: services } = await supabase.from("services").select("id, name, base_price, unit_label").eq("game_id", gameId).eq("is_active", true).eq("is_dynamic", true).order("sort_order");
        if (!services?.length) {
          await editMsg(chatId, msgId, "❌ لا توجد خدمات قابلة للحساب", { reply_markup: { inline_keyboard: [[{ text: "🔙 الحاسبة", callback_data: "menu_calc" }], backButton] } });
        } else {
          await editMsg(chatId, msgId, "🧮 <b>اختر الخدمة:</b>", {
            reply_markup: {
              inline_keyboard: [
                ...services.map((s) => [{ text: `📦 ${s.name} ($${s.base_price})`, callback_data: `calc_svc_${s.id}` }]),
                [{ text: "🔙 الحاسبة", callback_data: "menu_calc" }],
                backButton,
              ],
            },
          });
        }
      }

      if (data.startsWith("calc_svc_")) {
        const serviceId = data.replace("calc_svc_", "");
        const { data: service } = await supabase.from("services").select("*").eq("id", serviceId).single();
        const { data: mods } = await supabase.from("dynamic_modifiers").select("*").eq("is_active", true);
        if (service) {
          const { data: game } = await supabase.from("games").select("name").eq("id", service.game_id).single();
          let msg = `🧮 <b>حاسبة: ${service.name}</b>\n🎮 ${game?.name || ""}\n\n`;
          msg += `💵 السعر الأساسي: $${service.base_price} / ${service.unit_label || "وحدة"}\n`;
          msg += `📊 معامل الصعوبة: x${service.difficulty_multiplier}\n\n`;
          [1, 2, 3, 5].forEach((qty) => {
            const base = Number(service.base_price) * qty * Number(service.difficulty_multiplier);
            msg += `📦 <b>${qty} ${service.unit_label || "وحدة"}:</b> $${base.toFixed(2)}`;
            if (mods?.length) {
              const withAll = base * (1 + mods.reduce((s, m) => s + Number(m.percentage_increase) / 100, 0));
              msg += ` → $${withAll.toFixed(2)} (مع كل الإضافات)`;
            }
            msg += "\n";
          });
          if (mods?.length) {
            msg += "\n⚡ <b>الإضافات:</b>\n";
            mods.forEach((m) => { msg += `• ${m.name_ar || m.name}: +${m.percentage_increase}%\n`; });
          }
          msg += `\n🔢 المعادلة:\nالسعر × الكمية × الصعوبة × (1 + الإضافات)`;
          await editMsg(chatId, msgId, msg, { reply_markup: { inline_keyboard: [[{ text: "🔙 الحاسبة", callback_data: "menu_calc" }], backButton] } });
        }
      }

      // ─── Order ───
      if (data === "menu_order") {
        const { data: games } = await supabase.from("games").select("id, name").eq("is_active", true);
        if (!games?.length) {
          await editMsg(chatId, msgId, "❌ لا توجد ألعاب متاحة", { reply_markup: { inline_keyboard: [backButton] } });
        } else {
          await editMsg(chatId, msgId, "🛒 <b>اختر اللعبة لإنشاء طلب:</b>", {
            reply_markup: {
              inline_keyboard: [
                ...games.map((g) => [{ text: `🎮 ${g.name}`, callback_data: `order_game_${g.id}` }]),
                backButton,
              ],
            },
          });
        }
      }

      if (data.startsWith("order_game_")) {
        const gameId = data.replace("order_game_", "");
        const { data: packages } = await supabase.from("packages").select("id, name, price").eq("game_id", gameId).eq("is_active", true);
        if (!packages?.length) {
          await editMsg(chatId, msgId, "❌ لا توجد باقات متاحة", { reply_markup: { inline_keyboard: [[{ text: "🔙 الطلب", callback_data: "menu_order" }], backButton] } });
        } else {
          await editMsg(chatId, msgId, "📦 <b>اختر الباقة:</b>", {
            reply_markup: {
              inline_keyboard: [
                ...packages.map((p) => [{ text: `📦 ${p.name} - $${p.price}`, callback_data: `order_pkg_${p.id}` }]),
                [{ text: "🔙 اختيار اللعبة", callback_data: "menu_order" }],
                backButton,
              ],
            },
          });
        }
      }

      // ─── Order Confirmation Step ───
      if (data.startsWith("order_pkg_") && !data.startsWith("order_pkg_confirm_")) {
        const packageId = data.replace("order_pkg_", "");
        const { data: pkg } = await supabase.from("packages").select("name, price, games(name)").eq("id", packageId).single() as any;
        if (pkg) {
          await editMsg(chatId, msgId, [
            "⚠️ <b>تأكيد الطلب</b>",
            "",
            `🎮 <b>${pkg.games?.name || ""}</b>`,
            `📦 <b>${pkg.name}</b>`,
            `💵 السعر: <b>$${Number(pkg.price).toFixed(2)}</b>`,
            "",
            "هل تريد تأكيد هذا الطلب؟",
          ].join("\n"), {
            reply_markup: {
              inline_keyboard: [
                [{ text: "✅ تأكيد الطلب", callback_data: `order_pkg_confirm_${packageId}` }, { text: "❌ إلغاء", callback_data: "menu_order" }],
                backButton,
              ],
            },
          });
        }
      }

      // ─── Order Confirmed ───
      if (data.startsWith("order_pkg_confirm_")) {
        const packageId = data.replace("order_pkg_confirm_", "");
        const userId = await getUserId(chatId);
        if (userId) {
          await supabase.from("orders").insert({ bot_user_id: userId, package_id: packageId });
          await editMsg(chatId, msgId, [
            "✅ <b>تم إنشاء طلبك بنجاح!</b>",
            "",
            "سيتم التواصل معك قريباً 🚀",
          ].join("\n"), {
            reply_markup: {
              inline_keyboard: [
                [{ text: "📦 طلباتي", callback_data: "menu_status" }, { text: "🛒 طلب آخر", callback_data: "menu_order" }],
                backButton,
              ],
            },
          });
        }
      }

      // ─── Status ───
      if (data === "menu_status") {
        const userId = await getUserId(chatId);
        if (!userId) { await editMsg(chatId, msgId, "❌ لم يتم العثور على حسابك", { reply_markup: { inline_keyboard: [backButton] } }); }
        else {
          const { data: orders } = await supabase.from("orders")
            .select("id, status, final_price, created_at, packages(name, games(name))")
            .eq("bot_user_id", userId).order("created_at", { ascending: false }).limit(5);
          if (!orders?.length) {
            await editMsg(chatId, msgId, "📭 لا توجد طلبات حالياً", { reply_markup: { inline_keyboard: [[{ text: "🛒 طلب جديد", callback_data: "menu_order" }], backButton] } });
          } else {
            let msg = "📦 <b>طلباتك الأخيرة:</b>\n\n";
            orders.forEach((o: any, i: number) => {
              msg += `${i + 1}. ${statusEmoji[o.status] || "❓"} <b>${o.packages?.games?.name || ""} - ${o.packages?.name || ""}</b>\n`;
              msg += `   💵 $${o.final_price || 0} | ${statusAr[o.status] || o.status}\n`;
              msg += `   📅 ${new Date(o.created_at).toLocaleDateString("ar")}\n\n`;
            });
            await editMsg(chatId, msgId, msg, { reply_markup: { inline_keyboard: [[{ text: "🛒 طلب جديد", callback_data: "menu_order" }], backButton] } });
          }
        }
      }

      // ─── Cancel ───
      if (data === "menu_cancel") {
        const userId = await getUserId(chatId);
        if (!userId) { await editMsg(chatId, msgId, "❌ لم يتم العثور على حسابك", { reply_markup: { inline_keyboard: [backButton] } }); }
        else {
          const { data: orders } = await supabase.from("orders")
            .select("id, created_at, packages(name, games(name))")
            .eq("bot_user_id", userId).eq("status", "new").order("created_at", { ascending: false }).limit(5);
          if (!orders?.length) {
            await editMsg(chatId, msgId, "📭 لا توجد طلبات قابلة للإلغاء\n\n⚠️ يمكن إلغاء الطلبات الجديدة فقط.", { reply_markup: { inline_keyboard: [backButton] } });
          } else {
            await editMsg(chatId, msgId, "❌ <b>اختر الطلب لإلغائه:</b>\n\n⚠️ الطلبات الجديدة فقط.", {
              reply_markup: {
                inline_keyboard: [
                  ...orders.map((o: any) => [{
                    text: `❌ ${o.packages?.games?.name || ""} - ${o.packages?.name || ""}`,
                    callback_data: `cancel_${o.id}`,
                  }]),
                  backButton,
                ],
              },
            });
          }
        }
      }

      // ─── Cancel Confirmation Step ───
      if (data.startsWith("cancel_") && !data.startsWith("cancel_confirm_")) {
        const orderId = data.replace("cancel_", "");
        const userId = await getUserId(chatId);
        if (userId) {
          const { data: order } = await supabase.from("orders")
            .select("status, packages(name, games(name))")
            .eq("id", orderId).eq("bot_user_id", userId).single() as any;
          if (order?.status === "new") {
            await editMsg(chatId, msgId, [
              "⚠️ <b>تأكيد الإلغاء</b>",
              "",
              `🎮 <b>${order.packages?.games?.name || ""} - ${order.packages?.name || ""}</b>`,
              "",
              "هل أنت متأكد من إلغاء هذا الطلب؟",
              "لا يمكن التراجع عن هذا الإجراء.",
            ].join("\n"), {
              reply_markup: {
                inline_keyboard: [
                  [{ text: "✅ نعم، إلغاء الطلب", callback_data: `cancel_confirm_${orderId}` }, { text: "❌ لا، تراجع", callback_data: "menu_status" }],
                  backButton,
                ],
              },
            });
          } else {
            await editMsg(chatId, msgId, "⚠️ لا يمكن إلغاء هذا الطلب.", { reply_markup: { inline_keyboard: [backButton] } });
          }
        }
      }

      // ─── Cancel Confirmed ───
      if (data.startsWith("cancel_confirm_")) {
        const orderId = data.replace("cancel_confirm_", "");
        const userId = await getUserId(chatId);
        if (userId) {
          const { data: order } = await supabase.from("orders").select("status").eq("id", orderId).eq("bot_user_id", userId).single();
          if (order?.status === "new") {
            await supabase.from("orders").update({ status: "cancelled" }).eq("id", orderId);
            await editMsg(chatId, msgId, "✅ <b>تم إلغاء الطلب بنجاح.</b>", { reply_markup: { inline_keyboard: [backButton] } });
          } else {
            await editMsg(chatId, msgId, "⚠️ لا يمكن إلغاء هذا الطلب.", { reply_markup: { inline_keyboard: [backButton] } });
          }
        }
      }

      // ─── Balance ───
      if (data === "menu_balance") {
        const userId = await getUserId(chatId);
        if (!userId) { await editMsg(chatId, msgId, "❌ لم يتم العثور على حسابك", { reply_markup: { inline_keyboard: [backButton] } }); }
        else {
          const { data: orders } = await supabase.from("orders")
            .select("status, final_price, booster_profit, commission_amount")
            .eq("bot_user_id", userId);
          const completed = (orders || []).filter((o) => o.status === "completed");
          const inProgress = (orders || []).filter((o) => o.status === "in_progress");
          const totalProfit = completed.reduce((s, o) => s + Number(o.booster_profit || 0), 0);
          const totalSpent = completed.reduce((s, o) => s + Number(o.final_price || 0), 0);
          const pendingValue = inProgress.reduce((s, o) => s + Number(o.final_price || 0), 0);
          const totalCommission = completed.reduce((s, o) => s + Number(o.commission_amount || 0), 0);

          await editMsg(chatId, msgId, [
            "💵 <b>رصيدك المالي:</b>",
            "",
            `✅ مكتملة: <b>${completed.length}</b> | ⏳ قيد التنفيذ: <b>${inProgress.length}</b>`,
            "",
            `💰 إجمالي الإنفاق: <b>$${totalSpent.toFixed(2)}</b>`,
            `📊 العمولات: <b>$${totalCommission.toFixed(2)}</b>`,
            `🎯 أرباح المعزز: <b>$${totalProfit.toFixed(2)}</b>`,
            `⏳ معلقة: <b>$${pendingValue.toFixed(2)}</b>`,
          ].join("\n"), { reply_markup: { inline_keyboard: [[{ text: "✅ المكتملة", callback_data: "menu_completed" }, { text: "📊 إحصائيات", callback_data: "menu_stats" }], backButton] } });
        }
      }

      // ─── Completed ───
      if (data === "menu_completed") {
        const userId = await getUserId(chatId);
        if (!userId) { await editMsg(chatId, msgId, "❌ لم يتم العثور على حسابك", { reply_markup: { inline_keyboard: [backButton] } }); }
        else {
          const { data: orders } = await supabase.from("orders")
            .select("final_price, booster_profit, updated_at, packages(name, games(name))")
            .eq("bot_user_id", userId).eq("status", "completed").order("updated_at", { ascending: false }).limit(10);
          if (!orders?.length) {
            await editMsg(chatId, msgId, "📭 لا توجد طلبات مكتملة بعد", { reply_markup: { inline_keyboard: [backButton] } });
          } else {
            let msg = "✅ <b>الطلبات المكتملة:</b>\n\n";
            orders.forEach((o: any, i: number) => {
              msg += `${i + 1}. 🎮 <b>${o.packages?.games?.name || ""} - ${o.packages?.name || ""}</b>\n`;
              msg += `   💵 $${o.final_price || 0} | 🎯 $${o.booster_profit || 0}\n\n`;
            });
            const total = orders.reduce((s, o: any) => s + Number(o.booster_profit || 0), 0);
            msg += `💰 <b>إجمالي الأرباح: $${total.toFixed(2)}</b>`;
            await editMsg(chatId, msgId, msg, { reply_markup: { inline_keyboard: [[{ text: "💵 الرصيد", callback_data: "menu_balance" }], backButton] } });
          }
        }
      }

      // ─── Stats ───
      if (data === "menu_stats") {
        const userId = await getUserId(chatId);
        if (!userId) { await editMsg(chatId, msgId, "❌ لم يتم العثور على حسابك", { reply_markup: { inline_keyboard: [backButton] } }); }
        else {
          const { data: orders } = await supabase.from("orders")
            .select("status, final_price, booster_profit, packages(games(name))")
            .eq("bot_user_id", userId);
          if (!orders?.length) {
            await editMsg(chatId, msgId, "📭 لا توجد بيانات كافية", { reply_markup: { inline_keyboard: [backButton] } });
          } else {
            const total = orders.length;
            const completed = orders.filter((o) => o.status === "completed").length;
            const cancelled = orders.filter((o) => o.status === "cancelled").length;
            const inProgress = orders.filter((o) => o.status === "in_progress").length;
            const totalValue = orders.reduce((s, o) => s + Number(o.final_price || 0), 0);

            const gameStats: Record<string, { count: number; value: number }> = {};
            orders.forEach((o: any) => {
              const gn = o.packages?.games?.name || "غير محدد";
              if (!gameStats[gn]) gameStats[gn] = { count: 0, value: 0 };
              gameStats[gn].count++;
              gameStats[gn].value += Number(o.final_price || 0);
            });

            let msg = [
              "📊 <b>إحصائياتك:</b>",
              "",
              `📦 الطلبات: <b>${total}</b>`,
              `✅ ${completed} | ⏳ ${inProgress} | ❌ ${cancelled}`,
              `💰 القيمة: <b>$${totalValue.toFixed(2)}</b>`,
              `🏆 الإتمام: <b>${total > 0 ? ((completed / total) * 100).toFixed(0) : 0}%</b>`,
              "",
              "🎮 <b>حسب اللعبة:</b>",
            ].join("\n");

            Object.entries(gameStats).sort((a, b) => b[1].count - a[1].count).forEach(([name, s]) => {
              msg += `\n• ${name}: ${s.count} ($${s.value.toFixed(2)})`;
            });

            await editMsg(chatId, msgId, msg, { reply_markup: { inline_keyboard: [[{ text: "💵 الرصيد", callback_data: "menu_balance" }, { text: "👤 ملفي", callback_data: "menu_profile" }], backButton] } });
          }
        }
      }

      // ─── Profile ───
      if (data === "menu_profile") {
        const { data: user } = await supabase.from("bot_users").select("*").eq("telegram_id", chatId).single();
        if (!user) { await editMsg(chatId, msgId, "❌ لم يتم العثور على حسابك", { reply_markup: { inline_keyboard: [backButton] } }); }
        else {
          const { data: orders } = await supabase.from("orders").select("status").eq("bot_user_id", user.id);
          const total = orders?.length || 0;
          const completed = orders?.filter((o) => o.status === "completed").length || 0;

          let level = "🥉 مبتدئ";
          if (completed >= 50) level = "💎 ماسي";
          else if (completed >= 20) level = "🥇 ذهبي";
          else if (completed >= 10) level = "🥈 فضي";
          else if (completed >= 5) level = "🥉 برونزي";

          await editMsg(chatId, msgId, [
            "👤 <b>ملفك الشخصي:</b>",
            "",
            `📛 <b>${user.first_name || ""} ${user.last_name || ""}</b>`,
            `👤 @${user.username || "غير محدد"}`,
            `🆔 <code>${user.telegram_id}</code>`,
            "",
            `📅 عضو منذ: ${new Date(user.created_at).toLocaleDateString("ar")}`,
            `📦 الطلبات: <b>${total}</b> | ✅ <b>${completed}</b>`,
            `🏅 المستوى: <b>${level}</b>`,
            `${user.is_blocked ? "🚫 محظور" : "✅ نشط"}`,
          ].join("\n"), { reply_markup: { inline_keyboard: [[{ text: "📊 إحصائيات", callback_data: "menu_stats" }, { text: "💵 الرصيد", callback_data: "menu_balance" }], backButton] } });
        }
      }

      // ─── Marketplace ───
      if (data === "menu_marketplace") {
        const { data: accounts } = await supabase.from("marketplace_accounts")
          .select("id, title, price, games(name)")
          .eq("status", "approved").order("created_at", { ascending: false }).limit(10);

        if (!accounts?.length) {
          await editMsg(chatId, msgId, "🏪 <b>سوق الحسابات</b>\n\n📭 لا توجد حسابات معروضة حالياً.", {
            reply_markup: { inline_keyboard: [[{ text: "📤 بيع حساب", callback_data: "menu_sell" }], backButton] },
          });
        } else {
          let msg = "🏪 <b>سوق الحسابات:</b>\n\n";
          accounts.forEach((a: any, i: number) => {
            msg += `${i + 1}. 🎮 <b>${a.title}</b>\n   🕹 ${a.games?.name || ""} | 💵 $${Number(a.price).toFixed(2)}\n\n`;
          });

          await editMsg(chatId, msgId, msg, {
            reply_markup: {
              inline_keyboard: [
                ...accounts.map((a: any) => [{ text: `🛒 ${a.title} - $${Number(a.price).toFixed(0)}`, callback_data: `buy_acc_${a.id}` }]),
                [{ text: "📤 بيع حساب", callback_data: "menu_sell" }],
                backButton,
              ],
            },
          });
        }
      }

      // ─── Buy Account (Confirmation Step) ───
      if (data.startsWith("buy_acc_")) {
        const accountId = data.replace("buy_acc_", "");
        const userId = await getUserId(chatId);
        if (!userId) { await editMsg(chatId, msgId, "❌ لم يتم العثور على حسابك", { reply_markup: { inline_keyboard: [backButton] } }); }
        else {
          const { data: account } = await supabase.from("marketplace_accounts")
            .select("*, games(name), seller:bot_users!marketplace_accounts_seller_bot_user_id_fkey(first_name, telegram_id)")
            .eq("id", accountId).eq("status", "approved").single();

          if (!account) {
            await editMsg(chatId, msgId, "❌ هذا الحساب لم يعد متاحاً", { reply_markup: { inline_keyboard: [[{ text: "🏪 السوق", callback_data: "menu_marketplace" }], backButton] } });
          } else {
            await editMsg(chatId, msgId, [
              "⚠️ <b>تأكيد الشراء</b>",
              "",
              `🎮 <b>${account.title}</b>`,
              `🕹 ${account.games?.name || ""}`,
              `💵 السعر: <b>$${Number(account.price).toFixed(2)}</b>`,
              `📝 ${account.description || "بدون وصف"}`,
              "",
              "🔒 سيتم حجز المبلغ في نظام الضمان (Escrow).",
              "",
              "هل تريد المتابعة؟",
            ].join("\n"), {
              reply_markup: {
                inline_keyboard: [
                  [{ text: "✅ تأكيد الشراء", callback_data: `confirm_buy_${accountId}` }, { text: "❌ إلغاء", callback_data: "menu_marketplace" }],
                  backButton,
                ],
              },
            });
          }
        }
      }

      // ─── Confirm Buy Account ───
      if (data.startsWith("confirm_buy_")) {
        const accountId = data.replace("confirm_buy_", "");
        const userId = await getUserId(chatId);
        if (!userId) { await editMsg(chatId, msgId, "❌ لم يتم العثور على حسابك", { reply_markup: { inline_keyboard: [backButton] } }); }
        else {
          const { data: account } = await supabase.from("marketplace_accounts")
            .select("*, games(name), seller:bot_users!marketplace_accounts_seller_bot_user_id_fkey(first_name, telegram_id)")
            .eq("id", accountId).eq("status", "approved").single();

          if (!account) {
            await editMsg(chatId, msgId, "❌ هذا الحساب لم يعد متاحاً أو تم بيعه", { reply_markup: { inline_keyboard: [[{ text: "🏪 السوق", callback_data: "menu_marketplace" }], backButton] } });
          } else {
            const commRate = 10;
            const commAmt = Number(account.price) * commRate / 100;
            const sellerPay = Number(account.price) - commAmt;

            await supabase.from("escrow_transactions").insert({
              account_id: accountId, buyer_bot_user_id: userId, seller_bot_user_id: account.seller_bot_user_id,
              amount: account.price, commission_rate: commRate, commission_amount: commAmt, seller_payout: sellerPay,
            });
            await supabase.from("marketplace_accounts").update({ status: "sold", buyer_bot_user_id: userId }).eq("id", accountId);

            await editMsg(chatId, msgId, [
              "✅ <b>تم تأكيد الشراء بنجاح!</b>",
              `🎮 <b>${account.title}</b>`,
              `💵 <b>$${Number(account.price).toFixed(2)}</b>`,
              "",
              "🔒 المبلغ في الضمان (Escrow).",
              "سيتم التسليم بعد تأكيد الأدمن.",
            ].join("\n"), { reply_markup: { inline_keyboard: [[{ text: "🏪 السوق", callback_data: "menu_marketplace" }], backButton] } });

            if (account.seller?.telegram_id) {
              await reply(account.seller.telegram_id, `🎉 <b>تم بيع حسابك!</b>\n📦 ${account.title}\n💵 $${sellerPay.toFixed(2)}`);
            }
          }
        }
      }

      // ─── Sell ───
      if (data === "menu_sell") {
        const { data: games } = await supabase.from("games").select("id, name").eq("is_active", true);
        await editMsg(chatId, msgId, [
          "📤 <b>بيع حساب</b>",
          "",
          "أرسل المعلومات بالتنسيق التالي:",
          "",
          "<code>/sell_submit اللعبة | العنوان | السعر | الوصف</code>",
          "",
          "مثال:",
          "<code>/sell_submit Brawl Stars | حساب كامل | 50 | كل الأبطال</code>",
          "",
          "🎮 <b>الألعاب المتاحة:</b>",
          ...(games || []).map(g => `• ${g.name}`),
        ].join("\n"), { reply_markup: { inline_keyboard: [[{ text: "🏪 السوق", callback_data: "menu_marketplace" }], backButton] } });
      }

      // ─── Bid / Auctions ───
      if (data === "menu_bid") {
        const { data: auctions } = await supabase.from("auctions")
          .select("id, min_bid, current_bid, ends_at, type, orders(final_price, packages(name, games(name)))")
          .eq("status", "active").order("ends_at", { ascending: true }).limit(10);

        if (!auctions?.length) {
          await editMsg(chatId, msgId, "🔨 <b>المزادات</b>\n\n📭 لا توجد مزادات نشطة حالياً.", { reply_markup: { inline_keyboard: [backButton] } });
        } else {
          let msg = "🔨 <b>المزادات النشطة:</b>\n\n";
          auctions.forEach((a: any, i: number) => {
            const timeLeft = new Date(a.ends_at).getTime() - Date.now();
            const hours = Math.max(0, Math.floor(timeLeft / 3600000));
            const mins = Math.max(0, Math.floor((timeLeft % 3600000) / 60000));
            msg += `${i + 1}. 🎮 <b>${a.orders?.packages?.games?.name || ""} - ${a.orders?.packages?.name || ""}</b>\n`;
            msg += `   💵 min $${Number(a.min_bid).toFixed(0)}`;
            if (a.current_bid) msg += ` | أعلى $${Number(a.current_bid).toFixed(0)}`;
            msg += `\n   ⏰ ${hours}h ${mins}m | ${a.type === "elite" ? "🏆 إليت" : a.type === "vip" ? "⭐ VIP" : "🌐 مفتوح"}\n\n`;
          });

          await editMsg(chatId, msgId, msg, {
            reply_markup: {
              inline_keyboard: [
                ...auctions.map((a: any) => [{ text: `🔨 ${a.orders?.packages?.name || "مزاد"} - $${Number(a.min_bid).toFixed(0)}`, callback_data: `bid_select_${a.id}` }]),
                backButton,
              ],
            },
          });
        }
      }

      if (data.startsWith("bid_select_")) {
        const auctionId = data.replace("bid_select_", "");
        const { data: auction } = await supabase.from("auctions")
          .select("*, orders(final_price, packages(name, games(name)))").eq("id", auctionId).single();
        if (!auction || auction.status !== "active") {
          await editMsg(chatId, msgId, "❌ المزاد لم يعد نشطاً", { reply_markup: { inline_keyboard: [[{ text: "🔨 المزادات", callback_data: "menu_bid" }], backButton] } });
        } else {
          const minReq = auction.current_bid ? Number(auction.current_bid) + 1 : Number(auction.min_bid);
          await editMsg(chatId, msgId, [
            `🔨 <b>${auction.orders?.packages?.games?.name || ""} - ${auction.orders?.packages?.name || ""}</b>`,
            "",
            `💵 الحد الأدنى: <b>$${minReq}</b>`,
            "",
            `لتقديم عرض أرسل:`,
            `<code>/place_bid ${auctionId.slice(0, 8)} ${minReq}</code>`,
          ].join("\n"), { reply_markup: { inline_keyboard: [[{ text: "🔨 المزادات", callback_data: "menu_bid" }], backButton] } });
        }
      }

      // ─── Dispute ───
      if (data === "menu_dispute") {
        const userId = await getUserId(chatId);
        if (!userId) { await editMsg(chatId, msgId, "❌ لم يتم العثور على حسابك", { reply_markup: { inline_keyboard: [backButton] } }); }
        else {
          const { data: orders } = await supabase.from("orders")
            .select("id, created_at, status, packages(name, games(name))")
            .eq("bot_user_id", userId).in("status", ["in_progress", "completed"]).order("created_at", { ascending: false }).limit(5);
          if (!orders?.length) {
            await editMsg(chatId, msgId, "⚠️ <b>نزاع</b>\n\n📭 لا توجد طلبات قابلة للنزاع.", { reply_markup: { inline_keyboard: [backButton] } });
          } else {
            await editMsg(chatId, msgId, "⚠️ <b>اختر الطلب لفتح نزاع:</b>", {
              reply_markup: {
                inline_keyboard: [
                  ...orders.map((o: any) => [{
                    text: `⚠️ ${o.packages?.games?.name || ""} - ${o.packages?.name || ""} (${statusAr[o.status]})`,
                    callback_data: `dispute_order_${o.id}`,
                  }]),
                  backButton,
                ],
              },
            });
          }
        }
      }

      if (data.startsWith("dispute_order_")) {
        const orderId = data.replace("dispute_order_", "");
        await editMsg(chatId, msgId, [
          "⚠️ <b>فتح نزاع</b>",
          "",
          `أرسل سبب النزاع:`,
          `<code>/submit_dispute ${orderId.slice(0, 8)} السبب هنا</code>`,
        ].join("\n"), { reply_markup: { inline_keyboard: [[{ text: "🔙 النزاعات", callback_data: "menu_dispute" }], backButton] } });
      }

      // ─── Help ───
      if (data === "menu_help") {
        await editMsg(chatId, msgId, [
          "🆘 <b>المساعدة</b>",
          "",
          "🎮 <b>التصفح:</b> عرض الباقات والأسعار والحاسبة",
          "🛒 <b>الطلبات:</b> إنشاء ومتابعة وإلغاء الطلبات",
          "💰 <b>المالية:</b> الرصيد والأرباح والإحصائيات",
          "🏪 <b>السوق:</b> شراء وبيع الحسابات بأمان",
          "🔨 <b>المزادات:</b> المزايدة على الطلبات",
          "⚠️ <b>النزاعات:</b> حل المشاكل مع الأدمن",
          "",
          "استخدم الأزرار للتنقل بسهولة! 👇",
          "",
          "للدعم أرسل رسالة نصية وسيتم الرد عليك.",
        ].join("\n"), mainMenu);
      }
    }

    return json({ ok: true });
  } catch (err) {
    console.error("Error:", err);
    return json({ error: err.message }, 500);
  }
});
