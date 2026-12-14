import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.1";
import { isCentralSuperAdmin } from "../_shared/admin-auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, serviceRoleKey);

    // Authenticate with the user's JWT; keep the service-role client for privileged writes only.
    const authHeader = req.headers.get("Authorization") ?? "";
    const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!bearerMatch) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: corsHeaders });
    }
    const authClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!);
    const { data: { user: caller }, error: authError } = await authClient.auth.getUser(bearerMatch[1]);
    if (authError || !caller) {
      return new Response(JSON.stringify({ error: "Invalid token" }), { status: 401, headers: corsHeaders });
    }

    // Permanent account deletion is restricted to an active, centrally granted Super Admin.
    // Legacy roles and Limited Admin users scope do not authorize this destructive action.
    const { data: centralAccess, error: accessError } = await supabase
      .from("admin_access")
      .select("access_level, is_active")
      .eq("user_id", caller.id)
      .maybeSingle();
    if (!isCentralSuperAdmin(centralAccess, !!accessError)) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: corsHeaders });
    }

    const { action, bot_user_id } = await req.json();

    if (action === "delete_bot_user" && bot_user_id) {
      // Preserve financial/audit history. Users with wallets, withdrawals, orders, or escrow
      // must be archived/blocked rather than hard-deleted until a dedicated archival workflow exists.
      const [walletRes, withdrawalRes, referralEarningsRes, clientOrderRes, boosterOrderRes, escrowBuyerRes, escrowSellerRes] = await Promise.all([
        supabase.from("wallets").select("id").eq("bot_user_id", bot_user_id).limit(1).maybeSingle(),
        supabase.from("withdraw_requests").select("id").eq("bot_user_id", bot_user_id).limit(1).maybeSingle(),
        supabase.from("referral_earnings").select("id").eq("referrer_bot_user_id", bot_user_id).limit(1).maybeSingle(),
        supabase.from("orders").select("id").eq("bot_user_id", bot_user_id).limit(1).maybeSingle(),
        supabase.from("orders").select("id").eq("assigned_booster_id", bot_user_id).limit(1).maybeSingle(),
        supabase.from("escrow_transactions").select("id").eq("buyer_bot_user_id", bot_user_id).limit(1).maybeSingle(),
        supabase.from("escrow_transactions").select("id").eq("seller_bot_user_id", bot_user_id).limit(1).maybeSingle(),
      ]);
      const financialCheckError = [walletRes, withdrawalRes, referralEarningsRes, clientOrderRes, boosterOrderRes, escrowBuyerRes, escrowSellerRes]
        .find((result) => result.error)?.error;
      if (financialCheckError) {
        return new Response(JSON.stringify({ error: "تعذر التحقق من السجل المالي؛ لم يتم حذف المستخدم." }), { status: 500, headers: corsHeaders });
      }
      if (walletRes.data || withdrawalRes.data || referralEarningsRes.data || clientOrderRes.data || boosterOrderRes.data || escrowBuyerRes.data || escrowSellerRes.data) {
        return new Response(JSON.stringify({
          error: "لا يمكن حذف هذا المستخدم نهائيًا لوجود سجل مالي أو طلبات مرتبطة به. استخدم الحظر/الأرشفة للحفاظ على سجل المعاملات.",
          code: "FINANCIAL_HISTORY_REQUIRES_ARCHIVAL",
        }), { status: 409, headers: corsHeaders });
      }

      // Delete non-financial related data only after the financial-history guard passes.
      await supabase.from("referral_earnings").delete().eq("referrer_bot_user_id", bot_user_id);
      await supabase.from("referrals").delete().eq("referrer_bot_user_id", bot_user_id);
      await supabase.from("referrals").delete().eq("referred_bot_user_id", bot_user_id);
      await supabase.from("referral_codes").delete().eq("bot_user_id", bot_user_id);
      await supabase.from("kyc_verifications").delete().eq("bot_user_id", bot_user_id);
      await supabase.from("booster_games").delete().eq("bot_user_id", bot_user_id);
      await supabase.from("auction_bids").delete().eq("booster_bot_user_id", bot_user_id);
      await supabase.from("disputes").delete().eq("reporter_bot_user_id", bot_user_id);
      await supabase.from("withdraw_requests").delete().eq("bot_user_id", bot_user_id);
      await supabase.from("wallets").delete().eq("bot_user_id", bot_user_id);
      await supabase.from("booster_gamification").delete().eq("bot_user_id", bot_user_id);
      
      // Handle escrow (buyer or seller)
      await supabase.from("escrow_transactions").delete().eq("buyer_bot_user_id", bot_user_id);
      await supabase.from("escrow_transactions").delete().eq("seller_bot_user_id", bot_user_id);
      
      // Unassign from orders, then delete orders they placed
      await supabase.from("orders").update({ assigned_booster_id: null }).eq("assigned_booster_id", bot_user_id);
      await supabase.from("orders").delete().eq("bot_user_id", bot_user_id);
      
      // Marketplace
      await supabase.from("marketplace_accounts").delete().eq("seller_bot_user_id", bot_user_id);
      await supabase.from("marketplace_accounts").update({ buyer_bot_user_id: null }).eq("buyer_bot_user_id", bot_user_id);
      
      // Auctions
      await supabase.from("auctions").update({ winning_booster_id: null }).eq("winning_booster_id", bot_user_id);
      
      // Finally delete the bot user
      const { error } = await supabase.from("bot_users").delete().eq("id", bot_user_id);
      
      if (error) {
        return new Response(JSON.stringify({ error: error.message }), { status: 400, headers: corsHeaders });
      }

      return new Response(JSON.stringify({ ok: true, message: "User deleted successfully" }), { headers: corsHeaders });
    }

    return new Response(JSON.stringify({ error: "Invalid action" }), { status: 400, headers: corsHeaders });
  } catch (err) {
    console.error("Error:", err);
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: corsHeaders });
  }
});
