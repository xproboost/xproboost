# Discord interactions setup

This Edge Function handles Discord slash-command interactions. It verifies every request with Discord's Ed25519 signature before parsing or processing it.

## Supabase secrets

Set `DISCORD_PUBLIC_KEY` to the **Public Key** shown in Discord Developer Portal → Application → General Information. Supabase Edge Functions provide `SUPABASE_URL` and `SUPABASE_ANON_KEY` automatically.

Do not commit bot tokens or secrets to this repository.

## Deploy and configure

1. Deploy this function as `discord-bot` with JWT verification disabled. Discord signs requests with Ed25519; it does not send Supabase JWTs.
2. Set the Discord application's Interactions Endpoint URL to:
   `https://<project-ref>.supabase.co/functions/v1/discord-bot`
3. Create two global application commands in Discord Developer Portal:
   - `help` — no options
   - `catalog` — no options
4. Use Discord's interaction endpoint validation to confirm the PING/PONG handshake succeeds.

The `catalog` command reads only active games and services through the public Supabase key and existing public-read RLS policies. It does not expose private user, order, wallet, or payment data.
