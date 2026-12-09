# Xpro BOOST Discord integration

The Discord integration is an HTTP interactions endpoint hosted as a Supabase Edge Function. It validates every incoming interaction with Discord Ed25519 signatures and a five-minute timestamp window.

## Current user-facing features

- `/menu`: opens the interactive Xpro BOOST menu.
- `/help`: shows safe usage and support guidance.
- `/catalog`: opens a game selector, then a service selector, then service details.
- Buttons navigate back to the menu, help, and catalog.
- A website link points to the canonical URL listed in `public/sitemap.xml`.

All menu responses are ephemeral. The bot reads only active public game and service rows using the Supabase publishable/anon key and existing public-read RLS policies. Prices are shown in USD because `services.base_price` is the USD base amount used by the website pricing flow.

## Required Supabase Edge Function secrets

Set these in Supabase Dashboard → Edge Functions → Secrets. Never commit them or paste their values into chat:

- `DISCORD_PUBLIC_KEY`: Application Public Key from Discord Developer Portal → General Information.
- `DISCORD_APPLICATION_ID`: Application ID from Discord Developer Portal.
- `DISCORD_BOT_TOKEN`: Bot token used only to synchronize global slash-command definitions.

Supabase provides `SUPABASE_URL` and `SUPABASE_ANON_KEY` to the Edge Function. The function does not need or use `SUPABASE_SERVICE_ROLE_KEY`.

## Discord application and server setup

1. In Discord Developer Portal, set the Interactions Endpoint URL to:
   `https://<project-ref>.supabase.co/functions/v1/discord-bot`
2. Invite the application to the intended server with the `applications.commands` scope. Add the `bot` scope only if the server requires a bot member; grant only the minimum permissions needed to post and use commands.
3. Keep the application Public Key, Application ID, and Bot Token in the appropriate Supabase settings/secrets. Never put the Bot Token in browser code, Git, or chat.
4. Deploy the function with JWT verification disabled. Discord does not send Supabase JWTs; the handler performs Ed25519 verification itself.
5. After deployment, the function synchronizes `/help`, `/catalog`, and `/menu`, preserving the other global command definitions returned by Discord.
6. In the server, test `/menu`, choose a game, choose a service, and use the navigation buttons. Also test `/help` and `/catalog`.

## Security boundaries

- No wallet balance, withdrawals, payments, KYC records, private profiles, or order records are read or modified.
- No order is created by Discord. The user is sent to the website and must authenticate there.
- The current implementation is an interactions-only serverless bot. It does not maintain a Discord Gateway/WebSocket connection, monitor ordinary chat messages, detect member joins, assign roles automatically, or moderate messages.
- Server administration features such as ticket channels, role assignment, welcome messages, moderation, and staff-only controls require an explicit server configuration and additional permission review. Do not grant Administrator permission as a shortcut.
- Do not deploy changes to the shared Supabase project or enable additional server permissions without the owner's explicit approval.

## Operational checks

- Edge Function status should be ACTIVE.
- Discord endpoint validation must receive a signed PING and return PONG.
- Check Supabase function logs for errors without logging tokens, signatures, interaction tokens, or personal data.
- Confirm the catalog still respects the public RLS policies for active games and services.
