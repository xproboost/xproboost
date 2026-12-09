# XproBOOST staged bot integrations

These integrations are intentionally staged outside `supabase/functions`. Repository rules prohibit placing bot backend changes in the auto-deployed Supabase functions directory until the owner explicitly approves deployment to the shared backend. Do not move or deploy these files to production without that approval.

## Current implementation

### Telegram

- Function name: `telegram-bot`
- Source: `integrations/staged-functions/telegram-bot/index.ts`
- Required Edge Function secrets:
  - `TELEGRAM_BOT_TOKEN` — token from BotFather.
  - `TELEGRAM_WEBHOOK_SECRET` — random 1–256 character secret using only Telegram-supported characters (A-Z, a-z, 0-9, underscore, hyphen).
  - `SUPABASE_SERVICE_ROLE_KEY` — server-side only; never expose in the browser.
- Supabase provides `SUPABASE_URL` and `SUPABASE_ANON_KEY` to Edge Functions.
- The handler checks Telegram's `x-telegram-bot-api-secret-token` header and applies server-side role checks for privileged operations.
- Webhook registration is implemented in the handler.
- **Withdrawals and admin withdrawal approval/rejection are deliberately disabled** until the wallet ledger, idempotency, and atomic balance operations have been re-verified against the current production schema. No withdrawal request or balance mutation is performed by these blocked callbacks.
- KYC currently collects identity-document images and a selfie. Do not enable public onboarding until retention, access controls, and privacy notices for these sensitive documents are reviewed.

### Discord

- Function name: `discord-bot`
- Source: `integrations/staged-functions/discord-bot/index.ts`
- Required Edge Function secret: `DISCORD_PUBLIC_KEY` — Public Key from Discord Developer Portal → Application → General Information.
- Supabase provides `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
- The handler verifies every request using Discord Ed25519 signatures, responds to PING, and implements `/help` and `/catalog`.
- The current handler is an interaction endpoint; it does not require a Discord bot token for these two commands. Keep the bot token private and do not add it to this function unless a separate outbound Gateway workflow is implemented.

## Setup checklist

1. Create the bot/application in BotFather and Discord Developer Portal. Keep bot tokens private.
2. In Supabase Dashboard → Edge Functions → Secrets, add the required secrets above. Never commit them to Git, frontend environment variables, or chat.
3. Deploy each function to a dedicated non-production Supabase project first:
   - `telegram-bot`: enable JWT verification only if your Telegram webhook endpoint is designed to send Supabase JWTs. Telegram sends its own secret-token header, so this handler must use `verify_jwt=false` and enforce the webhook secret itself.
   - `discord-bot`: use `verify_jwt=false`; the handler validates Discord's Ed25519 signature itself.
4. Telegram webhook URL: `https://<project-ref>.supabase.co/functions/v1/telegram-bot`. Register it with `setWebhook` using the same `TELEGRAM_WEBHOOK_SECRET` value.
5. Discord Interactions Endpoint URL: `https://<project-ref>.supabase.co/functions/v1/discord-bot`. Validate the endpoint's PING/PONG handshake.
6. Register the global Discord application commands from `discord-bot/commands.json` in the Developer Portal or through Discord's application-commands API.
7. Test registration, catalog reads, user linking, and order notifications with test accounts and non-production data. Do not test payments, wallet debits, or withdrawals against live balances.
8. Verify RLS policies, table/column names, error handling, rate limits, privacy controls, and idempotency before requesting production deployment.
9. Obtain explicit owner approval before deployment to the shared production Supabase project.

## Deployment gate

At the time this branch was prepared, the connected Supabase project had no deployed Edge Functions. No function has been deployed and no production configuration has been changed.

No secrets belong in Git, browser code, or chat messages.
