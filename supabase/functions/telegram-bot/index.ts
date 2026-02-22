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
            "للتواصل مع الدعم، أرسل رسالة وسيتم الرد عليك.",
          ].join("\n"));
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

        default:
          break;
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
    }

    return json({ ok: true });
  } catch (err) {
    console.error("Error:", err);
    return json({ error: err.message }, 500);
  }
});
