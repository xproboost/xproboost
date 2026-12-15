# Super Admin Telegram Connection — Design

## Intent
Replace employee-number-based assumptions for the owner's Telegram administration identity with a verified Telegram account link, and give only the active Super Admin controls to inspect, connect, change, and disconnect that account.

## Goals
- Show the configured active Telegram bot username without exposing its token.
- Let only an authenticated active Super Admin create a short-lived account-link challenge.
- Let only that Super Admin disconnect the linked Telegram identity and then link another account.
- Preserve the existing bot_users row and all order, wallet, referral, KYC, and audit history.
- Record disconnects in the existing admin audit log.
- Keep customer, booster, marketer, and Limited Admin Telegram flows unchanged.

## Non-goals
- Do not store Bot Tokens in browser storage, public tables, or project source.
- Do not change the active bot token from the website. Bot token rotation remains a Supabase Edge Function secret-management operation by the project owner.
- Do not change Telegram webhook configuration, production secrets, database schema, or customer records as part of the UI workflow.

## Approaches
1. Reuse the existing one-time Telegram link challenge and add a narrowly scoped authenticated Edge Function for Super Admin status/disconnect. Selected because it preserves the current identity model and needs no new database schema.
2. Add a new browser-managed Telegram identity table. Rejected because it creates a parallel identity source and requires additional RLS/migration risk.
3. Let the browser write bot_users directly. Rejected because it exposes a privileged identity mutation to client-side code.

## Security and compatibility
- Verify the JWT with Supabase Auth and independently verify an active admin_access.access_level = super_admin row on every action.
- Keep Edge Function JWT verification enabled.
- Disconnect by clearing telegram_id and Telegram profile fields while retaining linked_auth_user_id; never delete bot_users. This lets the existing one-time challenge flow attach a replacement Telegram identity to the same canonical profile and preserve history.
- Invalidate outstanding link challenges on disconnect.
- Return only Telegram ID, username, first name, and configured public bot username. Never read, return, or log the bot token in this endpoint.
- Reuse create_telegram_link_challenge and consume_telegram_link_challenge.
