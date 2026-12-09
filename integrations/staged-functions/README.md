# XproBOOST staged bot integrations

These files are intentionally staged outside `supabase/functions`. Repository instructions prohibit putting bot backend changes in the auto-deployed Supabase functions directory until the owner approves shared-backend deployment. Do not move or deploy these files to production without that approval.

## Telegram

Function name after approved deployment: `telegram-bot`

Required Supabase Edge Function secrets:
- `TELEGRAM_BOT_TOKEN` — token from BotFather.
- `TELEGRAM_WEBHOOK_SECRET` — random secret used to authenticate Telegram webhook requests.
- `SUPABASE_URL` — project URL.
- `SUPABASE_SERVICE_ROLE_KEY` — server-side only; never expose in the browser.
- `SUPABASE_ANON_KEY` — used for user-session authentication in protected bot actions.

The handler validates Telegram's `x-telegram-bot-api-secret-token` header for incoming updates and checks authenticated user roles for protected operations. It also contains webhook self-registration logic. Before deployment, verify the referenced database tables and role checks against the current production schema, then test with a dedicated bot and a non-production webhook.

## Discord

Function name after approved deployment: `discord-bot`

Required Supabase Edge Function secrets:
- `DISCORD_PUBLIC_KEY` — public key from the Discord Developer Portal.
- `SUPABASE_URL` — project URL.
- `SUPABASE_ANON_KEY` — publishable/anon key for read-only catalog queries.

The handler verifies Discord Ed25519 request signatures and responds to the PING handshake. It currently implements `/help` and `/catalog`. Register these application commands in the Discord Developer Portal after the function URL is approved and deployed. The Discord bot token is not read by this handler; keep it out of this function unless a separate outbound-bot workflow is implemented.

## Deployment gate

1. Owner adds secrets directly in Supabase Dashboard → Edge Functions → Secrets.
2. Confirm table availability and RLS behavior for the bot's catalog queries.
3. Deploy to a non-production/test project first.
4. Verify Telegram webhook delivery and Discord PING + slash-command response.
5. Obtain explicit owner approval before deployment to the shared production Supabase project.

No secrets belong in Git, frontend environment variables, or chat messages.
