import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

function jsonResponse(body: Record<string, unknown>, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!supabaseUrl || !serviceRoleKey) {
      return jsonResponse({ error: "Server configuration is incomplete" }, 500);
    }
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    const authHeader = req.headers.get("Authorization") || "";
    if (!authHeader.startsWith("Bearer ")) {
      return jsonResponse({ error: "Unauthorized" }, 401);
    }
    const token = authHeader.slice("Bearer ".length);
    const { data: authData, error: authError } = await supabase.auth.getUser(token);
    const caller = authData?.user;
    if (authError || !caller) {
      return jsonResponse({ error: "Invalid token" }, 401);
    }

    // Filter by admin role before maybeSingle: users may legitimately hold multiple roles.
    const { data: adminRole, error: roleError } = await supabase
      .from("user_roles")
      .select("id")
      .eq("user_id", caller.id)
      .eq("role", "admin")
      .maybeSingle();
    if (roleError) {
      return jsonResponse({ error: "Unable to verify administrator permissions" }, 500);
    }
    if (!adminRole) {
      return jsonResponse({ error: "Forbidden" }, 403);
    }

    const body = await req.json().catch(() => null);
    const action = body?.action;
    const botUserId = body?.bot_user_id;
    if (typeof botUserId !== "string" || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(botUserId)) {
      return jsonResponse({ error: "Invalid bot user id" }, 400);
    }

    if (action === "delete_bot_user") {
      return jsonResponse({
        error: "Hard deletion is disabled to protect orders, KYC, wallet and audit history. Use archive_bot_user instead.",
        code: "HARD_DELETE_DISABLED",
      }, 409);
    }

    if (action !== "archive_bot_user") {
      return jsonResponse({ error: "Invalid action" }, 400);
    }

    const { data: target, error: targetError } = await supabase
      .from("bot_users")
      .select("id, telegram_id, linked_auth_user_id, is_blocked")
      .eq("id", botUserId)
      .maybeSingle();
    if (targetError) {
      return jsonResponse({ error: "Unable to load target user" }, 500);
    }
    if (!target) {
      return jsonResponse({ error: "User not found" }, 404);
    }

    if (target.linked_auth_user_id) {
      const { data: targetAdminRole, error: targetRoleError } = await supabase
        .from("user_roles")
        .select("id")
        .eq("user_id", target.linked_auth_user_id)
        .eq("role", "admin")
        .maybeSingle();
      if (targetRoleError) {
        return jsonResponse({ error: "Unable to verify target user permissions" }, 500);
      }
      if (targetAdminRole) {
        return jsonResponse({ error: "Administrator Telegram identities cannot be archived from user management." }, 409);
      }
    }

    const { error: blockError } = await supabase
      .from("bot_users")
      .update({ is_blocked: true, updated_at: new Date().toISOString() })
      .eq("id", botUserId);
    if (blockError) {
      return jsonResponse({ error: "Unable to archive user" }, 500);
    }

    const [referralResult, stateResult] = await Promise.all([
      supabase.from("referral_codes").update({ is_active: false }).eq("bot_user_id", botUserId),
      supabase.from("bot_user_states").delete().eq("chat_id", target.telegram_id),
    ]);
    if (referralResult.error || stateResult.error) {
      // The account is already blocked. Return partial status explicitly; never roll back or delete history.
      return jsonResponse({
        ok: true,
        archived: true,
        warning: "The user is blocked, but referral deactivation or temporary state cleanup needs retry.",
      }, 207);
    }

    return jsonResponse({
      ok: true,
      archived: true,
      message: "تمت أرشفة المستخدم وحظر دخوله. جميع الطلبات والسجلات المالية والتوثيق وسجل التدقيق محفوظة.",
    });
  } catch (error) {
    console.error("manage-users failed:", error instanceof Error ? error.name : "unknown");
    return jsonResponse({ error: "Unexpected server error" }, 500);
  }
});
