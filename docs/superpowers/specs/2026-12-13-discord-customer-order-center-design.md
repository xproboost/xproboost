# Discord Customer Order Center — Design

**Date:** 2026-12-13  
**Repository:** `xproboost/xproboost`  
**Target branch:** `feature/discord-customer-order-center`  
**Base:** `84fa8c4fab88ace44c062d037360b9425c02279b`

## Intent

Upgrade the existing private Discord `/orders` command from a one-shot list of the latest ten orders into a usable, read-only customer order center. Customers should be able to page through their own orders and open a specific order to inspect its current status and basic order facts without leaving Discord. This is the first customer-facing Discord improvement; it does not replace the website as the order-creation or payment authority.

## What exists today

- The Discord Edge Function already verifies signed Discord interactions and has a private `/orders` command.
- `/orders` resolves the caller by `bot_users.discord_id`, then filters orders by that profile's `bot_user_id`.
- The current response shows up to ten recent orders as text and links to the website account page.
- Discord components, paginated catalog patterns, `componentResponse`, and static contract tests already exist in `supabase/functions/discord-bot/index.ts` and `contract.test.ts`.
- The current command rejects guild-context use and directs customers to DM, which is retained.

## Goals

1. Keep order data private to the linked Discord account.
2. Show a bounded page of the customer's recent orders with navigation.
3. Let the customer select one order and view its details and status.
4. Re-check ownership on every component interaction; never trust an order ID supplied by a component alone.
5. Keep all actions read-only. Creating orders, paying, cancelling, changing status, and staff workflows remain outside this change.
6. Preserve current slash commands, existing server setup behavior, and unrelated Discord resources.

## Non-goals

- No database schema changes or new migrations.
- No changes to Telegram, website order creation, checkout, payments, wallet, commissions, or admin order management.
- No production deployment or secrets changes as part of this branch.
- No exposing customer orders in a server channel.

## Approaches considered

1. **Keep the flat ten-order list.** Lowest risk, but does not solve the lack of pagination or order-level inspection.
2. **Build a private, read-only order center in the existing Edge Function (chosen).** Reuses the existing Discord interaction handler, Supabase service-role access, component helpers, and linked-account ownership model. This is the smallest end-to-end increment and avoids a second service or schema.
3. **Move order experiences to a new Discord service or create a cross-platform order API first.** Better separation for a later platform-wide workflow, but unnecessarily expands this first increment and increases deployment and integration risk.

## Proposed experience

- `/orders` in a DM: show the first page (five recent orders), total count, concise status/price/date, a select menu for order details, and previous/next controls when applicable.
- Selecting an order: show its service/package, short order reference, status, quantity, final price, and creation date; include a back-to-list control.
- Navigation and detail components are bound to the initiating Discord user. Every detail query is scoped by both the resolved `bot_user_id` and the selected order ID.
- If the account is not linked, keep the existing link-account call to action. If the page is empty or stale, show a clear empty/retry response.
- Arabic remains the default. Preserve the existing locale mechanism where available.

## Security and data rules

- Keep `/orders` DM-only.
- Resolve the caller from the signed Discord interaction's user ID, then resolve their linked `bot_users.id`.
- For detail reads, query `orders` with both `id = selectedOrderId` and `bot_user_id = resolvedBotUserId`; a forged or stale component must never return another user's order.
- Bind component actions to the invoking Discord user and reject mismatched users before any database read.
- Do not include notes, guest contact data, payment proof, credentials, or internal commission/profit fields.
- Do not add write operations or change existing RLS/database policies.

## Acceptance criteria

- A linked customer can page through their own orders and select an order for detail.
- A user without a linked account sees the existing account-link guidance.
- A user cannot use a copied/forged component or order ID to read another customer's order.
- Guild invocation remains blocked.
- Empty pages and stale page selections return safe, understandable responses.
- Existing Discord command registrations and all unrelated routes remain intact.
- The Discord contract test suite passes; the complete repository test suite and applicable CI checks are run before proposing merge.
