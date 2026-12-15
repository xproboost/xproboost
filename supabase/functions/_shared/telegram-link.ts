export function buildTelegramAdminLink(username: string, token: string): string {
  const normalizedUsername = username.replace(/^@/, "").trim();
  if (!/^[A-Za-z0-9_]{5,32}$/.test(normalizedUsername)) {
    throw new Error("invalid_telegram_bot_username");
  }
  if (!/^[0-9a-f]{56}$/.test(token)) {
    throw new Error("invalid_telegram_link_token");
  }

  const url = new URL(`/${normalizedUsername}`, "https://t.me");
  url.searchParams.set("start", `adminlink_${token}`);
  return url.toString();
}
