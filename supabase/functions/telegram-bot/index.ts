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
    if (!result.ok) {
      console.error(`Telegram API error [${method}]:`, JSON.stringify(result));
    }
    return result;
  };

  const reply = (chatId: number, text: string, extra?: any) =>
    send("sendMessage", { chat_id: chatId, text, parse_mode: "HTML", ...extra });

  const getUserId = async (telegramId: number) => {
    const { data } = await supabase.from("bot_users").select("id").eq("telegram_id", telegramId).single();
    return data?.id;
  };

  const statusEmoji: Record<string, string> = { new: "🆕", in_progress: "⏳", completed: "✅", cancelled: "❌" };
  const statusAr: Record<string, string> = { new: "جديد", in_progress: "قيد التنفيذ", completed: "مكتمل", cancelled: "ملغي" };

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

      // ─── Commands ───
      switch (text) {
        case "/start": {
          await reply(chatId, [
            "🎮 <b>مرحباً بك في Xpro BOOST!</b>",
            "",
            "نحن نقدم أفضل خدمات تعزيز الألعاب.",
            "",
            "📋 <b>الأوامر المتاحة:</b>",
            "/boost - 🎮 عرض الباقات",
            "/prices - 💰 عرض الأسعار",
            "/calc - 🧮 حاسبة التكلفة",
            "/order - 🛒 إنشاء طلب",
            "/status - 📦 متابعة طلباتك",
            "/balance - 💵 رصيدك وأرباحك",
            "/completed - ✅ الطلبات المكتملة",
            "/stats - 📊 إحصائياتك",
            "/profile - 👤 ملفك الشخصي",
            "/cancel - ❌ إلغاء طلب",
            "/marketplace - 🏪 سوق الحسابات",
            "/bid - 🔨 المزادات المتاحة",
            "/dispute - ⚠️ تقديم نزاع",
            "/help - 🆘 المساعدة",
          ].join("\n"));
          break;
        }

        case "/boost": {
          const { data: games } = await supabase.from("games").select("id, name").eq("is_active", true);
          if (!games?.length) { await reply(chatId, "❌ لا توجد ألعاب متاحة حالياً"); break; }
          await reply(chatId, "🎮 <b>اختر اللعبة:</b>", {
            reply_markup: { inline_keyboard: games.map((g) => [{ text: `🎮 ${g.name}`, callback_data: `game_${g.id}` }]) },
          });
          break;
        }

        case "/status": {
          const userId = await getUserId(chatId);
          if (!userId) { await reply(chatId, "❌ لم يتم العثور على حسابك"); break; }
          const { data: orders } = await supabase
            .from("orders")
            .select("id, status, final_price, created_at, packages(name, games(name))")
            .eq("bot_user_id", userId)
            .order("created_at", { ascending: false })
            .limit(5);
          if (!orders?.length) { await reply(chatId, "📭 لا توجد طلبات حالياً"); break; }
          let msg = "📦 <b>طلباتك الأخيرة:</b>\n\n";
          orders.forEach((o: any, i: number) => {
            msg += `${i + 1}. ${statusEmoji[o.status] || "❓"} <b>${o.packages?.games?.name || ""} - ${o.packages?.name || ""}</b>\n`;
            msg += `   💵 $${o.final_price || 0} | الحالة: ${statusAr[o.status] || o.status}\n`;
            msg += `   📅 ${new Date(o.created_at).toLocaleDateString("ar")}\n\n`;
          });
          await reply(chatId, msg);
          break;
        }

        case "/balance": {
          const userId = await getUserId(chatId);
          if (!userId) { await reply(chatId, "❌ لم يتم العثور على حسابك"); break; }
          const { data: orders } = await supabase
            .from("orders")
            .select("status, final_price, booster_profit, commission_amount")
            .eq("bot_user_id", userId);

          const completed = (orders || []).filter((o) => o.status === "completed");
          const inProgress = (orders || []).filter((o) => o.status === "in_progress");
          const totalProfit = completed.reduce((s, o) => s + Number(o.booster_profit || 0), 0);
          const totalSpent = completed.reduce((s, o) => s + Number(o.final_price || 0), 0);
          const pendingValue = inProgress.reduce((s, o) => s + Number(o.final_price || 0), 0);
          const totalCommission = completed.reduce((s, o) => s + Number(o.commission_amount || 0), 0);

          await reply(chatId, [
            "💵 <b>رصيدك المالي:</b>",
            "",
            `✅ طلبات مكتملة: <b>${completed.length}</b>`,
            `⏳ طلبات قيد التنفيذ: <b>${inProgress.length}</b>`,
            "",
            `💰 إجمالي الإنفاق: <b>$${totalSpent.toFixed(2)}</b>`,
            `📊 إجمالي العمولات: <b>$${totalCommission.toFixed(2)}</b>`,
            `🎯 أرباح المعزز: <b>$${totalProfit.toFixed(2)}</b>`,
            "",
            `⏳ قيمة معلقة: <b>$${pendingValue.toFixed(2)}</b>`,
          ].join("\n"));
          break;
        }

        case "/completed": {
          const userId = await getUserId(chatId);
          if (!userId) { await reply(chatId, "❌ لم يتم العثور على حسابك"); break; }
          const { data: orders } = await supabase
            .from("orders")
            .select("final_price, booster_profit, commission_amount, created_at, updated_at, packages(name, games(name))")
            .eq("bot_user_id", userId)
            .eq("status", "completed")
            .order("updated_at", { ascending: false })
            .limit(10);

          if (!orders?.length) { await reply(chatId, "📭 لا توجد طلبات مكتملة بعد"); break; }
          let msg = "✅ <b>الطلبات المكتملة:</b>\n\n";
          orders.forEach((o: any, i: number) => {
            msg += `${i + 1}. 🎮 <b>${o.packages?.games?.name || ""} - ${o.packages?.name || ""}</b>\n`;
            msg += `   💵 السعر: $${o.final_price || 0}\n`;
            msg += `   🎯 ربح المعزز: $${o.booster_profit || 0}\n`;
            msg += `   📅 ${new Date(o.updated_at).toLocaleDateString("ar")}\n\n`;
          });
          const total = orders.reduce((s, o: any) => s + Number(o.booster_profit || 0), 0);
          msg += `\n💰 <b>إجمالي الأرباح: $${total.toFixed(2)}</b>`;
          await reply(chatId, msg);
          break;
        }

        case "/stats": {
          const userId = await getUserId(chatId);
          if (!userId) { await reply(chatId, "❌ لم يتم العثور على حسابك"); break; }
          const { data: orders } = await supabase
            .from("orders")
            .select("status, final_price, booster_profit, created_at, packages(games(name))")
            .eq("bot_user_id", userId);

          if (!orders?.length) { await reply(chatId, "📭 لا توجد بيانات كافية للإحصائيات"); break; }

          const total = orders.length;
          const completed = orders.filter((o) => o.status === "completed").length;
          const cancelled = orders.filter((o) => o.status === "cancelled").length;
          const inProgress = orders.filter((o) => o.status === "in_progress").length;
          const totalValue = orders.reduce((s, o) => s + Number(o.final_price || 0), 0);
          const avgOrder = totalValue / total;

          // Per-game breakdown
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
            `📦 إجمالي الطلبات: <b>${total}</b>`,
            `✅ مكتمل: <b>${completed}</b> | ⏳ قيد التنفيذ: <b>${inProgress}</b> | ❌ ملغي: <b>${cancelled}</b>`,
            "",
            `💰 إجمالي القيمة: <b>$${totalValue.toFixed(2)}</b>`,
            `📈 متوسط قيمة الطلب: <b>$${avgOrder.toFixed(2)}</b>`,
            `🏆 نسبة الإتمام: <b>${total > 0 ? ((completed / total) * 100).toFixed(0) : 0}%</b>`,
            "",
            "🎮 <b>حسب اللعبة:</b>",
          ].join("\n");

          Object.entries(gameStats)
            .sort((a, b) => b[1].count - a[1].count)
            .forEach(([name, s]) => {
              msg += `\n• ${name}: ${s.count} طلب ($${s.value.toFixed(2)})`;
            });

          await reply(chatId, msg);
          break;
        }

        case "/profile": {
          const { data: user } = await supabase.from("bot_users").select("*").eq("telegram_id", chatId).single();
          if (!user) { await reply(chatId, "❌ لم يتم العثور على حسابك"); break; }
          const { data: orders } = await supabase
            .from("orders")
            .select("status")
            .eq("bot_user_id", user.id);

          const total = orders?.length || 0;
          const completed = orders?.filter((o) => o.status === "completed").length || 0;
          const memberSince = new Date(user.created_at).toLocaleDateString("ar");

          let level = "🥉 مبتدئ";
          if (completed >= 50) level = "💎 ماسي";
          else if (completed >= 20) level = "🥇 ذهبي";
          else if (completed >= 10) level = "🥈 فضي";
          else if (completed >= 5) level = "🥉 برونزي";

          await reply(chatId, [
            "👤 <b>ملفك الشخصي:</b>",
            "",
            `📛 الاسم: <b>${user.first_name || ""} ${user.last_name || ""}</b>`,
            `👤 المستخدم: <b>@${user.username || "غير محدد"}</b>`,
            `🆔 ID: <code>${user.telegram_id}</code>`,
            "",
            `📅 عضو منذ: <b>${memberSince}</b>`,
            `📦 إجمالي الطلبات: <b>${total}</b>`,
            `✅ مكتملة: <b>${completed}</b>`,
            `🏅 المستوى: <b>${level}</b>`,
            "",
            user.is_blocked ? "🚫 الحالة: <b>محظور</b>" : "✅ الحالة: <b>نشط</b>",
          ].join("\n"));
          break;
        }

        case "/cancel": {
          const userId = await getUserId(chatId);
          if (!userId) { await reply(chatId, "❌ لم يتم العثور على حسابك"); break; }
          const { data: orders } = await supabase
            .from("orders")
            .select("id, created_at, packages(name, games(name))")
            .eq("bot_user_id", userId)
            .eq("status", "new")
            .order("created_at", { ascending: false })
            .limit(5);

          if (!orders?.length) { await reply(chatId, "📭 لا توجد طلبات قابلة للإلغاء\n\nيمكن إلغاء الطلبات الجديدة فقط (قبل بدء التنفيذ)."); break; }
          const keyboard = orders.map((o: any) => [{
            text: `❌ ${o.packages?.games?.name || ""} - ${o.packages?.name || ""} (${new Date(o.created_at).toLocaleDateString("ar")})`,
            callback_data: `cancel_${o.id}`,
          }]);
          await reply(chatId, "❌ <b>اختر الطلب لإلغائه:</b>\n\n⚠️ يمكن إلغاء الطلبات الجديدة فقط.", {
            reply_markup: { inline_keyboard: keyboard },
          });
          break;
        }

        case "/prices": {
          const { data: games } = await supabase.from("games").select("id, name").eq("is_active", true);
          if (!games?.length) { await reply(chatId, "❌ لا توجد ألعاب متاحة حالياً"); break; }
          await reply(chatId, "💰 <b>اختر اللعبة لعرض الأسعار:</b>", {
            reply_markup: { inline_keyboard: games.map((g) => [{ text: `🎮 ${g.name}`, callback_data: `prices_${g.id}` }]) },
          });
          break;
        }

        case "/calc": {
          const { data: games } = await supabase.from("games").select("id, name").eq("is_active", true);
          if (!games?.length) { await reply(chatId, "❌ لا توجد ألعاب متاحة حالياً"); break; }
          await reply(chatId, "🧮 <b>حاسبة الأسعار</b>\nاختر اللعبة لحساب التكلفة:", {
            reply_markup: { inline_keyboard: games.map((g) => [{ text: `🎮 ${g.name}`, callback_data: `calc_game_${g.id}` }]) },
          });
          break;
        }

        case "/help": {
          await reply(chatId, [
            "🆘 <b>المساعدة</b>",
            "",
            "📋 <b>أوامر التصفح:</b>",
            "/boost - عرض الألعاب والباقات",
            "/prices - عرض أسعار الخدمات",
            "/calc - حاسبة التكلفة",
            "",
            "🛒 <b>أوامر الطلبات:</b>",
            "/order - طلب تعزيز جديد",
            "/status - حالة طلباتك",
            "/cancel - إلغاء طلب جديد",
            "",
            "💰 <b>أوامر مالية:</b>",
            "/balance - رصيدك وأرباحك",
            "/completed - الطلبات المكتملة",
            "/stats - إحصائياتك",
            "/profile - ملفك الشخصي",
            "",
            "🏪 <b>السوق والمزادات:</b>",
            "/marketplace - تصفح سوق الحسابات",
            "/bid - المزادات المتاحة",
            "/dispute - تقديم نزاع",
            "",
            "للتواصل مع الدعم، أرسل رسالة وسيتم الرد عليك.",
          ].join("\n"));
          break;
        }

        case "/marketplace": {
          const { data: accounts } = await supabase
            .from("marketplace_accounts")
            .select("id, title, price, games(name)")
            .eq("status", "approved")
            .order("created_at", { ascending: false })
            .limit(10);

          if (!accounts?.length) {
            await reply(chatId, "🏪 <b>سوق الحسابات</b>\n\n📭 لا توجد حسابات معروضة حالياً.");
            break;
          }

          let msg = "🏪 <b>سوق الحسابات:</b>\n\n";
          accounts.forEach((a: any, i: number) => {
            msg += `${i + 1}. 🎮 <b>${a.title}</b>\n`;
            msg += `   🕹 ${a.games?.name || "غير محدد"} | 💵 $${Number(a.price).toFixed(2)}\n\n`;
          });
          msg += "للشراء، اختر الحساب:";

          await reply(chatId, msg, {
            reply_markup: {
              inline_keyboard: accounts.map((a: any) => [{
                text: `🛒 ${a.title} - $${Number(a.price).toFixed(0)}`,
                callback_data: `buy_acc_${a.id}`,
              }]),
            },
          });
          break;
        }

        case "/sell": {
          const userId = await getUserId(chatId);
          if (!userId) { await reply(chatId, "❌ لم يتم العثور على حسابك"); break; }

          const { data: games } = await supabase.from("games").select("id, name").eq("is_active", true);
          if (!games?.length) { await reply(chatId, "❌ لا توجد ألعاب متاحة"); break; }

          await reply(chatId, [
            "🏪 <b>بيع حساب</b>",
            "",
            "لبيع حسابك، أرسل المعلومات التالية بالتنسيق:",
            "",
            "<code>/sell_submit اسم_اللعبة | عنوان الحساب | السعر | الوصف</code>",
            "",
            "مثال:",
            "<code>/sell_submit Brawl Stars | حساب ماكس كل الشخصيات | 50 | حساب كامل مع كل الأبطال</code>",
            "",
            "🎮 <b>الألعاب المتاحة:</b>",
            ...games.map(g => `• ${g.name}`),
          ].join("\n"));
          break;
        }

        case "/bid": {
          const { data: auctions } = await supabase
            .from("auctions")
            .select("id, min_bid, current_bid, ends_at, type, orders(final_price, packages(name, games(name)))")
            .eq("status", "active")
            .order("ends_at", { ascending: true })
            .limit(10);

          if (!auctions?.length) {
            await reply(chatId, "🔨 <b>المزادات</b>\n\n📭 لا توجد مزادات نشطة حالياً.");
            break;
          }

          let msg = "🔨 <b>المزادات النشطة:</b>\n\n";
          auctions.forEach((a: any, i: number) => {
            const timeLeft = new Date(a.ends_at).getTime() - Date.now();
            const hours = Math.max(0, Math.floor(timeLeft / 3600000));
            const mins = Math.max(0, Math.floor((timeLeft % 3600000) / 60000));
            const gameName = a.orders?.packages?.games?.name || "";
            const pkgName = a.orders?.packages?.name || "";

            msg += `${i + 1}. 🎮 <b>${gameName} - ${pkgName}</b>\n`;
            msg += `   💵 الحد الأدنى: $${Number(a.min_bid).toFixed(0)}`;
            if (a.current_bid) msg += ` | أعلى عرض: $${Number(a.current_bid).toFixed(0)}`;
            msg += `\n   ⏰ متبقي: ${hours} ساعة ${mins} دقيقة\n`;
            msg += `   📋 النوع: ${a.type === "elite" ? "إليت فقط" : a.type === "vip" ? "VIP" : "مفتوح"}\n\n`;
          });

          msg += "لتقديم عرض، اختر المزاد:";

          await reply(chatId, msg, {
            reply_markup: {
              inline_keyboard: auctions.map((a: any) => [{
                text: `🔨 ${a.orders?.packages?.name || "مزاد"} - min $${Number(a.min_bid).toFixed(0)}`,
                callback_data: `bid_select_${a.id}`,
              }]),
            },
          });
          break;
        }

        case "/dispute": {
          const userId = await getUserId(chatId);
          if (!userId) { await reply(chatId, "❌ لم يتم العثور على حسابك"); break; }

          const { data: orders } = await supabase
            .from("orders")
            .select("id, created_at, status, packages(name, games(name))")
            .eq("bot_user_id", userId)
            .in("status", ["in_progress", "completed"])
            .order("created_at", { ascending: false })
            .limit(5);

          if (!orders?.length) {
            await reply(chatId, "⚠️ <b>تقديم نزاع</b>\n\n📭 لا توجد طلبات قابلة للنزاع.\nيمكنك فتح نزاع على الطلبات قيد التنفيذ أو المكتملة فقط.");
            break;
          }

          await reply(chatId, "⚠️ <b>اختر الطلب لفتح نزاع:</b>", {
            reply_markup: {
              inline_keyboard: orders.map((o: any) => [{
                text: `⚠️ ${o.packages?.games?.name || ""} - ${o.packages?.name || ""} (${statusAr[o.status]})`,
                callback_data: `dispute_order_${o.id}`,
              }]),
            },
          });
          break;
        }

        case "/order": {
          const { data: games } = await supabase.from("games").select("id, name").eq("is_active", true);
          if (!games?.length) { await reply(chatId, "❌ لا توجد ألعاب متاحة حالياً"); break; }
          await reply(chatId, "🛒 <b>اختر اللعبة لإنشاء طلب:</b>", {
            reply_markup: { inline_keyboard: games.map((g) => [{ text: `🎮 ${g.name}`, callback_data: `order_game_${g.id}` }]) },
          });
          break;
        }

        default: {
          // /sell_submit game | title | price | description
          if (text.startsWith("/sell_submit ")) {
            const userId = await getUserId(chatId);
            if (!userId) { await reply(chatId, "❌ لم يتم العثور على حسابك"); break; }
            const parts = text.replace("/sell_submit ", "").split("|").map((p: string) => p.trim());
            if (parts.length < 3) {
              await reply(chatId, "❌ التنسيق: <code>/sell_submit اللعبة | العنوان | السعر | الوصف</code>");
              break;
            }
            const [gameName, title, priceStr, desc] = parts;
            const price = parseFloat(priceStr);
            if (isNaN(price) || price <= 0) { await reply(chatId, "❌ السعر غير صالح"); break; }
            const { data: game } = await supabase.from("games").select("id").ilike("name", `%${gameName}%`).single();
            if (!game) { await reply(chatId, "❌ لم يتم العثور على اللعبة"); break; }
            await supabase.from("marketplace_accounts").insert({
              seller_bot_user_id: userId, game_id: game.id, title, price, description: desc || null, status: "pending_review",
            });
            await reply(chatId, `✅ <b>تم إرسال حسابك للمراجعة!</b>\n📦 ${title}\n💵 $${price}`);
            break;
          }

          // /place_bid auctionPrefix amount
          if (text.startsWith("/place_bid ")) {
            const userId = await getUserId(chatId);
            if (!userId) { await reply(chatId, "❌ لم يتم العثور على حسابك"); break; }
            const parts = text.replace("/place_bid ", "").split(" ");
            if (parts.length < 2) { await reply(chatId, "❌ التنسيق: <code>/place_bid [المعرف] [المبلغ]</code>"); break; }
            const bidAmount = parseFloat(parts[1]);
            if (isNaN(bidAmount) || bidAmount <= 0) { await reply(chatId, "❌ المبلغ غير صالح"); break; }
            const { data: auctions } = await supabase.from("auctions").select("id, min_bid, current_bid, status, ends_at").eq("status", "active");
            const auction = auctions?.find(a => a.id.startsWith(parts[0]));
            if (!auction) { await reply(chatId, "❌ المزاد غير موجود أو منتهي"); break; }
            if (new Date(auction.ends_at).getTime() < Date.now()) { await reply(chatId, "❌ انتهى وقت المزاد"); break; }
            const minReq = auction.current_bid ? Number(auction.current_bid) + 1 : Number(auction.min_bid);
            if (bidAmount < minReq) { await reply(chatId, `❌ الحد الأدنى $${minReq}`); break; }
            await supabase.from("auction_bids").insert({ auction_id: auction.id, booster_bot_user_id: userId, bid_amount: bidAmount });
            await supabase.from("auctions").update({ current_bid: bidAmount }).eq("id", auction.id);
            await reply(chatId, `✅ <b>تم تقديم عرضك!</b>\n💵 المبلغ: <b>$${bidAmount}</b>`);
            break;
          }

          // /submit_dispute orderPrefix reason
          if (text.startsWith("/submit_dispute ")) {
            const userId = await getUserId(chatId);
            if (!userId) { await reply(chatId, "❌ لم يتم العثور على حسابك"); break; }
            const rest = text.replace("/submit_dispute ", "");
            const spaceIdx = rest.indexOf(" ");
            if (spaceIdx === -1) { await reply(chatId, "❌ يرجى كتابة سبب النزاع"); break; }
            const orderPrefix = rest.substring(0, spaceIdx);
            const reason = rest.substring(spaceIdx + 1).trim();
            if (!reason) { await reply(chatId, "❌ يرجى كتابة سبب النزاع"); break; }
            const { data: orders } = await supabase.from("orders").select("id").eq("bot_user_id", userId);
            const order = orders?.find(o => o.id.startsWith(orderPrefix));
            if (!order) { await reply(chatId, "❌ لم يتم العثور على الطلب"); break; }
            const { data: existing } = await supabase.from("disputes").select("id").eq("order_id", order.id).eq("status", "open");
            if (existing?.length) { await reply(chatId, "⚠️ يوجد نزاع مفتوح بالفعل"); break; }
            await supabase.from("disputes").insert({ order_id: order.id, reporter_bot_user_id: userId, reason });
            await reply(chatId, `✅ <b>تم تقديم النزاع!</b>\n📋 السبب: ${reason}\nسيتم مراجعته من الإدارة.`);
            break;
          }

          break;
        }
    }
    }

    // ─── Callbacks ───
    if (callback) {
      const chatId = callback.message.chat.id;
      const data = callback.data;
      console.log("Callback received:", data, "from chat:", chatId);
      const ackResult = await send("answerCallbackQuery", { callback_query_id: callback.id });
      console.log("answerCallbackQuery result:", JSON.stringify(ackResult));

      if (data.startsWith("game_")) {
        const gameId = data.replace("game_", "");
        const { data: packages } = await supabase.from("packages").select("id, name, price, description").eq("game_id", gameId).eq("is_active", true);
        if (!packages?.length) { await reply(chatId, "❌ لا توجد باقات متاحة لهذه اللعبة"); }
        else {
          let msg = "📦 <b>الباقات المتاحة:</b>\n\n";
          packages.forEach((p) => { msg += `• <b>${p.name}</b> - $${p.price}\n  ${p.description || ""}\n\n`; });
          await reply(chatId, msg);
        }
      }

      if (data.startsWith("order_game_")) {
        const gameId = data.replace("order_game_", "");
        const { data: packages } = await supabase.from("packages").select("id, name, price").eq("game_id", gameId).eq("is_active", true);
        if (!packages?.length) { await reply(chatId, "❌ لا توجد باقات متاحة"); }
        else {
          await reply(chatId, "📦 <b>اختر الباقة:</b>", {
            reply_markup: { inline_keyboard: packages.map((p) => [{ text: `📦 ${p.name} - $${p.price}`, callback_data: `order_pkg_${p.id}` }]) },
          });
        }
      }

      if (data.startsWith("prices_")) {
        const gameId = data.replace("prices_", "");
        const { data: services } = await supabase.from("services").select("name, service_type, pricing_type, base_price, min_price, max_price, unit_label").eq("game_id", gameId).eq("is_active", true).order("sort_order");
        const { data: game } = await supabase.from("games").select("name").eq("id", gameId).single();
        if (!services?.length) { await reply(chatId, "❌ لا توجد خدمات متاحة لهذه اللعبة"); }
        else {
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
          await reply(chatId, msg);
        }
      }

      if (data.startsWith("calc_game_")) {
        const gameId = data.replace("calc_game_", "");
        const { data: services } = await supabase.from("services").select("id, name, base_price, unit_label").eq("game_id", gameId).eq("is_active", true).eq("is_dynamic", true).order("sort_order");
        if (!services?.length) { await reply(chatId, "❌ لا توجد خدمات قابلة للحساب"); }
        else {
          await reply(chatId, "🧮 <b>اختر الخدمة:</b>", {
            reply_markup: { inline_keyboard: services.map((s) => [{ text: `📦 ${s.name} ($${s.base_price})`, callback_data: `calc_svc_${s.id}` }]) },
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
          await reply(chatId, msg);
        }
      }

      if (data.startsWith("order_pkg_")) {
        const packageId = data.replace("order_pkg_", "");
        const userId = await getUserId(callback.message.chat.id);
        if (userId) {
          await supabase.from("orders").insert({ bot_user_id: userId, package_id: packageId });
          await reply(chatId, "✅ <b>تم إنشاء طلبك بنجاح!</b>\n\nسيتم التواصل معك قريباً.\nاستخدم /status لمتابعة حالة الطلب.");
        }
      }

      if (data.startsWith("cancel_")) {
        const orderId = data.replace("cancel_", "");
        const userId = await getUserId(callback.message.chat.id);
        if (userId) {
          const { data: order } = await supabase.from("orders").select("status").eq("id", orderId).eq("bot_user_id", userId).single();
          if (order?.status === "new") {
            await supabase.from("orders").update({ status: "cancelled" }).eq("id", orderId);
            await reply(chatId, "✅ <b>تم إلغاء الطلب بنجاح.</b>");
          } else {
            await reply(chatId, "⚠️ لا يمكن إلغاء هذا الطلب. فقط الطلبات الجديدة يمكن إلغاؤها.");
          }
        }
      }

      // ─── Marketplace: Buy Account ───
      if (data.startsWith("buy_acc_")) {
        const accountId = data.replace("buy_acc_", "");
        const userId = await getUserId(chatId);
        if (!userId) { await reply(chatId, "❌ لم يتم العثور على حسابك"); }
        else {
          const { data: account } = await supabase.from("marketplace_accounts")
            .select("*, games(name), seller:bot_users!marketplace_accounts_seller_bot_user_id_fkey(first_name, telegram_id)")
            .eq("id", accountId).eq("status", "approved").single();

          if (!account) { await reply(chatId, "❌ هذا الحساب لم يعد متاحاً"); }
          else {
            const commRate = 10;
            const commAmt = Number(account.price) * commRate / 100;
            const sellerPay = Number(account.price) - commAmt;

            await supabase.from("escrow_transactions").insert({
              account_id: accountId,
              buyer_bot_user_id: userId,
              seller_bot_user_id: account.seller_bot_user_id,
              amount: account.price,
              commission_rate: commRate,
              commission_amount: commAmt,
              seller_payout: sellerPay,
            });

            await supabase.from("marketplace_accounts").update({
              status: "sold", buyer_bot_user_id: userId,
            }).eq("id", accountId);

            await reply(chatId, [
              "✅ <b>تم تأكيد الشراء!</b>",
              `🎮 الحساب: <b>${account.title}</b>`,
              `💵 المبلغ: <b>$${Number(account.price).toFixed(2)}</b>`,
              "",
              "🔒 تم وضع المبلغ في الضمان (Escrow).",
              "سيتم تسليم بيانات الحساب بعد التأكيد من الأدمن.",
            ].join("\n"));

            if (account.seller?.telegram_id) {
              await reply(account.seller.telegram_id, `🎉 <b>تم بيع حسابك!</b>\n📦 ${account.title}\n💵 $${sellerPay.toFixed(2)} (بعد العمولة)`);
            }
          }
        }
      }

      // ─── Auction: Select bid ───
      if (data.startsWith("bid_select_")) {
        const auctionId = data.replace("bid_select_", "");
        const { data: auction } = await supabase.from("auctions")
          .select("*, orders(final_price, packages(name, games(name)))").eq("id", auctionId).single();
        if (!auction || auction.status !== "active") {
          await reply(chatId, "❌ هذا المزاد لم يعد نشطاً");
        } else {
          const minReq = auction.current_bid ? Number(auction.current_bid) + 1 : Number(auction.min_bid);
          await reply(chatId, [
            `🔨 <b>المزاد: ${auction.orders?.packages?.name || ""}</b>`,
            `💵 الحد الأدنى: <b>$${minReq}</b>`,
            `لتقديم عرض أرسل:`,
            `<code>/place_bid ${auctionId.slice(0, 8)} ${minReq}</code>`,
          ].join("\n"));
        }
      }

      // ─── Dispute: Select order ───
      if (data.startsWith("dispute_order_")) {
        const orderId = data.replace("dispute_order_", "");
        await reply(chatId, [
          "⚠️ <b>فتح نزاع</b>",
          `أرسل سبب النزاع:`,
          `<code>/submit_dispute ${orderId.slice(0, 8)} السبب هنا</code>`,
        ].join("\n"));
      }
    }

    return json({ ok: true });
  } catch (err) {
    console.error("Error:", err);
    return json({ error: err.message }, 500);
  }
});
