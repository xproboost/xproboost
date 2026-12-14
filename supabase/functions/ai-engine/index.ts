import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { hasScopedAdminAccess } from "../_shared/admin-auth.ts";

function firstRelation(value: unknown): Record<string, any> | null {
  const relation = Array.isArray(value) ? value[0] : value;
  return relation && typeof relation === "object" ? relation as Record<string, any> : null;
}

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: corsHeaders });

  try {
    const AI_API_KEY = Deno.env.get("AI_API_KEY");
    const AI_API_BASE_URL = (Deno.env.get("AI_API_BASE_URL") ?? "").replace(/\/+$/, "");
    const AI_MODEL = Deno.env.get("AI_MODEL");

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseKey);

    // Authenticate the user independently from the service-role client.
    const authHeader = req.headers.get("Authorization") ?? "";
    const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!bearerMatch) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const authClient = createClient(supabaseUrl, Deno.env.get("SUPABASE_ANON_KEY")!);
    const { data: userData, error: userErr } = await authClient.auth.getUser(bearerMatch[1]);
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    if (!AI_API_KEY || !AI_API_BASE_URL || !AI_MODEL) {
      return new Response(JSON.stringify({ error: "AI provider is not configured" }), {
        status: 503,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const contentLength = Number(req.headers.get("content-length") || "0");
    if (Number.isFinite(contentLength) && contentLength > 16 * 1024) {
      return new Response(JSON.stringify({ error: "Payload too large" }), { status: 413, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const rawBody = await req.text();
    if (new TextEncoder().encode(rawBody).byteLength > 16 * 1024) {
      return new Response(JSON.stringify({ error: "Payload too large" }), { status: 413, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    let payload: Record<string, unknown>;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return new Response(JSON.stringify({ error: "Invalid JSON" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return new Response(JSON.stringify({ error: "Invalid request body" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    const action = payload.action;
    const order_id = payload.order_id;
    if (action !== "match_booster" && action !== "fraud_scan") {
      return new Response(JSON.stringify({ error: "Unknown action" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    if (action === "match_booster" && (typeof order_id !== "string" || order_id.length > 64)) {
      return new Response(JSON.stringify({ error: "Invalid order_id" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const requiredScope = action === "match_booster" ? "orders" : "analytics";
    const { data: centralAccess, error: accessError } = await supabase
      .from("admin_access")
      .select("access_level, permissions, is_active")
      .eq("user_id", userData.user.id)
      .maybeSingle();
    if (accessError) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    let legacyAdminRole = false;
    if (!centralAccess) {
      const { data: legacyRole, error: legacyRoleError } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userData.user.id)
        .eq("role", "admin")
        .maybeSingle();
      if (legacyRoleError) {
        return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }
      legacyAdminRole = legacyRole?.role === "admin";
    }

    if (!hasScopedAdminAccess(centralAccess, requiredScope, legacyAdminRole)) {
      return new Response(JSON.stringify({ error: "Forbidden" }), { status: 403, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    if (action === "match_booster") {
      // Fetch the order
      const { data: order } = await supabase
        .from("orders")
        .select("final_price, packages(name, games(name)), services(name)")
        .eq("id", order_id)
        .single();

      if (!order) throw new Error("Order not found");

      // Fetch all boosters with gamification data
      const { data: boosters } = await supabase
        .from("booster_gamification")
        .select("level, badge, xp, total_orders_completed, streak_days, bot_users(id, username, first_name, is_blocked)")
        .order("xp", { ascending: false });

      const activeBoosters = (boosters || []).filter(
        (b: any) => b.bot_users && !b.bot_users.is_blocked
      );

      // Fetch active orders per booster for workload
      const { data: activeOrders } = await supabase
        .from("orders")
        .select("bot_user_id")
        .in("status", ["new", "in_progress"]);

      const workloadMap: Record<string, number> = {};
      (activeOrders || []).forEach((o: any) => {
        workloadMap[o.bot_user_id] = (workloadMap[o.bot_user_id] || 0) + 1;
      });

      // Fetch dispute counts per booster
      const { data: disputes } = await supabase
        .from("disputes")
        .select("reporter_bot_user_id");

      const disputeMap: Record<string, number> = {};
      (disputes || []).forEach((d: any) => {
        disputeMap[d.reporter_bot_user_id] = (disputeMap[d.reporter_bot_user_id] || 0) + 1;
      });

      // Use AI to rank boosters
      const boosterIdentity = new Map<string, { id: string; name: string }>();
      const boosterProfiles = activeBoosters.map((b: any, index: number) => {
        const ref = `booster_${index + 1}`;
        boosterIdentity.set(ref, {
          id: b.bot_users.id,
          name: b.bot_users.first_name || b.bot_users.username || "Booster",
        });
        // Send performance signals only; keep names and internal IDs out of the AI request.
        return {
          ref,
          level: b.level,
          badge: b.badge,
          xp: b.xp,
          total_orders: b.total_orders_completed,
          streak_days: b.streak_days,
          active_workload: workloadMap[b.bot_users.id] || 0,
          dispute_count: disputeMap[b.bot_users.id] || 0,
        };
      });

      const packageData = firstRelation(order.packages);
      const serviceData = firstRelation(order.services);
      const gameData = firstRelation(packageData?.games);
      const gameName = gameData?.name || "Unknown";
      const serviceName = serviceData?.name || packageData?.name || "Unknown";

      const aiResponse = await fetch(`${AI_API_BASE_URL}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${AI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: AI_MODEL,
          messages: [
            {
              role: "system",
              content: `You are a smart booster matching engine for a gaming boost service. Analyze booster profiles and rank them for a given order. Consider: XP, level, badge, total completed orders, streak days, current workload (lower is better), dispute count (lower is better). Return a JSON ranking.`,
            },
            {
              role: "user",
              content: `Order: Game="${gameName}", Service="${serviceName}", Price=$${order.final_price}

Available Boosters:
${JSON.stringify(boosterProfiles, null, 2)}

Rank these boosters from best to worst fit. For each, give a score (0-100) and brief reason.`,
            },
          ],
          tools: [
            {
              type: "function",
              function: {
                name: "rank_boosters",
                description: "Return ranked list of boosters with scores",
                parameters: {
                  type: "object",
                  properties: {
                    rankings: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          booster_ref: { type: "string" },
                          score: { type: "number" },
                          reason: { type: "string" },
                        },
                        required: ["booster_ref", "score", "reason"],
                        additionalProperties: false,
                      },
                    },
                  },
                  required: ["rankings"],
                  additionalProperties: false,
                },
              },
            },
          ],
          tool_choice: { type: "function", function: { name: "rank_boosters" } },
        }),
      });

      if (!aiResponse.ok) {
        const status = aiResponse.status;
        if (status === 429) return new Response(JSON.stringify({ error: "Rate limited, try again later" }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        if (status === 402) return new Response(JSON.stringify({ error: "AI credits exhausted" }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        throw new Error(`AI error: ${status}`);
      }

      const aiData = await aiResponse.json();
      const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];
      let rankings: Array<{ booster_id: string; booster_name: string; score: number; reason: string }> = [];
      if (toolCall?.function?.arguments) {
        const parsed = JSON.parse(toolCall.function.arguments);
        const proposed = Array.isArray(parsed?.rankings) ? parsed.rankings : [];
        rankings = proposed.flatMap((item: any) => {
          const identity = boosterIdentity.get(String(item?.booster_ref ?? ""));
          if (!identity) return [];
          const rawScore = Number(item?.score);
          return [{
            booster_id: identity.id,
            booster_name: identity.name,
            score: Number.isFinite(rawScore) ? Math.max(0, Math.min(100, rawScore)) : 0,
            reason: String(item?.reason ?? "").slice(0, 240),
          }];
        });
      }

      return new Response(JSON.stringify({ rankings, order_summary: { game: gameName, service: serviceName, price: order.final_price } }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    if (action === "fraud_scan") {
      // Gather only the fields needed for fraud indicators; never load identity or payment details.
      const [usersResult, ordersResult, escrowsResult, disputesResult] = await Promise.all([
        supabase.from("bot_users").select("id", { count: "exact", head: true }),
        supabase.from("orders")
          .select("bot_user_id, status, created_at, updated_at, final_price")
          .order("created_at", { ascending: false }).limit(200),
        supabase.from("escrow_transactions").select("status")
          .order("created_at", { ascending: false }).limit(100),
        supabase.from("disputes").select("status")
          .order("created_at", { ascending: false }).limit(50),
      ]);
      if (usersResult.error || ordersResult.error || escrowsResult.error || disputesResult.error) {
        throw new Error("Fraud analysis data is temporarily unavailable");
      }
      const usersCount = usersResult.count ?? 0;
      const recentOrders = ordersResult.data || [];
      const escrows = escrowsResult.data || [];
      const disputes = disputesResult.data || [];

      // Compute basic stats
      const userOrderCounts: Record<string, number> = {};
      const accountRefs = new Map<string, string>();
      const accountRef = (botUserId: string) => {
        if (!accountRefs.has(botUserId)) accountRefs.set(botUserId, `account_${accountRefs.size + 1}`);
        return accountRefs.get(botUserId)!;
      };
      const rapidCompletions: Array<{ account_ref: string; hours: string; price: number }> = [];

      recentOrders.forEach((o: any) => {
        if (o.bot_user_id) userOrderCounts[o.bot_user_id] = (userOrderCounts[o.bot_user_id] || 0) + 1;
        if (o.status === "completed") {
          const created = new Date(o.created_at).getTime();
          const updated = new Date(o.updated_at).getTime();
          const hoursToComplete = (updated - created) / (1000 * 60 * 60);
          if (hoursToComplete >= 0 && hoursToComplete < 0.5 && o.final_price > 10 && o.bot_user_id) {
            rapidCompletions.push({
              account_ref: accountRef(o.bot_user_id),
              hours: hoursToComplete.toFixed(2),
              price: o.final_price,
            });
          }
        }
      });

      const suspiciousUsers = Object.entries(userOrderCounts)
        .filter(([_, count]) => count > 10)
        .map(([id, count]) => ({ account_ref: accountRef(id), order_count: count }));

      const disputedEscrows = escrows.filter((e: any) => e.status === "disputed");

      const aiResponse = await fetch(`${AI_API_BASE_URL}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${AI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model: AI_MODEL,
          messages: [
            {
              role: "system",
              content: `You are a fraud detection AI for a gaming boost marketplace. Analyze patterns and flag suspicious activity. Look for: rapid completions, unusual order volumes, disputed escrows, rating manipulation patterns. Provide risk assessments and actionable recommendations.`,
            },
            {
              role: "user",
              content: `Analyze this data for fraud:

Total users: ${usersCount}
Total recent orders: ${recentOrders.length}
Rapid completions (<30min, >$10): ${JSON.stringify(rapidCompletions)}
Users with >10 orders recently: ${JSON.stringify(suspiciousUsers)}
Disputed escrows: ${disputedEscrows.length}
Open disputes: ${disputes.filter((d: any) => d.status === "open").length}

Provide a comprehensive fraud report.`,
            },
          ],
          tools: [
            {
              type: "function",
              function: {
                name: "fraud_report",
                description: "Return structured fraud analysis report",
                parameters: {
                  type: "object",
                  properties: {
                    risk_level: { type: "string", enum: ["low", "medium", "high", "critical"] },
                    risk_score: { type: "number" },
                    summary: { type: "string" },
                    flags: {
                      type: "array",
                      items: {
                        type: "object",
                        properties: {
                          type: { type: "string" },
                          severity: { type: "string", enum: ["low", "medium", "high"] },
                          description: { type: "string" },
                          affected_users: { type: "number" },
                        },
                        required: ["type", "severity", "description"],
                        additionalProperties: false,
                      },
                    },
                    recommendations: {
                      type: "array",
                      items: { type: "string" },
                    },
                  },
                  required: ["risk_level", "risk_score", "summary", "flags", "recommendations"],
                  additionalProperties: false,
                },
              },
            },
          ],
          tool_choice: { type: "function", function: { name: "fraud_report" } },
        }),
      });

      if (!aiResponse.ok) {
        const status = aiResponse.status;
        if (status === 429) return new Response(JSON.stringify({ error: "Rate limited" }), { status: 429, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        if (status === 402) return new Response(JSON.stringify({ error: "AI credits exhausted" }), { status: 402, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        throw new Error(`AI error: ${status}`);
      }

      const aiData = await aiResponse.json();
      const toolCall = aiData.choices?.[0]?.message?.tool_calls?.[0];
      let report = { risk_level: "unknown", risk_score: 0, summary: "Unable to analyze", flags: [], recommendations: [] };
      if (toolCall?.function?.arguments) {
        report = JSON.parse(toolCall.function.arguments);
      }

      return new Response(JSON.stringify({ report, stats: { total_users: usersCount, recent_orders: recentOrders.length, rapid_completions: rapidCompletions.length, disputed_escrows: disputedEscrows.length } }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    return new Response(JSON.stringify({ error: "Unknown action" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (e) {
    console.error("AI engine error:", e);
    return new Response(JSON.stringify({ error: e instanceof Error ? e.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
