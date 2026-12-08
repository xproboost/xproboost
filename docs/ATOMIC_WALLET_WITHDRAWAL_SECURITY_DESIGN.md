# Xpro Boost — Atomic Wallet & Withdrawal Security Design

Status: design only; not a production migration.
Base reviewed: `main` at `aebbfb466fc4d1e28d23728b82b24685cfc6810e`.
Scope: close direct-write paths around wallets and withdrawals before enabling booster payouts.

## 1. Verified current state

Read-only inspection of Supabase project `dmwvdyhmcgxzgcxhseur` found:

- `public.wallets`: `id`, unique `bot_user_id`, `balance`, `total_earned`, `total_withdrawn`, `pending_withdrawal`, timestamps. Monetary columns are numeric and currently default to zero.
- `public.withdraw_requests`: `id`, `bot_user_id`, `wallet_id`, `amount`, `status` (default `pending`), payout method/details, admin note, processing and audit timestamps.
- RLS policies include admin management, owner read, and a direct authenticated-user INSERT policy named `Users create own withdraw_requests`.
- The information_schema grants inspection also reports broad table privileges for both `anon` and `authenticated` on these two tables (including INSERT/UPDATE/DELETE). RLS still applies to row access, but these grants are unnecessarily broad and should be narrowed.
- No production rows were returned for wallets or withdrawal requests during the earlier project inspection; this must be rechecked immediately before any eventual migration.
- `public.guest_create_order(jsonb)` is not executable by browser roles, but its current SECURITY DEFINER definition still has `search_path=public` and trusts financial amounts in its JSON payload. Keep it inaccessible and retire it if repository search confirms no trusted server-side caller.
- `public.create_order(...)` is the current checkout path: server-calculates price, has request-id idempotency, and sets an empty search_path.

No database changes were made during this inspection.

## 2. Target wallet invariants

1. A customer/booster can read only their own wallet and withdrawal history.
2. Browser roles never write wallet balances or withdrawal rows directly.
3. Every withdrawal request is created through one database transaction.
4. The wallet row is locked with `SELECT ... FOR UPDATE` before checking available funds.
5. Available funds are `balance - pending_withdrawal`; request creation must enforce amount > 0 and amount <= available funds.
6. Request creation reserves funds by incrementing `pending_withdrawal` and inserting the request in the same transaction.
7. Approval is a single state transition from pending: decrement `balance` and `pending_withdrawal`, increment `total_withdrawn`, set processing metadata, and append a ledger event atomically.
8. Rejection/cancellation is a single state transition from pending: decrement `pending_withdrawal` only, and append a ledger event atomically.
9. Replayed client requests return the original request and never reserve twice. A request UUID plus a unique constraint is preferred.
10. All money movements are represented in an append-only ledger; corrections are compensating entries, never edits to historical ledger rows.

**Important accounting assumption to validate:** the above reservation model assumes `balance` remains the gross wallet balance until approval and `pending_withdrawal` is the reserved portion. Confirm all existing wallet credit/debit flows and UI calculations before implementation. Do not silently reinterpret existing balances.

## 3. Proposed database objects

### 3.1 Append-only ledger

Proposed `private.wallet_ledger_entries` (non-exposed schema):

- `id uuid primary key`
- `wallet_id uuid not null references public.wallets(id)`
- `bot_user_id uuid not null references public.bot_users(id)`
- `event_type text not null` (earning, withdrawal_reserved, withdrawal_paid, withdrawal_released, admin_adjustment, refund, reversal)
- `amount numeric(14,2) not null` (signed delta to gross balance; reservation/release events may use a separate reserved_delta)
- `reserved_delta numeric(14,2) not null default 0`
- `balance_after numeric(14,2) not null`
- `reserved_after numeric(14,2) not null`
- `reference_type text`, `reference_id uuid`
- `idempotency_key text not null unique`
- `created_by uuid`, `created_at timestamptz not null default now()`

Revoke all direct browser-role access. Add a trigger that rejects UPDATE/DELETE, with operational correction performed through compensating entries.

### 3.2 Withdrawal idempotency

Add a client-generated `request_id uuid` to withdrawal requests (or a dedicated request-key table) with a unique constraint. Scope the key to the authenticated user and reject reuse with a different payload. Do not rely on a UI disabled state for deduplication.

### 3.3 RPC boundary

Implement narrowly granted functions in a non-exposed schema (for example `private`) with fully qualified object references and `SET search_path = ''`:

- `request_withdrawal(request_id, amount, payment_method, payment_details)`
- `approve_withdrawal(withdrawal_id, admin_note)`
- `reject_withdrawal(withdrawal_id, admin_note)`
- optionally `cancel_withdrawal(withdrawal_id)` for the owning user while still pending.

Each function must validate the caller from `auth.uid()`; never accept a caller-supplied `bot_user_id` or `wallet_id` as authority. Resolve the linked `bot_users` record from the authenticated identity. Admin functions must check the trusted `user_roles` table, not user-editable metadata. Revoke EXECUTE from PUBLIC/anon and grant only the minimum required role.

For state transitions, use row locks and conditional updates (`WHERE status = 'pending'`) and assert exactly one row changed. A duplicate approval/rejection must return a safe already-processed result or a stable error without changing balances again.

## 4. Grants and RLS

- Revoke all table privileges on wallets and withdrawals from `anon`.
- Revoke INSERT/UPDATE/DELETE/TRUNCATE/REFERENCES/TRIGGER from `authenticated`.
- Grant only SELECT to authenticated users, backed by owner/admin SELECT policies.
- Remove the `Users create own withdraw_requests` INSERT policy.
- Do not retain broad admin table UPDATE policies if admin writes are moved to RPC; replace with function-based operations.
- Keep `service_role` server-only. Never ship it in frontend environment variables.
- Keep ledger in a non-exposed schema and grant no browser-role access.

Because current policies include admin `FOR ALL`, the migration must explicitly review the effective grants and policies together; RLS alone is not a substitute for privilege minimization.

## 5. Required test matrix (local disposable Supabase only)

### Authorization
- anon cannot read or write wallets/withdrawals.
- authenticated user A cannot read or act on user B's wallet or withdrawal.
- authenticated user cannot insert/update/delete wallet or withdrawal rows directly.
- non-admin cannot approve/reject; admin can only process valid pending requests.
- RPC execution is unavailable to PUBLIC/anon where not needed.

### Accounting and concurrency
- amount null, zero, negative, over-available, NaN/infinite values are rejected.
- two simultaneous requests whose sum exceeds available funds: at most one succeeds.
- duplicate request_id creates one request and one reservation.
- same request_id with different amount or payout details is rejected.
- approve once moves gross balance and reserved balance exactly once.
- reject/cancel once releases reserved balance exactly once.
- simultaneous approve/reject: exactly one terminal transition wins.
- ledger and wallet updates roll back together on any failure.
- ledger rows cannot be updated or deleted by application roles.

### Checkout regression
- client-supplied prices cannot alter `create_order` totals.
- same `request_id` replays the same order.
- cross-user replay conflicts.
- legacy `guest_create_order` remains inaccessible and is removed or safely rewritten only after confirming no trusted caller.

Run `supabase test db` after `supabase db reset` against a disposable local database. Never run the regression suite against production.

## 6. Rollout sequence

1. Inventory every wallet credit/debit path, UI balance calculation, and booster payout trigger.
2. Confirm no live wallet/withdrawal rows or reconcile existing balances before changing semantics.
3. Build and test the schema/RPC migration locally.
4. Add authorization, concurrency, idempotency, and accounting regression tests.
5. Run Supabase security/performance advisors and inspect effective grants.
6. Deploy to a Supabase development branch and run end-to-end tests with two distinct test users.
7. Only after explicit owner approval: schedule production migration, verify backups, apply migration, verify balances and policies, then enable UI actions.
8. Keep manual top-up, manual approval, and withdrawal submission disabled until the full test matrix passes.

## 7. Separate follow-up: supplier routing

After wallet invariants are established, implement suppliers as a separate bounded context: suppliers, supplier products, game/region mappings, routing rules, supplier orders, webhook events, balance snapshots, and reconciliation. Supplier cost must be captured per order as a snapshot. Use idempotent supplier request keys, signed webhook verification, bounded retries, and a manual fallback. Do not connect a live supplier or debit supplier balance without explicit approval.

## 8. Current blockers

- The wallet credit/debit lifecycle and the meaning of `pending_withdrawal` need full repository tracing.
- The original migration file path was not found in the repository using the guessed legacy filename; use the actual repository migration inventory before authoring SQL.
- Supabase has no development branches at the time of inspection.
- pgTAP tests have not yet been run locally.
- Production project must remain unchanged until a reviewed migration and explicit approval exist.
