import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SUPABASE_ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const BOT_TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN")!;

const json = (status: number, body: Record<string, unknown>) =>
  new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, "Content-Type": "application/json" } });

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (request.method !== "POST") return json(405, { error: "method_not_allowed" });
  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) return json(401, { error: "authentication_required" });

  try {
    const authClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      global: { headers: { Authorization: authorization } },
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const serviceClient = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data: authData, error: authError } = await authClient.auth.getUser();
    const user = authData?.user;
    if (authError || !user) return json(401, { error: "invalid_session" });

    const { data: access, error: accessError } = await serviceClient
      .from("admin_access").select("access_level,is_active").eq("user_id", user.id).maybeSingle();
    if (accessError) return json(503, { error: "admin_access_unavailable" });
    if (access?.access_level !== "super_admin" || access.is_active !== true) {
      return json(403, { error: "super_admin_required" });
    }

    let body: { action?: string };
    try { body = await request.json(); } catch { return json(400, { error: "invalid_json" }); }
    const action = body?.action;
    if (!["status", "create_link", "disconnect"].includes(action || "")) {
      return json(400, { error: "unsupported_action" });
    }
    let bot: { id: string; username: string; first_name: string } | null = null;
    if (action !== "disconnect" && BOT_TOKEN) {
      const botResponse = await fetch(`https://api.telegram.org/bot${BOT_TOKEN}/getMe`, {
        method: "GET", signal: AbortSignal.timeout(10000),
      });
      const botPayload = await botResponse.json().catch(() => null);
      if (botResponse.ok && botPayload?.ok === true && botPayload?.result?.username) {
        bot = {
          id: String(botPayload.result.id),
          username: String(botPayload.result.username),
          first_name: String(botPayload.result.first_name || ""),
        };
      } else if (action === "create_link") {
        return json(502, { error: "telegram_bot_unavailable" });
      }
    } else if (action === "create_link") {
      return json(503, { error: "telegram_bot_not_configured" });
    }

    if (action === "status") {
      const { data: linked, error: linkedError } = await serviceClient
        .from("bot_users").select("telegram_id,username,first_name")
        .eq("linked_auth_user_id", user.id).not("telegram_id", "is", null).limit(1).maybeSingle();
      if (linkedError) return json(503, { error: "telegram_link_status_unavailable" });
      return json(200, {
        connected: !!linked,
        account: linked ? { telegram_id: String(linked.telegram_id), username: linked.username, first_name: linked.first_name } : null,
        bot,
      });
    }

    if (action === "create_link") {
      if (!bot) return json(502, { error: "telegram_bot_unavailable" });
      const { data: token, error: challengeError } = await authClient.rpc("create_telegram_link_challenge");
      if (challengeError || typeof token !== "string" || !/^[0-9a-f]{56}$/.test(token)) {
        return json(503, { error: "telegram_link_challenge_failed" });
      }
      return json(200, {
        connected: false, bot,
        link: `https://t.me/${bot.username}?start=link_${token}`,
        expires_in_seconds: 600,
      });
    }

    const { error: challengeError } = await serviceClient.from("telegram_link_challenges")
      .update({ consumed_at: new Date().toISOString() }).eq("user_id", user.id).is("consumed_at", null);
    if (challengeError) return json(503, { error: "telegram_disconnect_failed" });

    const { data: linkedRows, error: unlinkError } = await serviceClient
      .from("bot_users")
      .update({ telegram_id: null, username: null, first_name: null, last_name: null, updated_at: new Date().toISOString() })
      .eq("linked_auth_user_id", user.id).select("id");
    if (unlinkError) return json(503, { error: "telegram_disconnect_failed" });

    const { error: auditError } = await serviceClient.from("admin_audit_log").insert({
      actor_user_id: user.id, target_user_id: user.id,
      action: "telegram_admin_account_unlinked",
      old_data: { linked_profiles: linkedRows?.length || 0 }, new_data: { linked_profiles: 0 },
    });
    if (auditError) console.error("Telegram admin disconnect audit insert failed.");
    return json(200, { disconnected: (linkedRows || []).length > 0, preserved_history: true, account_identity_preserved: true });
  } catch {
    return json(500, { error: "telegram_admin_control_failed" });
  }
});
