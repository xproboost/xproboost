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

  const sendTelegram = async (method: string, body: any) => {
    const res = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return res.json();
  };

  try {
    const body = await req.json();

    // Internal actions from dashboard
    if (body.action === "notify") {
      await sendTelegram("sendMessage", { chat_id: body.telegram_id, text: body.message, parse_mode: "HTML" });
      return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    if (body.action === "broadcast") {
      const { data: users } = await supabase.from("bot_users").select("telegram_id").eq("is_blocked", false);
      const total = users?.length || 0;
      let sent = 0;

      // Create broadcast record
      const { data: broadcast } = await supabase.from("broadcasts").insert({ message: body.message, total_count: total, status: "sending" }).select().single();

      for (const user of users || []) {
        try {
          await sendTelegram("sendMessage", { chat_id: user.telegram_id, text: body.message, parse_mode: "HTML" });
          sent++;
        } catch (_) {}
      }

      if (broadcast) {
        await supabase.from("broadcasts").update({ sent_count: sent, status: "completed" }).eq("id", broadcast.id);
      }

      return new Response(JSON.stringify({ ok: true, sent, total }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    if (body.action === "set-webhook") {
      const url = `${SUPABASE_URL}/functions/v1/telegram-bot`;
      const result = await sendTelegram("setWebhook", { url });
      return new Response(JSON.stringify(result), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Telegram webhook update
    const update = body;
    const message = update.message;
    const callback = update.callback_query;

    if (message) {
      const chatId = message.chat.id;
      const text = message.text || "";
      const from = message.from;

      // Upsert user
      await supabase.from("bot_users").upsert({
        telegram_id: chatId,
        username: from.username || null,
        first_name: from.first_name || null,
        last_name: from.last_name || null,
      }, { onConflict: "telegram_id" });

      // Check if blocked
      const { data: botUser } = await supabase.from("bot_users").select("is_blocked").eq("telegram_id", chatId).single();
      if (botUser?.is_blocked) {
        return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      if (text === "/start") {
        await sendTelegram("sendMessage", {
          chat_id: chatId,
          text: `🎮 <b>مرحباً بك في Xpro BOOST!</b>\n\nنحن نقدم أفضل خدمات تعزيز الألعاب.\n\n📋 الأوامر المتاحة:\n/boost - عرض الباقات المتاحة\n/prices - 💰 عرض أسعار الخدمات\n/calc - 🧮 حاسبة التكلفة\n/order - إنشاء طلب جديد\n/status - متابعة طلباتك\n/help - المساعدة`,
          parse_mode: "HTML",
        });
      } else if (text === "/boost") {
        const { data: games } = await supabase.from("games").select("id, name").eq("is_active", true);
        if (!games?.length) {
          await sendTelegram("sendMessage", { chat_id: chatId, text: "❌ لا توجد ألعاب متاحة حالياً" });
        } else {
          const keyboard = games.map((g) => [{ text: `🎮 ${g.name}`, callback_data: `game_${g.id}` }]);
          await sendTelegram("sendMessage", {
            chat_id: chatId,
            text: "🎮 <b>اختر اللعبة:</b>",
            parse_mode: "HTML",
            reply_markup: { inline_keyboard: keyboard },
          });
        }
      } else if (text === "/status") {
        const { data: user } = await supabase.from("bot_users").select("id").eq("telegram_id", chatId).single();
        if (!user) return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });

        const { data: orders } = await supabase
          .from("orders")
          .select("status, created_at, packages(name, games(name))")
          .eq("bot_user_id", user.id)
          .order("created_at", { ascending: false })
          .limit(5);

        const statusEmoji: Record<string, string> = { new: "🆕", in_progress: "⏳", completed: "✅", cancelled: "❌" };
        const statusAr: Record<string, string> = { new: "جديد", in_progress: "قيد التنفيذ", completed: "مكتمل", cancelled: "ملغي" };

        if (!orders?.length) {
          await sendTelegram("sendMessage", { chat_id: chatId, text: "📭 لا توجد طلبات حالياً" });
        } else {
          let msg = "📦 <b>طلباتك الأخيرة:</b>\n\n";
          orders.forEach((o, i) => {
            msg += `${i + 1}. ${statusEmoji[o.status] || ""} ${o.packages?.games?.name} - ${o.packages?.name}\n   الحالة: ${statusAr[o.status] || o.status}\n\n`;
          });
          await sendTelegram("sendMessage", { chat_id: chatId, text: msg, parse_mode: "HTML" });
        }
      } else if (text === "/prices") {
        const { data: games } = await supabase.from("games").select("id, name").eq("is_active", true);
        if (!games?.length) {
          await sendTelegram("sendMessage", { chat_id: chatId, text: "❌ لا توجد ألعاب متاحة حالياً" });
        } else {
          const keyboard = games.map((g) => [{ text: `🎮 ${g.name}`, callback_data: `prices_${g.id}` }]);
          await sendTelegram("sendMessage", {
            chat_id: chatId,
            text: "💰 <b>اختر اللعبة لعرض الأسعار:</b>",
            parse_mode: "HTML",
            reply_markup: { inline_keyboard: keyboard },
          });
        }
      } else if (text === "/calc") {
        const { data: games } = await supabase.from("games").select("id, name").eq("is_active", true);
        if (!games?.length) {
          await sendTelegram("sendMessage", { chat_id: chatId, text: "❌ لا توجد ألعاب متاحة حالياً" });
        } else {
          const keyboard = games.map((g) => [{ text: `🎮 ${g.name}`, callback_data: `calc_game_${g.id}` }]);
          await sendTelegram("sendMessage", {
            chat_id: chatId,
            text: "🧮 <b>حاسبة الأسعار</b>\nاختر اللعبة لحساب التكلفة:",
            parse_mode: "HTML",
            reply_markup: { inline_keyboard: keyboard },
          });
        }
      } else if (text === "/help") {
        await sendTelegram("sendMessage", {
          chat_id: chatId,
          text: "🆘 <b>المساعدة</b>\n\n/boost - عرض الألعاب والباقات\n/prices - عرض أسعار الخدمات\n/calc - حاسبة التكلفة\n/order - طلب تعزيز جديد\n/status - حالة طلباتك\n\nللتواصل مع الدعم، أرسل رسالة وسيتم الرد عليك.",
          parse_mode: "HTML",
        });
      } else if (text === "/order") {
        const { data: games } = await supabase.from("games").select("id, name").eq("is_active", true);
        if (!games?.length) {
          await sendTelegram("sendMessage", { chat_id: chatId, text: "❌ لا توجد ألعاب متاحة حالياً" });
        } else {
          const keyboard = games.map((g) => [{ text: `🎮 ${g.name}`, callback_data: `order_game_${g.id}` }]);
          await sendTelegram("sendMessage", {
            chat_id: chatId,
            text: "🛒 <b>اختر اللعبة لإنشاء طلب:</b>",
            parse_mode: "HTML",
            reply_markup: { inline_keyboard: keyboard },
          });
        }
      }
    }

    if (callback) {
      const chatId = callback.message.chat.id;
      const data = callback.data;
      await sendTelegram("answerCallbackQuery", { callback_query_id: callback.id });

      if (data.startsWith("game_")) {
        const gameId = data.replace("game_", "");
        const { data: packages } = await supabase.from("packages").select("id, name, price, description").eq("game_id", gameId).eq("is_active", true);

        if (!packages?.length) {
          await sendTelegram("sendMessage", { chat_id: chatId, text: "❌ لا توجد باقات متاحة لهذه اللعبة" });
        } else {
          let msg = "📦 <b>الباقات المتاحة:</b>\n\n";
          packages.forEach((p) => {
            msg += `• <b>${p.name}</b> - $${p.price}\n  ${p.description || ""}\n\n`;
          });
          await sendTelegram("sendMessage", { chat_id: chatId, text: msg, parse_mode: "HTML" });
        }
      }

      if (data.startsWith("order_game_")) {
        const gameId = data.replace("order_game_", "");
        const { data: packages } = await supabase.from("packages").select("id, name, price").eq("game_id", gameId).eq("is_active", true);

        if (!packages?.length) {
          await sendTelegram("sendMessage", { chat_id: chatId, text: "❌ لا توجد باقات متاحة" });
        } else {
          const keyboard = packages.map((p) => [{ text: `📦 ${p.name} - $${p.price}`, callback_data: `order_pkg_${p.id}` }]);
          await sendTelegram("sendMessage", {
            chat_id: chatId,
            text: "📦 <b>اختر الباقة:</b>",
            parse_mode: "HTML",
            reply_markup: { inline_keyboard: keyboard },
          });
        }
      }

      if (data.startsWith("prices_")) {
        const gameId = data.replace("prices_", "");
        const { data: services } = await supabase.from("services").select("name, service_type, pricing_type, base_price, min_price, max_price, unit_label, difficulty_multiplier").eq("game_id", gameId).eq("is_active", true).order("sort_order");
        const { data: game } = await supabase.from("games").select("name").eq("id", gameId).single();

        if (!services?.length) {
          await sendTelegram("sendMessage", { chat_id: chatId, text: "❌ لا توجد خدمات متاحة لهذه اللعبة" });
        } else {
          let msg = `💰 <b>أسعار ${game?.name || "اللعبة"}:</b>\n\n`;
          const typeLabels: Record<string, string> = { rank_boost: "🏆 تعزيز رتبة", trophy_push: "🏅 دفع كؤوس", coaching: "🎓 تدريب", accounts: "🛒 حسابات", resource_farming: "⛏ تجميع موارد", challenge: "🏆 تحديات", event: "🎪 أحداث" };
          services.forEach((s) => {
            const label = typeLabels[s.service_type] || s.service_type;
            if (s.pricing_type === "range") {
              msg += `${label}: <b>${s.name}</b>\n  💵 $${s.min_price} – $${s.max_price}\n\n`;
            } else if (s.pricing_type === "perUnit") {
              msg += `${label}: <b>${s.name}</b>\n  💵 $${s.base_price} / ${s.unit_label || "وحدة"}\n\n`;
            } else {
              msg += `${label}: <b>${s.name}</b>\n  💵 $${s.base_price}\n\n`;
            }
          });
          // Show modifiers
          const { data: mods } = await supabase.from("dynamic_modifiers").select("name, name_ar, percentage_increase").eq("is_active", true);
          if (mods?.length) {
            msg += "⚡ <b>إضافات متاحة:</b>\n";
            mods.forEach((m) => { msg += `• ${m.name_ar || m.name}: +${m.percentage_increase}%\n`; });
          }
          await sendTelegram("sendMessage", { chat_id: chatId, text: msg, parse_mode: "HTML" });
        }
      }

      if (data.startsWith("calc_game_")) {
        const gameId = data.replace("calc_game_", "");
        const { data: services } = await supabase.from("services").select("id, name, base_price, unit_label").eq("game_id", gameId).eq("is_active", true).eq("is_dynamic", true).order("sort_order");

        if (!services?.length) {
          await sendTelegram("sendMessage", { chat_id: chatId, text: "❌ لا توجد خدمات قابلة للحساب" });
        } else {
          const keyboard = services.map((s) => [{ text: `📦 ${s.name} ($${s.base_price})`, callback_data: `calc_svc_${s.id}` }]);
          await sendTelegram("sendMessage", {
            chat_id: chatId,
            text: "🧮 <b>اختر الخدمة:</b>",
            parse_mode: "HTML",
            reply_markup: { inline_keyboard: keyboard },
          });
        }
      }

      if (data.startsWith("calc_svc_")) {
        const serviceId = data.replace("calc_svc_", "");
        const { data: service } = await supabase.from("services").select("*").eq("id", serviceId).single();
        const { data: mods } = await supabase.from("dynamic_modifiers").select("*").eq("is_active", true);

        if (service) {
          // Calculate examples with quantities 1, 3, 5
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
          await sendTelegram("sendMessage", { chat_id: chatId, text: msg, parse_mode: "HTML" });
        }
      }

      if (data.startsWith("order_pkg_")) {
        const packageId = data.replace("order_pkg_", "");
        const { data: user } = await supabase.from("bot_users").select("id").eq("telegram_id", chatId).single();

        if (user) {
          await supabase.from("orders").insert({ bot_user_id: user.id, package_id: packageId });
          await sendTelegram("sendMessage", {
            chat_id: chatId,
            text: "✅ <b>تم إنشاء طلبك بنجاح!</b>\n\nسيتم التواصل معك قريباً.\nاستخدم /status لمتابعة حالة الطلب.",
            parse_mode: "HTML",
          });
        }
      }
    }

    return new Response(JSON.stringify({ ok: true }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) {
    console.error("Error:", err);
    return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
