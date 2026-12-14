# Telegram Admin Panel Expansion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Expand the existing Xpro BOOST Telegram bot into a secure, useful admin workspace without creating a second bot or breaking current user journeys.

**Architecture:** Telegram remains a thin adapter over the existing Supabase source of truth. Central admin authorization is checked at every privileged entry point; existing trusted server-side contracts are reused for mutations, while missing contracts fail closed.

**Tech Stack:** Deno TypeScript Supabase Edge Functions, `@supabase/supabase-js@2.49.1`, Telegram Bot API, existing colocated Deno contract tests.

**Spec:** `docs/superpowers/specs/2026-12-14-telegram-admin-panel-design.md`

## Global Constraints

- Canonical Telegram handler: `supabase/functions/telegram-bot/index.ts`.
- Canonical Telegram contract tests: `supabase/functions/telegram-bot/contract.test.ts`.
- Canonical Discord handler: `supabase/functions/discord-bot/index.ts`; do not create staged copies.
- Central platform admin role: `user_roles.role = 'admin'`, resolved through `bot_users.linked_auth_user_id`.
- The existing Supabase project remains the source of truth; no production schema, RLS, grants, secrets, webhook, deployment, or data changes.
- No direct wallet, ledger, payment, payout, refund, escrow, or withdrawal mutation from Telegram.
- Existing callback identifiers and user journeys remain backward compatible.
- All admin callback routes must authorize the actual Telegram sender on every action.
- All list queries must have deterministic ordering and bounded pagination.
- No new dependencies unless an inspected requirement proves they are necessary.

## Review Focus

1. **Unlinked Telegram account:** it must not see or invoke any admin operation.
2. **Stale/revoked admin role:** a role removed after the menu was rendered must be denied on callback execution.
3. **Role lookup/database failure:** authorization must fail closed without leaking protected data.
4. **Forged callback identity or malformed page/filter:** the sender identity must come from the callback update; invalid payloads must not broaden queries.
5. **Untrusted HTML and private KYC/payment data:** text must be escaped and private media/financial evidence must never be returned in ordinary admin list messages.

---

### Task 1: Lock down the existing central admin authorization contract

**Files:**
- Modify: `supabase/functions/telegram-bot/index.ts`
- Test: `supabase/functions/telegram-bot/contract.test.ts`

**Interfaces:**
- Preserve the existing `isAdmin(botUserId: string): Promise<boolean>` behavior contract.
- Every admin callback route must receive the resolved `cbUser.id` from the Telegram sender and authorize against current central roles before reading protected records or performing an action.

- [ ] **Step 1: Add failing contract tests** for linked admin access, unlinked user denial, stale role denial at callback time, role lookup failure denial, and callback payloads that attempt to supply another user's ID.
- [ ] **Step 2: Run the Telegram contract suite** with `deno test --allow-read supabase/functions/telegram-bot/contract.test.ts`; confirm the new assertions fail for the missing or insufficient guard, not due to test setup.
- [ ] **Step 3: Implement the smallest authorization-boundary correction** in the canonical handler. Do not trust callback-supplied identity; use the authenticated sender's resolved bot user and fail closed on lookup errors.
- [ ] **Step 4: Re-run the contract suite** and confirm all authorization cases pass.
- [ ] **Step 5: Inspect all admin callback prefixes** (`admin_`, `adm_`, and any additional discovered prefixes) and add a contract assertion that every privileged route is behind the same guard.

### Task 2: Build a navigable admin home while preserving existing menus

**Files:**
- Modify: `supabase/functions/telegram-bot/index.ts`
- Test: `supabase/functions/telegram-bot/contract.test.ts`

**Interfaces:**
- Preserve `getMenuKeyboard(userType: string, showAdmin = false)`.
- Keep the existing callback `admin_panel`; add new callback identifiers with a unique `admin_` prefix and explicit handlers.

- [ ] **Step 1: Add failing tests** proving client, booster, marketer, and seller menus remain unchanged for non-admins and each eligible linked admin receives the admin entry.
- [ ] **Step 2: Add failing routing tests** for admin home, back-to-home, refresh, and unknown admin callback handling.
- [ ] **Step 3: Implement a compact admin-home keyboard** for overview, boosters/applications, orders, users, KYC status, and announcements. Keep existing customer menus and callback IDs intact.
- [ ] **Step 4: Implement route handling** that authorizes the sender before rendering any admin section.
- [ ] **Step 5: Run the Telegram contract suite** and inspect the generated callback strings for uniqueness and Telegram payload length.

### Task 3: Complete bounded read-only platform overview and user/booster monitoring

**Files:**
- Modify: `supabase/functions/telegram-bot/index.ts`
- Test: `supabase/functions/telegram-bot/contract.test.ts`

**Interfaces:**
- Admin views are Telegram renderers over existing Supabase tables/queries; do not add a schema or new RPC in this task.
- Use fixed page sizes and stable `created_at` plus `id` ordering for list views.

- [ ] **Step 1: Add failing contract tests** for overview metrics, empty states, query error states, page bounds, and deterministic list ordering.
- [ ] **Step 2: Run the targeted Deno tests** and confirm they fail on the missing view/contract.
- [ ] **Step 3: Implement bounded overview queries** using only verified existing tables/columns and display aggregate counts, not private row payloads.
- [ ] **Step 4: Implement paginated booster and user summaries** with minimal fields, status labels, and explicit refresh/back controls.
- [ ] **Step 5: Verify that unlinked/non-admin callback users cannot reach these views** and rerun the contract suite.

### Task 4: Complete admin order monitoring and safe KYC review handoff

**Files:**
- Modify: `supabase/functions/telegram-bot/index.ts`
- Test: `supabase/functions/telegram-bot/contract.test.ts`

**Interfaces:**
- Preserve the existing `adminShowOrders` flow and its current callback compatibility.
- KYC list views show status and safe metadata only unless the existing private-media signer contract is verified.

- [ ] **Step 1: Add failing tests** for order filters, invalid filters, page bounds, stable ordering, refresh, and admin callback re-authorization.
- [ ] **Step 2: Add failing tests** proving KYC list messages never include raw storage paths, Telegram file URLs, signed URLs, ID photos, selfie photos, or untrusted HTML.
- [ ] **Step 3: Extend existing order monitoring** without changing order/payment/assignment state transitions.
- [ ] **Step 4: Add a KYC review/status view** that exposes only safe status and review metadata; route any media review to an already-approved private signer only after verifying its server-side admin authorization.
- [ ] **Step 5: Run the contract suite** and inspect rendered text/keyboard payloads for privacy and pagination regressions.

### Task 5: Audit and expose safe operational actions

**Files:**
- Modify: `supabase/functions/telegram-bot/index.ts`
- Test: `supabase/functions/telegram-bot/contract.test.ts`

**Interfaces:**
- Reuse existing broadcast and notification workflows where authorization and input handling are verified.
- Any new state-changing action must call an existing trusted atomic server-side contract; if none exists, render it as unavailable and record the gap.

- [ ] **Step 1: Add failing tests** for broadcast authorization, HTML escaping, message length limits, confirmation flow, and failure reporting.
- [ ] **Step 2: Inventory existing audit-log facilities** and write a test for the chosen append-only audit contract if one exists; do not create a table/migration in this slice.
- [ ] **Step 3: Implement safe admin operational actions** (read-only status, announcements/broadcast only if existing safe implementation passes tests) and confirmation for any supported reversible operation.
- [ ] **Step 4: Explicitly deny direct wallet/withdrawal/payment/escrow mutations** and add regression tests for those blocked action classes.
- [ ] **Step 5: Run the complete Telegram contract suite** and verify no sensitive values enter logs or messages.

### Task 6: Full regression, review, and handoff

**Files:**
- Review: `supabase/functions/telegram-bot/index.ts`
- Review: `supabase/functions/telegram-bot/contract.test.ts`
- Review: repository Telegram/Discord CI workflow files (read-only)

- [ ] **Step 1: Run** `deno test --allow-read supabase/functions/telegram-bot/contract.test.ts`.
- [ ] **Step 2: Run** the repository's exact Telegram/Discord Edge Function CI command(s), discovered from the current workflow files; do not invent or substitute a partial command.
- [ ] **Step 3: Run** the relevant TypeScript/lint, quality gate, security, and build checks defined by the repository.
- [ ] **Step 4: Inspect the full diff** for callback compatibility, authorization at each boundary, HTML escaping, privacy leaks, unbounded queries, secret leakage, and unrelated edits.
- [ ] **Step 5: Update** `docs/project-memory/CURRENT_STATUS.md`, `docs/project-memory/NEXT_STEPS.md`, and `docs/project-memory/CHANGELOG.md` with verified commit, PR, and CI evidence only.
- [ ] **Step 6: Open one focused Draft PR** to `main`; do not merge or deploy. Ask the owner to test the Telegram bot only after a separately approved deployment.

## Deferred follow-on slices

These are intentionally not mixed into the first Telegram panel PR:

1. Shared admin operation contracts and Discord central-role parity, tracked under the existing XPR-6.
2. Website-driven feature registry for enabling/disabling/reordering buttons and capabilities across website, Telegram, and Discord.
3. New games/XP/levels/achievements and related moderation controls.
4. Production rollout, webhook/secrets, schema/RLS changes, and live end-to-end tests — each requires its own explicit approval.

## Self-review

- Spec coverage: admin identity, menu, overview, boosters/users, orders, KYC privacy, safe operations, backward compatibility, and release boundary each have a task.
- Step granularity: every task starts with a failing test, verifies RED, implements one focused behavior, and verifies GREEN.
- Type consistency: the existing `isAdmin(botUserId: string): Promise<boolean>` and `getMenuKeyboard(userType: string, showAdmin = false)` contracts are preserved; callback routes use the resolved sender's `cbUser.id`.
- Review focus: all five high-risk input classes are attached to the task that owns their behavior.
- Scope: Discord parity, dynamic feature registry, and new games are deferred to follow-on slices to keep the first PR reviewable and independently testable.
