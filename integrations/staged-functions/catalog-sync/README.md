# Xpro BOOST — Live catalog synchronization candidate

This directory is a release candidate copied from the current `main` Edge Function sources and amended for shared catalog price display. It intentionally does not replace the deployed source under `supabase/functions`.

## Data contract

- Supabase `public.games` and `public.services` remain the only catalog source of truth.
- The website writes catalog changes to those tables.
- Telegram and Discord query those same tables when rendering game/service selectors and details. They do not maintain a second catalog or a persistent price cache.
- Prices are stored in USD. The website, Telegram, and Discord obtain the USD→EGP rate from the same `exchange-rate` Edge Function. Both bots cache the rate in memory for at most 30 minutes and fall back to the existing 50 EGP/USD value if the rate endpoint is unavailable.
- The bots display both USD and EGP so their price representation is consistent regardless of the website's per-browser currency toggle.

## Candidate deployment order (requires owner approval)

1. Deploy `exchange-rate/index.ts` as the `exchange-rate` function.
2. Deploy `telegram-bot/index.ts` with its existing Telegram secrets preserved.
3. Deploy `discord-bot/index.ts` with its existing Discord secrets preserved.
4. Verify website rate retrieval, Telegram `/catalog` and order service selection, Discord `/catalog` and service selection, and that a service price/game activation edit in the website is reflected on the next catalog refresh.
5. Confirm no service-role key is exposed to browser clients. Telegram continues to use its existing server-only service-role key; Discord continues to use the anon key with public catalog RLS.

No production function, secret, webhook, database schema, or customer data was changed by creating this candidate.
