# Discord Customer Order Center Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Turn the existing private Discord `/orders` response into a paginated, read-only order center with owner-checked order details.

**Architecture:** Extend the existing Discord Edge Function interaction flow; do not introduce another service or database migration. Reuse its Supabase service-role client, component helpers, signed interaction context, and linked `bot_users.discord_id` mapping. Each component interaction re-resolves the caller's linked profile and scopes every order query to that profile.

**Tech Stack:** Deno, TypeScript, Supabase Edge Functions, Discord Interactions API, existing Deno contract tests.

**Spec:** `docs/superpowers/specs/2026-12-13-discord-customer-order-center-design.md`

## Global Constraints

- Work only on `feature/discord-customer-order-center`, based on `84fa8c4fab88ace44c062d037360b9425c02279b`; do not commit to `main`.
- Keep `/orders` DM-only; never return customer order data in a guild channel.
- Every order read must be scoped by the caller's resolved `bot_users.id`.
- Detail reads must filter by both selected order ID and resolved `bot_user_id`.
- Never expose notes, guest contact, payment proof, credentials, commission, or booster-profit fields.
- No database migrations, schema changes, Telegram changes, or payment/order write actions.
- Preserve all existing command definitions and unrelated routes.
- Do not deploy to Supabase Production or change secrets.

## Review Focus

- Forged or copied component IDs from a different Discord user must be rejected before data is returned.
- A selected order belonging to another profile must return no order detail.
- An order deleted or made inaccessible between page render and selection must show a safe stale-selection message.
- Empty order history and a page index beyond the new total must not crash or expose stale content.
- Guild invocation and unlinked Discord accounts must preserve their existing safe responses.

---

### Task 1: Add the owner-bound order-list contract

**Files:**
- Modify: `supabase/functions/discord-bot/contract.test.ts`
- Modify: `supabase/functions/discord-bot/index.ts`

**Interfaces:**
- Consumes: existing `getSupabaseServiceRole()`, `button()`, `selectMenu()`, `row()`, `interactionMessage()`, `componentResponse()`, and `bot_users.discord_id` lookup.
- Produces: `getDiscordOrderList(interaction, page)` returning a Discord message payload for one page of the caller's orders; page size is 5.

- [ ] **Step 1: Write failing contract tests** asserting that the order list uses exact-count bounded range pagination, includes previous/next controls, and binds navigation/select controls to the caller's Discord ID.
- [ ] **Step 2: Run the contract test and verify it fails** because the new order-list behavior is absent.
- [ ] **Step 3: Implement the minimal paginated list helper** and route `/orders` through it, retaining DM-only and unlinked-account responses.
- [ ] **Step 4: Run the contract test and verify it passes.**
- [ ] **Step 5: Commit** as `feat(discord): paginate private customer orders`.

### Task 2: Add owner-checked order details

**Files:**
- Modify: `supabase/functions/discord-bot/contract.test.ts`
- Modify: `supabase/functions/discord-bot/index.ts`

**Interfaces:**
- Consumes: Task 1 component ID conventions and linked-profile resolution.
- Produces: `getDiscordOrderDetail(interaction, orderId)` returning only an order belonging to the current caller.

- [ ] **Step 1: Write failing contract tests** asserting that the detail route checks the component's Discord user ID and queries by both order ID and `bot_user_id`.
- [ ] **Step 2: Run the contract test and verify it fails** for the missing detail route/ownership checks.
- [ ] **Step 3: Implement the detail payload and select-menu route**. Display only order reference, service/package, status, quantity, final price, and creation date. Do not include notes or private/payment/internal accounting fields.
- [ ] **Step 4: Run the contract test and verify it passes.**
- [ ] **Step 5: Commit** as `feat(discord): add private order detail view`.

### Task 3: Harden navigation and preserve compatibility

**Files:**
- Modify: `supabase/functions/discord-bot/contract.test.ts`
- Modify: `supabase/functions/discord-bot/index.ts`

**Interfaces:**
- Consumes: Task 1 list and Task 2 detail helpers.
- Produces: safe previous/next/back routes with stale-page handling and explicit compatibility coverage.

- [ ] **Step 1: Write failing contract tests** for guild rejection, stale/invalid page values, stale order selection, and preserving the existing `orders` command registration.
- [ ] **Step 2: Run the contract test and verify it fails** on any missing guard.
- [ ] **Step 3: Implement minimal guards and back-to-list navigation**; clamp or reject invalid page values without leaking data.
- [ ] **Step 4: Run the contract test and verify it passes.**
- [ ] **Step 5: Commit** as `test(discord): cover private order center access boundaries`.

## Final Verification

- Run: `deno test supabase/functions/discord-bot/contract.test.ts`
  Expected: all Discord contract tests pass.
- Run: `npm test -- --run`
  Expected: repository Vitest suite passes.
- Run: `npm run typecheck`
  Expected: TypeScript project check passes.
- Run: `npm run lint`
  Expected: ESLint reports no errors.
- Inspect the final diff and verify only the two planned Discord files changed for implementation (plus this design and plan documentation).
- Do not deploy or merge in this plan. Prepare a pull request for review after checks pass.
