# XproBOOST staged bot integrations

This directory keeps reference copies and work-in-progress bot backends separate from production. The enhanced Discord backend has now been promoted to `supabase/functions/discord-bot/index.ts` and deployed to the shared Supabase project. Telegram remains unchanged in production; its staged copy is not deployed.

## Telegram

- Function: `telegram-bot`
- Source: `integrations/staged-functions/telegram-bot/index.ts`
- Secrets: `TELEGRAM_BOT_TOKEN`, `TELEGRAM_WEBHOOK_SECRET`, and server-side-only `SUPABASE_SERVICE_ROLE_KEY`.
- Supabase supplies `SUPABASE_URL` and `SUPABASE_ANON_KEY`.
- Withdrawals and admin withdrawal approval/rejection remain disabled until wallet-ledger and atomic-balance behavior is re-verified.
- KYC image collection must not be enabled publicly until document retention, access controls, and privacy notices are reviewed.

## Discord

- Function: `discord-bot`
- Reference copy: `integrations/staged-functions/discord-bot/index.ts`
- Production source: `supabase/functions/discord-bot/index.ts`
- The production Discord function is active as Supabase Edge Function version 3.
- Required Edge Function secrets: `DISCORD_PUBLIC_KEY`, `DISCORD_APPLICATION_ID`, and `DISCORD_BOT_TOKEN`.
- Supabase supplies `SUPABASE_URL` and `SUPABASE_ANON_KEY`. The staged Discord handler does not use the service-role key.
- The website URL is read from the canonical sitemap entry: `https://xproboost.vercel.app/`.

### Member experience — buttons first

- `/menu` is a one-time entry point to the interactive panel; after `/publish` the public panel is reusable through buttons.
- Public panel buttons open private navigation responses so one member's selections do not overwrite the shared panel.
- Game catalog → game selector → service selector → service details and pricing.
- Rich Discord embed cards use a neon/premium color system, concise sections, icons, and optional game artwork from HTTPS `games.banner_url` / `games.image_url`.
- Help center, website links, and private support-ticket creation are available from the panel.
- Support tickets are private to the requesting member, the bot, and the configured support/staff role. A member can have only one open ticket at a time.
- Ticket channels are not auto-deleted. Staff should close them manually after resolving the issue.

### Admin dashboard — button driven

The admin dashboard is opened from the menu and checks Discord permissions on every action:

- Server overview: approximate member count, channel count, role count, and open support-ticket count.
- Safe server setup preview and confirmation.
- Channel tools: create a public community channel; create a private staff room; deny or restore the @everyone send-message permission in the current channel. Roles with an explicit send-message allow may still post while @everyone is locked.
- Role tools: create a non-administrative `Xpro Community` role and assign/remove it for a selected member while preserving the member's other roles.
- Publish the reusable public menu panel in the current channel.
- Member moderation: choose a member from a Discord user selector, then select timeout (10 minutes), kick, or ban. Every moderation action requires a second confirmation click and a matching Discord permission.

### Server setup behavior

`/setup` or the admin dashboard setup button creates missing resources only:

- Public category `Xpro BOOST` with `announcements`, `rules`, `catalog`, `general`, and `support`.
- Private category `Staff Area` with `staff-chat` and `staff-updates`.
- `Xpro Staff` and `Xpro Support` roles with zero administrative permissions.

Existing resources are not deleted, renamed, moved, or edited. A staff category is reused only when its permission overwrites deny @everyone and explicitly allow the Xpro Staff role without extra role visibility grants. Staff roles must be assigned manually by a server administrator.

### Required bot permissions

Grant only the permissions needed for enabled functions:

- View Channels
- Send Messages
- Manage Channels
- Manage Roles
- Moderate Members
- Kick Members
- Ban Members

Do not grant Administrator to the bot. Its role must be high enough in the role hierarchy to manage the channels and roles it creates and members it moderates. Invite scopes must include `bot` and `applications.commands`. The existing installation may need its permissions updated through Discord's app authorization flow if it lacks these permissions.

### Security boundaries

- Every interaction is validated with Discord Ed25519 signatures and a five-minute timestamp window.
- Catalog reads use the Supabase public key and existing RLS policies for active games/services only.
- No wallet, withdrawal, payment, KYC, private profile, or order data is read or modified.
- The Discord bot does not create orders or process payments.
- Channel/role creation is additive; existing resources are not destructively modified.
- Moderation actions are permission-checked and require a separate confirmation.
- Logs do not include bot tokens, interaction tokens, signatures, or message contents.

### Runtime limitations

This is an HTTP Discord Interactions endpoint, not a persistent Discord Gateway/WebSocket client. It handles slash-command entry points, buttons, select menus, and REST operations. It does not listen to ordinary chat messages, member-join events, voice-state events, or run continuous live moderation/anti-spam. Welcome automation, event listeners, and real-time anti-spam require a persistent Gateway runtime and a host that supports an always-on process; do not assume an always-on free tier.

Discord's native UI does not support a fully custom 3D interface. The implementation uses a 3D-inspired visual style through rich embeds, colors, icons, and button layouts. Actual 3D artwork can be added as banner assets later.

## Deployment and first test

1. Keep secrets in Supabase Dashboard → Edge Functions → Secrets. Never commit or paste their values.
2. Ensure the Discord bot is installed in the target server with the permissions listed above.
3. Deploy the reviewed staged function to the existing Supabase project only after explicit owner approval; keep `verify_jwt=false` because the handler validates Discord signatures itself.
4. Confirm Discord Interactions Endpoint URL is `https://<project-ref>.supabase.co/functions/v1/discord-bot`.
5. Open `/menu` once, then use the **إدارة السيرفر** button → **نشر لوحة البوت** to publish the permanent button panel in the chosen channel.
6. Test the catalog, support ticket, admin overview, setup preview, channel controls, role creation, and moderation only with authorized test accounts.
7. Verify bot permissions and role hierarchy. If Discord returns 403, update the bot's server permissions; do not grant Administrator as a shortcut.

## Shared project status

The shared Supabase project currently has active Telegram and Discord functions from earlier work. The enhanced Discord backend in this directory is staged and has not yet been deployed to the shared project. Telegram and all financial workflows are unchanged.
