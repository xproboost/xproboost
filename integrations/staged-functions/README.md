# XproBOOST staged bot integrations

These bot backends are intentionally staged outside `supabase/functions`. Do not copy them into the shared Supabase Edge Functions directory or deploy them to the shared project until the owner explicitly approves the production update.

## Telegram

- Function name: `telegram-bot`
- Source: `integrations/staged-functions/telegram-bot/index.ts`
- Required secrets:
  - `TELEGRAM_BOT_TOKEN`
  - `TELEGRAM_WEBHOOK_SECRET`
  - `SUPABASE_SERVICE_ROLE_KEY` (server-side only; never expose in browser code)
- Supabase provides `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
- The handler validates Telegram's `x-telegram-bot-api-secret-token` header and performs server-side role checks.
- Withdrawals and admin withdrawal approval/rejection remain deliberately disabled until the wallet ledger, idempotency, and atomic balance operations are re-verified.
- KYC collects identity-document images and a selfie. Do not enable public onboarding until retention, access controls, and privacy notices are reviewed.

## Discord

- Function name: `discord-bot`
- Staged source: `integrations/staged-functions/discord-bot/index.ts`
- Production source remains unchanged at `supabase/functions/discord-bot/index.ts`.
- Required Supabase Edge Function secrets:
  - `DISCORD_PUBLIC_KEY`: Application Public Key from Discord Developer Portal → General Information.
  - `DISCORD_APPLICATION_ID`: Application ID.
  - `DISCORD_BOT_TOKEN`: Bot token used for command registration and server REST operations after administrator confirmation.
- Supabase provides `SUPABASE_URL` and `SUPABASE_ANON_KEY`. The staged Discord handler does not use `SUPABASE_SERVICE_ROLE_KEY`.

### Implemented staged Discord features

- `/menu`, `/help`, and `/catalog`.
- Interactive game selector, service selector, service details, and navigation buttons.
- Public menu panel publishing with `/publish`; the panel stays unchanged when users click it, and their navigation opens privately.
- Admin-only `/setup` with a preview and explicit confirmation.
- Safe, repeatable server provisioning for public channels, private staff channels, and non-administrative staff/support roles.
- Global slash-command synchronization preserves existing application commands.
- Ed25519 signature verification and a five-minute timestamp window remain enforced.

### Server provisioning behavior

`/setup` is restricted to members with Manage Server or Administrator permission and requires a separate confirmation click. It creates missing resources only:

- Public category: `Xpro BOOST` and channels `announcements`, `rules`, `catalog`, `general`, and `support`.
- Private staff category: `Staff Area` and channels `staff-chat` and `staff-updates`.
- Roles: `Xpro Staff` and `Xpro Support`, created with no administrative permissions.

The workflow does not delete, rename, move, or change existing channels or roles. It reuses a staff category only if @everyone is denied channel visibility and the Xpro Staff role is allowed. Existing staff channels are reused only if they inherit the private category permissions or have matching explicit restrictions. Staff roles must be assigned manually by a server administrator; no member is automatically assigned a role.

Bot permissions required for server setup and publishing:

- Manage Channels
- Manage Roles
- View Channels
- Send Messages

Do not grant Administrator to the bot. The application should be invited with both `applications.commands` and `bot` OAuth scopes. `/publish` also requires Manage Server permission from the invoking user and Send Messages in the current channel.

### Current Discord limitations

The staged implementation is an HTTP interactions endpoint, not a persistent Discord Gateway client. It can handle slash commands and component interactions, and it can call Discord's REST API for confirmed setup/publishing actions. It does not listen to ordinary chat messages, detect member joins, auto-assign roles, run live moderation, or maintain a Gateway/WebSocket session. Those features need a separate persistent runtime and a separately approved hosting plan; do not assume a free host provides an always-on process.

Discord does not read private profiles, orders, wallet balances, withdrawals, payments, or KYC records. It does not create orders or mutate financial records. Users follow the website link and authenticate on the website for account and order operations.

## Safe setup and deployment

1. Keep all tokens and secrets in Supabase Dashboard → Edge Functions → Secrets. Never commit secrets or paste their values into chat.
2. Deploy each staged function to a dedicated non-production Supabase project first.
3. For Discord, set the Interactions Endpoint URL to `https://<project-ref>.supabase.co/functions/v1/discord-bot` and keep JWT verification disabled; the handler validates Discord Ed25519 signatures itself.
4. Invite the Discord application with `applications.commands` and `bot` scopes. Grant only the permissions listed above.
5. Test commands, selectors, public menu publishing, server setup, private staff visibility, and retry/idempotency with a disposable test server.
6. Verify RLS policies, table/column names, error handling, API rate limits, privacy controls, and idempotency before requesting production deployment.
7. Obtain explicit owner approval before updating the shared Supabase project.

## Shared project status

As of 2026-12-09, the shared Supabase project already has active Telegram and Discord Edge Functions from earlier work. The enhanced Discord implementation in this folder is staged only and has not been deployed to the shared project. No staged Telegram changes are included in this Discord work.

No secrets belong in Git, browser code, or chat messages.
