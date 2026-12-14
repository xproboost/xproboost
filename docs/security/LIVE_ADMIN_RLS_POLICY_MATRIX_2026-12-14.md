# Live Admin RLS Policy Matrix — 2026-12-14

## Purpose and scope

This document records the live production inventory of the 37 public policies whose expressions contain a legacy `has_role(..., 'admin')` check, across 32 tables. It is an inventory and proposed migration map, not authorization to change production. The inventory was read from `pg_policies` on Supabase project `dmwvdyhmcgxzgcxhseur` on 2026-12-14.

The broad scan of all policies mentioning `has_role` returns additional participant/employee checks and one booster-only active-auction visibility policy. Those are not admin policies and must not be mechanically rewritten as admin policies.

## Global invariants

1. Never replace all legacy checks with one generic `has_admin_permission` predicate. Each table and SQL command needs its own scope and row-level conditions.
2. A route guard is not a database security boundary. Browser clients must be denied by RLS even when they bypass the UI.
3. Do not grant broad `ALL` access to Limited Admin scopes. Split SELECT/INSERT/UPDATE/DELETE and use narrow RPCs for privileged state transitions.
4. `user_roles` remains Super Admin-only; a `users` grant must never permit arbitrary role assignment.
5. Wallet, withdrawal, escrow, and ledger transitions stay inside atomic, audited backend operations. Do not grant direct financial writes.
6. Preserve customer, booster, and assigned-employee paths. Participant checks are not admin policies and must be independently retained.
7. `SECURITY DEFINER` functions require explicit identity/permission checks, locked `search_path`, and restricted EXECUTE grants. Prefer invoker security when it can meet the requirement.
8. KYC and role-application evidence contain sensitive identity information. Scope the read surface deliberately; avoid returning identity image URLs in broad list queries.
9. Storage object policies for payment proofs and application evidence are separate from table RLS and must be audited independently.
10. Do not apply any migration, change Auth settings, deploy Edge Functions, or alter secrets/webhooks in production without separate explicit approval.

## Policy inventory and proposed treatment

The scope column is a design proposal to be validated against the actual page, bot, and RPC callers before implementation. “No direct write” means the operation should move behind a narrow backend operation rather than granting table mutation to a Limited Admin.

| # | Table | Live policy | SQL command | Proposed scope / treatment |
|---:|---|---|---|---|
| 1 | `activity_logs` | Admins can manage activity_logs | ALL | `analytics` or `dashboard` read-only for Limited Admin; append-only audit writes remain backend-owned. No generic ALL. |
| 2 | `auction_bids` | Admins manage bids | ALL | No existing dedicated auction scope confirmed. Preserve bidder ownership; administrative review via dedicated operation after scope decision. |
| 3 | `auctions` | Admins manage auctions | ALL | No existing dedicated auction scope confirmed. Separate public/booster visibility from admin management; bounded catalog-like CRUD only after explicit scope mapping. |
| 4 | `booster_games` | Admins manage booster_games | ALL | `users` for booster-game assignment only if UI path confirms; preserve booster self-service ownership. |
| 5 | `booster_gamification` | Admins manage gamification | ALL | `users` for bounded booster management or `analytics` for read-only metrics; reward mutations must be audited. |
| 6 | `booster_ratings` | Admins manage ratings | ALL | `users` read-only moderation; rating creation remains customer-owned and immutable to ordinary admins unless a narrow moderation RPC is approved. |
| 7 | `bot_users` | Admins manage bot_users | ALL | `users` read-only profile/booster monitoring; identity linking and account flags require narrow audited operations. |
| 8 | `broadcasts` | Admins manage broadcasts | ALL | `broadcast` scope; separate read, draft/create, update, and publish. Publishing must validate scope server-side. |
| 9 | `chat_messages` | Participants can send messages | INSERT | Not an admin-only policy. Keep sender identity and room-participant checks; do not replace employee/customer branches with admin scope. |
| 10 | `chat_messages` | Users can update read status | UPDATE | Preserve participant-only read-receipt semantics; any support moderation action must be a separate narrow operation. |
| 11 | `chat_messages` | Users can view room messages | SELECT | `support` may add scoped support visibility, but customer and assigned-employee room checks remain mandatory. |
| 12 | `chat_rooms` | Admins can create rooms | INSERT | `support` scope with constrained participant/assignment validation; no arbitrary room creation. |
| 13 | `chat_rooms` | Admins can update rooms | UPDATE | `support` scope with explicit allowed columns and assignment constraints; no unrestricted room reassignment. |
| 14 | `chat_rooms` | Users can view their rooms | SELECT | `support` may add scoped support read; retain client/assigned-employee participant visibility. |
| 15 | `discount_coupons` | Admins manage discount_coupons | ALL | `catalog` bounded CRUD; coupon redemption/validation stays in server-side logic. |
| 16 | `discount_tiers` | Admins manage discount_tiers | ALL | `catalog` bounded CRUD; preserve pricing invariants and audit price-impacting changes. |
| 17 | `disputes` | Admins manage disputes | ALL | `support` scoped read; status/financial resolution through audited operation with dispute-specific transitions. |
| 18 | `dynamic_modifiers` | Admins manage dynamic_modifiers | ALL | `catalog` bounded configuration CRUD with validation and audit. |
| 19 | `escrow_transactions` | Admins manage escrow | ALL | Financial data: no direct Limited Admin writes. Read only by explicitly authorized finance/withdrawals workflow; transitions via atomic RPC. |
| 20 | `games` | Admins manage games | ALL | `catalog` bounded CRUD; preserve public active-catalog reads and validate references before delete. |
| 21 | `kyc_verifications` | Admins manage KYC | ALL | Sensitive identity data. Proposed `users`-scoped queue only after privacy review; review status/notes via narrow audited operation, not broad UPDATE. Avoid fetching photo URLs until review detail is opened. |
| 22 | `marketplace_accounts` | Admins manage marketplace | ALL | No confirmed dedicated marketplace scope. Separate account-owner operations from any admin support access; review fields before mapping to `users`. |
| 23 | `orders` | Admins manage orders | ALL | `orders` scope for admin paths, with employee and booster paths preserved. Financial/order-state transitions stay constrained and server-validated. |
| 24 | `packages` | Admins manage packages | ALL | `catalog` bounded CRUD; changes affecting existing orders must not mutate historical order snapshots. |
| 25 | `payment_methods` | Admins manage payment_methods | ALL | Payment configuration is high impact. Keep Super Admin-only unless a separately approved restricted configuration workflow exists. |
| 26 | `profiles` | Admins can update all profiles | UPDATE | `users` read/update only for an explicit safe column allowlist; never permit role, balance, or security-sensitive field changes. |
| 27 | `profiles` | Admins can view all profiles | SELECT | `users` scoped read with data minimization; retain self-profile access. |
| 28 | `referral_codes` | Admins manage referral_codes | ALL | `users` read-only operational support; code creation/deactivation through constrained audited operation. |
| 29 | `referral_earnings` | Admins manage referral_earnings | ALL | Financial records: read only if needed; no direct Limited Admin writes. Earnings adjustments require audited financial RPC. |
| 30 | `referrals` | Admins manage referrals | ALL | `users` scoped read; preserve referral ownership and immutable attribution. Corrections via audited operation only. |
| 31 | `role_application_evidence` | Admins manage role application evidence | ALL | Sensitive evidence: restricted read only to authorized review path; no direct Limited Admin writes or broad evidence access. |
| 32 | `role_application_games` | Admins manage selected application games | ALL | `users` review read; applicant-owned selection remains immutable after submission except through a constrained review workflow. |
| 33 | `role_applications` | Admins manage role applications | ALL | `users` review queue with narrow approve/reject operation; preserve applicant ownership and evidence privacy. |
| 34 | `services` | Admins manage services | ALL | `catalog` bounded CRUD; preserve active/public listing behavior and historical order references. |
| 35 | `user_roles` | Admins can manage roles | ALL | Super Admin-only. Keep all writes behind owner safeguards/narrow role-management operations; never map to `users`. |
| 36 | `wallets` | Admins manage wallets | ALL | Financial data: scoped read only where required; no direct wallet writes. Balance changes only through atomic ledger-backed RPCs. |
| 37 | `withdraw_requests` | Admins manage withdraw_requests | ALL | `withdrawals` scoped read; approve/reject/process only through atomic audited RPCs with backend permission checks. |

## Separate non-admin policies that must remain distinct

- `auctions` / `Boosters view active auctions`: SELECT for active auctions with the caller's booster role. This is not an admin grant.
- `chat_messages` participant policies: INSERT, SELECT, and read-status UPDATE include customer/assigned-employee/employee checks. These are conversation access rules, not generic admin access.
- `chat_rooms` participant SELECT: clients and assigned employees retain their own room access.
- Any policy using `has_role(..., 'employee')` must be evaluated independently; do not remove it when changing admin authorization.

## Confirmed KYC production facts

- Table columns: `id`, `bot_user_id`, `full_name`, `email`, `id_photo_url`, `selfie_photo_url`, `status`, `admin_notes`, `created_at`, `updated_at`.
- `bot_user_id` is UNIQUE and references `bot_users(id)` with `ON DELETE CASCADE`.
- Existing policies: legacy-admin ALL; customer-owned SELECT; customer-owned INSERT.
- Existing trigger updates `updated_at`.
- Current `AdminKYC.tsx` selects `*` (including identity photo URLs) and directly updates `status` and `admin_notes`; it then invokes the Telegram bot notification action.
- `has_admin_permission(text, uuid)` checks active central `admin_access` grants. `has_role` checks the caller's legacy `user_roles` row only.
- The production migration ledger still does not contain PR #152's backend-scope migration. Limited Admin withdrawal processing must not be represented as active in production.

## Implementation sequence

1. Trace every table to all browser pages, RPCs, Telegram/Discord handlers, Edge Functions, triggers, and Storage buckets before changing the policy.
2. Start with KYC as a vertical slice: decide the identity-data read boundary, implement an operation-specific review endpoint, preserve Telegram notifications, add positive/negative tests for Super Admin, `users`-scoped Limited Admin, unrelated Limited Admin, ordinary user, and anonymous caller.
3. For any SQL migration, generate the filename using the installed Supabase CLI's `supabase migration new <name>` command in the project workspace; do not hand-invent a migration timestamp. Validate against a disposable local/staging database and run Supabase advisors before opening the PR.
4. Add one scope/table family at a time. Do not globally replace legacy policies.
5. Keep migrations in GitHub PRs only until reviewed and separately approved for production.
6. Re-audit the live policy inventory after an approved release and compare effective grants, not just policy text.

## Production release boundary

This matrix is documentation only. No production schema, policy, grant, data, Auth configuration, secret, webhook, Edge Function, or deployment was changed while preparing it.
