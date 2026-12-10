const FALLBACK_RATE = 50;
const RATE_CACHE_MS = 30 * 60 * 1000;
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Cache-Control": "public, max-age=1800, stale-while-revalidate=300",
  "Content-Type": "application/json",
};

let cachedRate = FALLBACK_RATE;
let cachedAt = 0;

async function readUsdToEgpRate(): Promise<{ rate: number; source: "api" | "fallback" }> {
  if (Date.now() - cachedAt < RATE_CACHE_MS) {
    return { rate: cachedRate, source: cachedRate === FALLBACK_RATE ? "fallback" : "api" };
  }

  try {
    const response = await fetch("https://open.er-api.com/v6/latest/USD", {
      signal: AbortSignal.timeout(3500),
    });
    if (!response.ok) throw new Error("Exchange-rate provider unavailable");

    const data = await response.json() as {
      result?: string;
      rates?: { EGP?: number };
    };
    const rate = Number(data.rates?.EGP);
    if (data.result !== "success" || !Number.isFinite(rate) || rate <= 0 || rate > 1000) {
      throw new Error("Exchange-rate provider returned an invalid rate");
    }

    cachedRate = rate;
    cachedAt = Date.now();
    return { rate, source: "api" };
  } catch {
    cachedRate = FALLBACK_RATE;
    cachedAt = Date.now();
    return { rate: FALLBACK_RATE, source: "fallback" };
  }
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }
  if (request.method !== "GET" && request.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: corsHeaders,
    });
  }

  const result = await readUsdToEgpRate();
  return new Response(JSON.stringify({
    rate: result.rate,
    source: result.source,
    updated: new Date(cachedAt).toISOString(),
  }), {
    status: 200,
    headers: corsHeaders,
  });
});
