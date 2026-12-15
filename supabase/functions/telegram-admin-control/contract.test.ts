import { buildTelegramAdminLink } from "../_shared/telegram-link.ts";
const source = await Deno.readTextFile(new URL("./index.ts", import.meta.url));

Deno.test("Telegram admin control requires a verified Super Admin session", () => {
  for (const marker of [
    'request.headers.get("Authorization")',
    "authClient.auth.getUser()",
    '.from("admin_access")',
    "isCentralSuperAdmin(access)",
    'return json(403, { error: "super_admin_required" })',
  ]) if (!source.includes(marker)) throw new Error("Missing Super Admin authorization contract: " + marker);
});

Deno.test("Telegram admin control exposes only status, link creation, and disconnect", () => {
  if (!source.includes('["status", "create_link", "disconnect"]')) throw new Error("Action allowlist is missing");
  if (!source.includes('authClient.rpc("create_telegram_admin_link_challenge")')) throw new Error("Must reuse the one-time challenge RPC");
  if (!source.includes("buildTelegramAdminLink(bot!.username, token)")) throw new Error("Must use the fixed-origin Telegram URL builder");
  if (!source.includes('Deno.env.get("TELEGRAM_BOT_USERNAME")')) throw new Error("Bot username must be read from server configuration");
  if (!source.includes("/^[A-Za-z0-9_]{5,32}$/")) throw new Error("Bot username must be validated before building the Telegram link");
});

Deno.test("Telegram link builder fixes the destination host and validates both inputs", () => {
  const token = "a".repeat(56);
  const parsed = new URL(buildTelegramAdminLink("XPROBOOSTBOT", token));
  if (parsed.protocol !== "https:" || parsed.hostname !== "t.me" || parsed.pathname !== "/XPROBOOSTBOT") {
    throw new Error("Telegram links must use the fixed HTTPS t.me origin and validated bot path");
  }
  if (parsed.searchParams.get("start") !== `adm_${token}`) throw new Error("Link start token is incorrect");
  if ((parsed.searchParams.get("start") || "").length > 64) throw new Error("Telegram start parameter exceeds the 64-character limit");
  for (const username of ["https://evil.example/XPROBOOSTBOT", "bad/name", "a"]) {
    let rejected = false;
    try { buildTelegramAdminLink(username, token); } catch { rejected = true; }
    if (!rejected) throw new Error("Invalid Telegram bot username was accepted");
  }
  let rejectedToken = false;
  try { buildTelegramAdminLink("XPROBOOSTBOT", "not-a-token"); } catch { rejectedToken = true; }
  if (!rejectedToken) throw new Error("Invalid link token was accepted");
});

Deno.test("Telegram admin control uses a separate admin identity mapping", () => {
  if (!source.includes('.from("admin_telegram_accounts")')) throw new Error("Admin identity must be stored separately from employee bot profiles");
  if (!source.includes('.eq("user_id", user.id).eq("is_active", true)')) throw new Error("Status must read only the current active admin mapping");
  if (!source.includes('authClient.rpc("disconnect_telegram_admin_account")')) throw new Error("Disconnect must use the transactional admin unlink RPC");
  if (source.includes('.from("bot_users").update(') || source.includes('.from("bot_users").delete()')) {
    throw new Error("Admin disconnect must never mutate employee or customer bot profiles");
  }
  if (!source.includes("preserved_employee_profile: true")) throw new Error("Disconnect must explicitly preserve the employee profile");
});

Deno.test("Telegram admin connection endpoint never reads or exposes the bot token", () => {
  if (source.includes('Deno.env.get("TELEGRAM_BOT_TOKEN")') || source.includes("BOT_TOKEN")) {
    throw new Error("Bot token rotation must remain outside this browser-facing endpoint");
  }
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
