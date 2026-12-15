const source = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("Telegram admin control requires a verified Super Admin session", () => {
  for (const marker of [
    'request.headers.get("Authorization")',
    "authClient.auth.getUser()",
    '.from("admin_access")',
    'access?.access_level !== "super_admin" || access.is_active !== true',
    'return json(403, { error: "super_admin_required" })',
  ]) if (!source.includes(marker)) throw new Error("Missing Super Admin authorization contract: " + marker);
});

Deno.test("Telegram admin control exposes only status, link creation, and disconnect", () => {
  if (!source.includes('["status", "create_link", "disconnect"]')) throw new Error("Action allowlist is missing");
  if (!source.includes('authClient.rpc("create_telegram_link_challenge")')) throw new Error("Must reuse the one-time challenge RPC");
  if (!source.includes("https://t.me/")) throw new Error("Link must use the configured bot username");
  if (!source.includes('Deno.env.get("TELEGRAM_BOT_USERNAME")')) throw new Error("Bot username must be read from server configuration");
  if (!source.includes("/^[A-Za-z0-9_]{5,32}$/")) throw new Error("Bot username must be validated before building the Telegram link");
});

Deno.test("Telegram admin disconnect preserves the historical bot profile", () => {
  if (!source.includes(".update({ telegram_id: null, username: null, first_name: null, last_name: null, updated_at: new Date().toISOString() })")) {
    throw new Error("Disconnect must clear the Telegram identity without deleting the canonical bot profile");
  }
  if (source.includes('.update({ linked_auth_user_id: null')) throw new Error("Disconnect must preserve the website identity link");
  if (!source.includes('.from("telegram_link_challenges")') || !source.includes('.from("admin_audit_log")')) {
    throw new Error("Disconnect must invalidate challenges and write an audit event");
  }
  if (source.includes('.from("bot_users").delete()')) throw new Error("Disconnect must never delete historical bot-user records");
});

Deno.test("Telegram admin connection endpoint never reads or exposes the bot token", () => {
  if (source.includes('Deno.env.get("TELEGRAM_BOT_TOKEN")')) throw new Error("Bot token rotation must remain outside this browser-facing endpoint");
  if (source.includes("BOT_TOKEN")) throw new Error("Bot token must not enter this endpoint");
  if (!source.includes('error: "telegram_bot_username_not_configured"')) throw new Error("Missing bot username must fail closed");
});

Deno.test("Telegram admin control restricts browser origins to the configured site", () => {
  if (!source.includes('normalizePublicSiteUrl(Deno.env.get("PUBLIC_APP_URL"))')) {
    throw new Error("CORS origin must come from the configured public site URL");
  }
  if (!source.includes('if (origin && origin !== ALLOWED_ORIGIN)')) {
    throw new Error("Unexpected browser origins must be rejected");
  }
  if (source.includes('"Access-Control-Allow-Origin": "*"')) {
    throw new Error("Telegram admin control must not use wildcard CORS");
  }
});
