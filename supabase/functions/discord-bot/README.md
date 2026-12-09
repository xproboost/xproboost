# Xpro BOOST Discord integration

The Discord bot is an HTTP interactions endpoint hosted as a Supabase Edge Function. It validates every incoming interaction with Discord Ed25519 signatures and a five-minute timestamp window.

## User commands and navigation

- `/menu`: opens the interactive Xpro BOOST menu.
- `/help`: shows safe usage and support guidance.
- `/catalog`: opens a game selector, then a service selector, then service details.
- `/publish`: server managers can publish a persistent public menu panel in the current channel.
- Buttons navigate between the main menu, help, and catalog.
- Catalog data is read from active public games and services using the Supabase anon/publishable key and the existing public-read RLS policies.
- Prices are displayed in USD because `services.base_price` is the USD base amount used by the website pricing flow.
- Menu responses are ephemeral; users see their own menu and do not flood public channels.

## Server setup command

The `/setup` command is restricted to members with Manage Server or Administrator permission. It shows a preview first and requires a separate confirmation click before making server changes.

After confirmation, the bot creates only missing resources:

- Public category: `Xpro BOOST` (or a safe alternative name if an existing category is private).
- Public channels: `announcements`, `rules`, `catalog`, `general`, and `support`.
- Private staff category: `Staff Area` (or a private alternative if an existing category is not safely restricted).
- Staff channels: `staff-chat` and `staff-updates`.
- Non-administrative roles: `Xpro Staff` and `Xpro Support` (a separate safe role name is used if an existing same-name role has permissions).

The setup workflow is designed to be repeatable. It does not delete, rename, move, or change permissions on existing resources. Existing staff categories are reused only when @everyone is denied channel visibility and the Xpro Staff role is explicitly allowed. Existing staff channels are reused only when they inherit the private category permissions or have matching explicit restrictions. Staff roles must be assigned manually by a server administrator after setup; no member is automatically granted a role.

Required bot permissions in the target server:

- Manage Channels
- Manage Roles
- View Channels
- Send Messages (for `/publish`)

The bot role must be installed in the server and positioned appropriately in the role hierarchy. Do not grant Administrator as a shortcut. If setup fails partway through, the bot reports the failure and can safely be run again; resources already created are not deleted.

## Required Supabase Edge Function secrets

Set these in Supabase Dashboard → Edge Functions → Secrets. Never commit them or paste their values into chat:

- `DISCORD_PUBLIC_KEY`: Application Public Key from Discord Developer Portal → General Information.
- `DISCORD_APPLICATION_ID`: Application ID from Discord Developer Portal.
- `DISCORD_BOT_TOKEN`: Bot token used to synchronize slash commands and create server resources after an administrator confirms `/setup`.

Supabase provides `SUPABASE_URL` and `SUPABASE_ANON_KEY` to the Edge Function. The function does not need or use `SUPABASE_SERVICE_ROLE_KEY`.

## Discord application setup

1. Set the Interactions Endpoint URL to:
   `https://<project-ref>.supabase.co/functions/v1/discord-bot`
2. Invite the application with the `applications.commands` and `bot` scopes. The `bot` scope is required for `/setup` to create channels and roles.
3. Grant only Manage Channels, Manage Roles, and View Channels to the bot role; never grant Administrator.
4. Store the three Discord values as Supabase secrets only.
5. Deploy the function with JWT verification disabled. Discord does not send Supabase JWTs; the handler performs Ed25519 verification itself.
6. The function synchronizes `/help`, `/catalog`, `/menu`, `/setup`, and `/publish`, preserving other global command definitions returned by Discord.
7. In the server, test `/menu`, select a game, select a service, and test navigation. Run `/publish` as a server administrator in the channel where the permanent menu should appear.
8. Run `/setup` as a server administrator, inspect the preview, and confirm only if the proposed layout is appropriate.

## Security boundaries and current limitations

- No wallet balance, withdrawals, payments, KYC records, private profiles, or order records are read or modified.
- No order is created by Discord. Users are sent to the website and must authenticate there.
- The current implementation is interactions-only. It does not maintain a Discord Gateway/WebSocket connection, monitor ordinary chat messages, detect member joins, assign roles automatically, run moderation, or create individual ticket channels.
- Welcome automation, auto-role assignment, ticket workflows, moderation, staff commands, and private customer/order lookups require separate implementation and permission review.
- The website link uses the canonical URL listed in `public/sitemap.xml`.
- Do not deploy changes to the shared Supabase project or enable additional server permissions without the owner's explicit approval.

## Operational checks

- Edge Function status should be ACTIVE.
- Discord endpoint validation must receive a signed PING and return PONG.
- Check Supabase function logs for errors without logging tokens, signatures, interaction tokens, or personal data.
- Confirm the catalog still respects the public RLS policies for active games and services.
