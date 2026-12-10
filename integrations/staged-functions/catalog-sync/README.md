# Xpro BOOST — Live catalog synchronization candidate

This directory is a release candidate copied from the current `main` Edge Function sources and amended for shared catalog price display. It intentionally does not replace the deployed source under `supabase/functions`.

## Data contract

- Supabase `public.games` and `public.services` remain the only catalog source of truth.
- The website writes catalog changes to those tables.
- Telegram and Discord query those same tables when rendering game/service selectors and details. They do not maintain a second catalog or a persistent price cache.
- Prices are stored in USD. The website, Telegram, and Discord obtain the USD→EGP rate from the same `exchange-rate` Edge Function. Both bots cache the rate in memory for at most 30 minutes and fall back to the existing 50 EGP/USD value if the rate endpoint is unavailable. Telegram uses the public anon key for this public rate lookup; its service-role key is never forwarded to the rate endpoint.
- The bots display both USD and EGP so their price representation is consistent regardless of the website's per-browser currency toggle.

## Candidate deployment order (requires owner approval)

1. Complete the production compatibility gate below and validate the required PR #91 migrations in isolated staging.
2. With explicit owner approval, promote the reviewed candidate files into the corresponding `supabase/functions/<function-name>/` directories. Preserve existing configuration and dependencies; do not copy the candidate over live files before this review.
3. Deploy `exchange-rate` first with JWT verification enabled (the website and bots call it using the Supabase public key).
4. Deploy `telegram-bot` and `discord-bot` with JWT verification disabled only because Telegram webhook-secret validation and Discord Ed25519 signature verification are performed inside the handlers. Preserve their existing server-side secrets.
5. Verify website rate retrieval, Telegram `/catalog` and order service selection, Discord `/catalog` and service selection, and that a service price/game activation edit in the website is reflected on the next catalog refresh.
6. Confirm no service-role key is exposed to browser clients. Telegram continues to use its existing server-only service-role key; Discord continues to use the anon key with public catalog RLS.

EGP is a display conversion only. Catalog prices and order calculations remain in the existing USD base currency; this change does not convert or mutate stored order/payment amounts.

No production function, secret, webhook, database schema, or customer data was changed by creating this candidate.


## Production compatibility gate

The candidate is copied from the current repository `main` sources, while the currently deployed Telegram and Discord functions are older versions (Telegram v2, Discord v14; both last updated 2026-12-09). This is an upgrade candidate, not a minimal patch against the deployed files. A full behavior diff and staging smoke test are required before deployment.

The current `main` Telegram flow calls `consume_telegram_link_challenge`. The live production database does not currently expose the Telegram challenge RPCs; those are part of the separate secure order/account-link migration work tracked by PR #91. Therefore **do not deploy this Telegram candidate until that migration is reviewed, applied in an isolated staging environment, and verified**.

At the time this candidate was prepared, the live database contained 12 games, 0 services, 0 packages, and 0 active payment methods. The website's `exchange-rate` invocation also has no corresponding deployed Edge Function yet, so the live website currently falls back to 50 EGP/USD. This candidate adds the missing endpoint but does not deploy it or create catalog/payment data.

## Synchronization behavior

Game and service records are fetched from Supabase on each catalog render, selection, and refresh interaction. A website edit is visible the next time a user opens or refreshes the corresponding bot catalog. Existing already-rendered messages are not proactively edited in place; implementing push updates to old messages would require a separate registry of published message IDs and a carefully scoped notification workflow.
