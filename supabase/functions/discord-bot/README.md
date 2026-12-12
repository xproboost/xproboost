# Xpro BOOST Discord Bot — Production

This Supabase Edge Function handles Discord interactions for the Xpro BOOST Discord application. It validates each request with Discord Ed25519 signatures and a five-minute timestamp window before processing commands or components.

## Supabase secrets

Set these under Supabase Dashboard → Edge Functions → Secrets. Never commit or paste secret values into chat:

- `DISCORD_PUBLIC_KEY`: Application Public Key from Discord Developer Portal → General Information.
- `DISCORD_APPLICATION_ID`: Discord Application ID.
- `DISCORD_BOT_TOKEN`: Bot token used to register application commands and perform explicitly requested server REST actions.

Supabase provides `SUPABASE_URL` and `SUPABASE_ANON_KEY`. The Discord function uses the public key and existing RLS policies to read active games and services. It does not use `SUPABASE_SERVICE_ROLE_KEY`.

## Discord application configuration

1. Set the Interactions Endpoint URL to:
   `https://<project-ref>.supabase.co/functions/v1/discord-bot`
2. Keep Supabase Edge Function JWT verification disabled. Discord does not send Supabase JWTs; this handler verifies Discord's Ed25519 signature itself.
3. Invite the application with `bot` and `applications.commands` scopes.
4. Grant the bot only the permissions needed for the enabled controls:
   - View Channels
   - Send Messages
   - Read Message History
   - Manage Server (required to configure native Community Onboarding)
   - Manage Channels
   - Manage Roles
   - Moderate Members
   - Kick Members
   - Ban Members
5. Place the bot's role high enough to manage the roles and members it is authorized to manage. Do not grant Administrator as a shortcut.

## Button-first member experience

The slash commands are fallback entry points:

- `/menu`: open the interactive menu.
- `/help`: open the help center.
- `/catalog`: open the game/service catalog.
- `/link token:<code>`: link the current Discord identity to the signed-in Xpro BOOST account using a short-lived, one-time website challenge.
- `/setup`: open the safe server setup preview.
- `/publish`: publish the reusable public panel in the current channel.

After an administrator publishes the public panel, members can use buttons and select menus without typing commands. Their selections open private responses so they do not overwrite the shared public panel.

The menu includes:

- Game → service → details navigation.
- Rich embed cards with premium/neon colors, icons, and optional HTTPS game artwork from `games.banner_url` or `games.image_url`.
- Website links and a help center.
- Private support-ticket creation, with one open ticket per member.

## Admin control panel

The admin dashboard checks permissions again on every interaction:

- Server overview: approximate member count, channels, roles, and open ticket count.
- Safe server setup preview and explicit confirmation.
- Channel controls: create a public community channel, create a private staff room, and deny/restore the @everyone send-message permission in the current channel. Roles with explicit send-message allows may still post while @everyone is locked.
- Role controls: create the non-administrative `Xpro Community` role and assign/remove it for a selected member while preserving the member's other roles.
- Publish the reusable public menu panel.
- Member moderation: select a member, then choose 10-minute timeout, kick, or ban. Every moderation action requires a separate confirmation and the matching Discord permission.

## Smart member onboarding

When the server has Community enabled, the safe `/setup` flow configures Discord's native Community Onboarding. New members are asked to choose:
- Their account type: customer, booster, seller, marketer, or partner.
- Their preferred language: Arabic or English.
- The games they want to follow or provide services for.

The selected answers assign non-administrative roles and opt members into the corresponding language lounge and game channels. Game roles/channels are generated from active games in Supabase (up to the Discord prompt option limit). Members can revisit Discord's Channels & Roles area to change their selections. The `/preferences` command and the **تخصيص تجربتي / My Preferences** button show the member's currently assigned Xpro account, language, and game roles privately, then guide them to Discord's native Customize screen to update their choices. Main menu, help, catalog, game, and service screens use Arabic or English based on the member's assigned `Xpro • Arabic` / `Xpro • English` role. Channel names remain server-wide and are not translated per member.

The `/workspace` command and **مساحة عملي / My Workspace** button open a personalized member dashboard. During setup, the bot provisions private role-specific workspaces for boosters, sellers, customers, marketers, and partners, and links each onboarding account choice to its matching channel. The workspace dashboard shows the member's available role channels and selected game spaces. These Discord spaces are community/support areas; order processing, seller listings, booster payouts, and referral accounting remain on the authenticated website and are not performed by this Discord panel.

The setup adds five additional public starter channels so the onboarding configuration can meet Discord's minimum of seven default channels, including at least five where @everyone can view and send messages. Game and language channels are role-gated; they are not exposed to members who did not select them.

Discord's native onboarding UI handles the join-time questions and channel selection. This HTTP interactions endpoint does not receive Gateway member-join events. Community must be enabled on the server, and the bot needs Manage Server plus Manage Roles and Manage Channels to configure onboarding. Channel names remain server-wide; the language choice controls access to language-specific areas, while bot message localization is a separate enhancement.

## Safe server setup

`/setup` or the admin dashboard creates missing resources only:

- Public `Xpro BOOST` category with `announcements`, `rules`, `catalog`, `general`, and `support`.
- Private `Staff Area` category with `staff-chat` and `staff-updates`.
- `Xpro Staff` and `Xpro Support` roles with zero administrative permissions.

New public channels receive explicit @everyone visibility permissions. Newly created `announcements` and `rules` channels are read-only for @everyone and writable by the Xpro Staff role. New staff channels deny @everyone visibility and explicitly allow Xpro Staff.

Existing channels and roles are not deleted, renamed, moved, or edited. Existing staff categories/channels are reused only when their visibility overwrites are safe. Staff roles must be assigned manually; no member is automatically granted a staff role.

## Support tickets

Tickets are private to the requester, the bot, and the configured non-administrative support/staff role. The bot prevents a member from opening a second ticket while their existing ticket remains open. Tickets are not auto-deleted; staff should close them manually after resolving the issue.

## Website account linking

Members can open **Preferences → ربط حساب Discord** or visit `/account/link-discord` while signed in to the website. The page creates a random one-time token through the authenticated `create_discord_link_challenge()` RPC. The member enters that token in `/link token:<code>` in a private DM with the bot. The global command is registered for the bot-DM context only; the handler also rejects guild-channel invocations. This prevents exposing the bearer token in a public server channel.

The handler validates the Discord Ed25519 request before it calls `consume_discord_link_challenge()`. The database stores only the SHA-256 token hash, expires challenges after 10 minutes, allows one active challenge per website account, and consumes each token once. The Discord ID is stored as a unique text Snowflake on the canonical `bot_users` identity. A Discord identity already linked to another account, or a website account already linked to a different Discord identity, is rejected. Ambiguous duplicate profiles are not merged or deleted automatically.

The consumer RPC is executable only by `service_role`; the bot calls it with `SUPABASE_SERVICE_ROLE_KEY` only after Discord Ed25519 signature and timestamp verification. It accepts the high-entropy bearer token and a validated Discord Snowflake; the raw token is never stored or logged. Supabase Edge Functions provide the legacy `SUPABASE_SERVICE_ROLE_KEY` environment variable by default. Verify it is available in the project's function runtime; if it is absent, account linking fails closed. Never paste the key into source control or expose it to the browser. The command response is ephemeral. Apply the migration and pass the local database security tests before deploying this function. No production migration or live bot deployment is performed by this PR.

## Security boundaries

- Discord requests require valid Ed25519 signatures and fresh timestamps.
- Catalog reads use the Supabase public key and the existing RLS policies for active games/services.
- No wallet, withdrawal, payment, order, KYC, or private account data is read or modified.
- The Discord bot does not create orders or process payments.
- Moderation and role changes are permission-checked; moderation requires a separate confirmation.
- Tokens, interaction tokens, signatures, and message contents are not written to application logs.

## Runtime and visual limitations

This is an HTTP interactions endpoint, not a persistent Discord Gateway/WebSocket client. It handles commands, buttons, select menus, and REST operations. It does not monitor ordinary chat messages, detect member-join or voice-state events, or run continuous real-time anti-spam. Those features require a persistent Gateway runtime and a host that supports an always-on process.

Discord does not support a fully custom 3D interface inside bot messages. The bot uses a 3D-inspired premium style through rich embeds, color, icons, and interactive button layouts. Actual image artwork can be added as hosted assets later.

## First test

1. If `/menu` is not visible yet, run the already-registered `/help` or `/catalog` once. That first interaction starts the new function and synchronizes the new commands; then refresh the command picker and select `/menu`.
2. From the main menu, click **إدارة السيرفر** → **نشر لوحة البوت** to publish the reusable panel in the current channel.
3. Open the panel and test the catalog, help, and support-ticket buttons.
4. As a server manager, open **إدارة السيرفر** to test overview, setup preview, channel tools, role tools, and member moderation.
5. If a server action returns a permissions error, update the bot role permissions listed above. Do not grant Administrator as a workaround.


## Restored moderator commands — 2026-12-12

The production interaction handler also registers these moderator commands:

- `/admin`: opens the existing private server control panel.
- `/stats`: runs the live Discord server overview (members, channels, roles, and support-ticket counts).
- `/vip member action`: grants or removes the existing `VIP` / `Xpro VIP` role. The role must exist exactly once, must not be managed, and must not carry elevated permissions. The bot still relies on Discord role hierarchy.
- `/unban user_id`: removes a server ban by Discord user ID. Requires Ban Members.
- `/announce message`: posts an official embed to the single unambiguous private staff-updates channel created by /setup. Mentions are disabled and the message is limited to 1,800 characters.
- `/search scope query`: opens the authenticated admin orders or customers page with the query prefilled. Discord does not receive or expose private order/customer records; the website's admin role check remains authoritative.
- `/referral`: opens the existing Xpro BOOST Telegram bot, where `/referral` returns the current Telegram account's personal code, commission rate, and referral link. Direct display inside Discord is intentionally deferred until Discord-to-Xpro account linking exists.

These commands are permission-gated both at registration and at runtime. They do not create a VIP role, alter role permissions, or bypass Discord hierarchy. Command synchronization also reconciles stale definitions and option schemas for matching command names while preserving unrelated commands already registered on the application.

## Features intentionally not claimed as complete

- The Discord `/referral` command is a safe handoff to Telegram; showing a user's personal code directly inside Discord still requires verified Discord-to-Xpro account linking and narrowly scoped server-side access.
- The existing HTTP interactions endpoint supports slash commands, buttons, select menus, and REST actions. It does **not** receive Gateway member-join events. Native Community Onboarding is configured by `/setup`, and the server provisions a `welcome-الترحيب` channel. Setup assigns that channel as Discord's system channel only when the server has no system channel already; an existing system channel is preserved. Setup also posts one persistent branded welcome panel with catalog, help, preferences, and website buttons, and checks message history to avoid duplicates. New members therefore see Discord's native join notification plus the persistent welcome panel; a custom personalized message per member still requires a separate persistent Gateway worker with the Guild Members intent and an always-on host.
- `/setup` remains the server-structure and native-onboarding setup command. `/publish` remains the separate command for publishing/updating the public Xpro BOOST panel. Existing server content is preserved; setup does not delete or rename existing resources.
