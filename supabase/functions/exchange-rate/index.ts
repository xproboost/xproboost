import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Try fetching from a free exchange rate API
    const res = await fetch("https://open.er-api.com/v6/latest/USD");
    const data = await res.json();
    
    if (data.result === "success" && data.rates?.EGP) {
      return new Response(JSON.stringify({ rate: data.rates.EGP, source: "api", updated: data.time_last_update_utc }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fallback rate
    return new Response(JSON.stringify({ rate: 50, source: "fallback", updated: new Date().toISOString() }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    // Fallback on error
    return new Response(JSON.stringify({ rate: 50, source: "fallback", updated: new Date().toISOString() }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
