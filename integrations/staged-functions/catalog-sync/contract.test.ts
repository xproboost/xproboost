import {
  FALLBACK_USD_TO_EGP,
  formatPriceBothCurrencies,
  loadUsdToEgpRate,
} from "./shared/currency.ts";

Deno.test("catalog prices are displayed in USD and EGP using one shared rate", () => {
  const formatted = formatPriceBothCurrencies(2.5, 50);
  if (formatted !== "$2.50 (125 ج.م)") {
    throw new Error("Expected both currencies using the supplied exchange rate; received: " + formatted);
  }
});

Deno.test("exchange rate is read from the same Supabase function used by the website", async () => {
  let requestedUrl = "";
  let authorization = "";
  const rate = await loadUsdToEgpRate(
    "https://project.supabase.co/",
    "public-anon-key",
    async (input: string | URL | Request, init?: RequestInit) => {
      requestedUrl = String(input);
      const headers = new Headers(init?.headers);
      authorization = headers.get("Authorization") ?? "";
      return new Response(JSON.stringify({ rate: 52.75 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    },
  );

  if (requestedUrl !== "https://project.supabase.co/functions/v1/exchange-rate") {
    throw new Error("Bots must use the shared website exchange-rate function");
  }
  if (authorization !== "Bearer public-anon-key") {
    throw new Error("Exchange-rate request must use the configured public Supabase key");
  }
  if (rate !== 52.75) throw new Error("Expected live rate 52.75, received " + rate);
});

Deno.test("exchange rate fails safely to the existing fallback when unavailable", async () => {
  const rate = await loadUsdToEgpRate(
    "https://project.supabase.co",
    "public-anon-key",
    async () => new Response("upstream unavailable", { status: 503 }),
  );
  if (rate !== FALLBACK_USD_TO_EGP) {
    throw new Error("Expected safe fallback rate " + FALLBACK_USD_TO_EGP + ", received " + rate);
  }
});

Deno.test("Telegram and Discord always read the active game and service catalog from Supabase", async () => {
  const telegram = await Deno.readTextFile(new URL("./telegram-bot/index.ts", import.meta.url));
  const discord = await Deno.readTextFile(new URL("./discord-bot/index.ts", import.meta.url));
  for (const [name, source] of [["Telegram", telegram], ["Discord", discord]] as const) {
    if (!source.includes('supabase.from("games")') || !source.includes('supabase.from("services")')) {
      throw new Error(name + " must read games and services from the shared Supabase catalog");
    }
    if (!source.includes('.eq("is_active", true)')) {
      throw new Error(name + " must exclude inactive catalog records");
    }
  }
});

Deno.test("Telegram and Discord staged bots both render prices through the shared currency helper", async () => {
  const telegram = await Deno.readTextFile(new URL("./telegram-bot/index.ts", import.meta.url));
  const discord = await Deno.readTextFile(new URL("./discord-bot/index.ts", import.meta.url));

  for (const [name, source] of [["Telegram", telegram], ["Discord", discord]] as const) {
    if (!source.includes('from "../shared/currency.ts"')) {
      throw new Error(name + " does not import the shared currency formatter");
    }
    if (!source.includes("formatPriceBothCurrencies")) {
      throw new Error(name + " does not format prices in both currencies");
    }
    if (!source.includes("loadUsdToEgpRate")) {
      throw new Error(name + " does not load the shared exchange rate");
    }
  }
  if (telegram.includes("EGP_RATE")) {
    throw new Error("Telegram must not hardcode the exchange rate");
  }
  if (discord.includes('" USD"')) {
    throw new Error("Discord must not show a USD-only price");
  }
});

Deno.test("exchange-rate refresh runs only after each bot authenticates its request", async () => {
  const telegram = await Deno.readTextFile(new URL("./telegram-bot/index.ts", import.meta.url));
  const discord = await Deno.readTextFile(new URL("./discord-bot/index.ts", import.meta.url));
  const telegramHandler = telegram.slice(telegram.indexOf("Deno.serve("));
  const discordHandler = discord.slice(discord.indexOf("Deno.serve("));

  if (telegramHandler.indexOf("await refreshEgpRate()") < telegramHandler.indexOf("if (!isFromTelegram)")) {
    throw new Error("Telegram must authenticate webhook/action requests before refreshing the exchange rate");
  }
  if (discordHandler.indexOf("await refreshEgpRate()") < discordHandler.indexOf("verifyDiscordRequest(request, rawBody)")) {
    throw new Error("Discord must verify the interaction signature before refreshing the exchange rate");
  }
});

Deno.test("invalid exchange rates and invalid prices fail safely", async () => {
  const rate = await loadUsdToEgpRate(
    "https://invalid-rate.supabase.co",
    "public-anon-key",
    async () => new Response(JSON.stringify({ rate: "not-a-number" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    }),
  );
  if (rate !== FALLBACK_USD_TO_EGP) {
    throw new Error("Invalid exchange-rate payload must use the fallback");
  }
  if (formatPriceBothCurrencies(-1, 55) !== "السعر عند الطلب") {
    throw new Error("Negative prices must not be rendered as customer-facing prices");
  }
  if (formatPriceBothCurrencies(1, 0) !== "$1.00 (50 ج.م)") {
    throw new Error("Invalid conversion rate must use the established fallback");
  }
});

Deno.test("Telegram uses only the public Supabase key for the exchange-rate endpoint", async () => {
  const telegram = await Deno.readTextFile(new URL("./telegram-bot/index.ts", import.meta.url));
  if (!telegram.includes("loadUsdToEgpRate(SUPABASE_URL, SUPABASE_ANON_KEY)")) {
    throw new Error("Telegram exchange-rate lookup must use the anon key, not the service-role key");
  }
  if (telegram.includes("loadUsdToEgpRate(SUPABASE_URL, SUPABASE_KEY)")) {
    throw new Error("Telegram must never forward its service-role key to the public exchange-rate endpoint");
  }
});
