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
  if (!source.includes("https://t.me/")) throw new Error("Link must use the verified active bot username");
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

Deno.test("Telegram admin control does not return or log the bot token", () => {
  if (source.includes("console.log(BOT_TOKEN") || source.includes("console.error(BOT_TOKEN")) throw new Error("Bot token must never be logged");
  if (!source.includes('error: "telegram_bot_unavailable"')) throw new Error("Telegram errors must not expose tokenized URLs");
});
