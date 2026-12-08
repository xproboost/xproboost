# Xpro Boost — Financial Ledger & Supplier Architecture

Status: design proposal only. This document does not apply database changes, change RLS, create credentials, contact suppliers, or enable live money movement.

## 1. Verified current-state findings

Inspected read-only against Supabase project `dmwvdyhmcgxzgcxhseur` on 2026-12-08:

- `public.wallets` stores mutable aggregate fields: `balance`, `total_earned`, `total_withdrawn`, and `pending_withdrawal`, keyed to `bot_users`. A unique constraint exists on `wallets.bot_user_id`.
- `public.withdraw_requests` stores `bot_user_id`, `wallet_id`, `amount`, `status`, payment details, admin note, and timestamps. Its inspected constraints are only its primary key and foreign keys; no amount/status check or uniqueness rule for active requests was found.
- RLS currently allows an authenticated user to INSERT their own `withdraw_requests` row using the linked `bot_users` record. This is not sufficient to reserve funds or prevent multiple pending requests.
- Admin wallet and withdrawal policies allow admin operations; user policies allow viewing their own wallet and withdrawal rows.
- Existing wallet/withdrawal triggers only maintain `updated_at`; no trigger was found that reserves/releases funds atomically.
- `public.orders` contains the order's monetary snapshot fields (`base_amount`, `final_price`, `commission_rate`, `commission_amount`, `booster_profit`, `coupon_discount`).
- `public.order_request_idempotency` has a primary key on `request_id`.
- `public.create_order(..., _request_id uuid)` is the current client-callable order RPC (EXECUTE granted to `anon` and `authenticated`). It is `SECURITY DEFINER` with an empty `search_path`, validates request IDs and inputs, serializes idempotent retries with an advisory transaction lock, calculates prices from active service/game/modifier/coupon rows on the server, and records the order and idempotency key in one database transaction. It supports both authenticated and guest checkout. This is the preferred checkout path, subject to full authorization and integration tests.
- `public.guest_create_order(_payload jsonb)` reads monetary values from its JSON payload, but its inspected EXECUTE ACL grants only `postgres` and `service_role`, not `anon` or `authenticated`. Therefore it was not exposed as a direct client RPC in the inspected ACL. It remains unsafe as a general backend entry point if any trusted service forwards caller-supplied price fields to it; remove or harden it after confirming there are no legitimate service-role callers. Its `search_path` is set to `public`, unlike the safer empty path used by `create_order`.
- No supplier/provider tables were found in the inspected public schema.
- The UI must not be treated as the security boundary. A disabled button does not prevent direct Data API requests.

## 2. Financial ledger target

### Core invariants

1. The ledger is append-only. Posted entries are never edited or deleted; corrections use compensating entries.
2. Every monetary operation has a unique idempotency key and a durable business reference.
3. A balance-changing operation is one database transaction: validate authorization and state, lock affected wallet/account rows, write ledger entries, update cached wallet totals, update the business record, and write an audit event.
4. The database is authoritative. The browser only requests operations and displays results.
5. Amounts are positive fixed-precision numeric values; direction is represented by debit/credit, not by negative amounts.
6. Currency is explicit on every account and ledger transaction. Never combine different currencies in a single balance.
7. No external payment/provider call is made while holding a database transaction open. Use an outbox record and asynchronous worker for external side effects.

### Proposed logical entities (not yet created)

- `ledger_accounts`: owner type/id, account purpose, currency, status.
- `ledger_transactions`: id, idempotency key, operation type, reference type/id, actor, status, created/posted timestamps, metadata.
- `ledger_entries`: transaction id, account id, debit/credit side, positive amount, currency, created timestamp.
- `financial_audit_events`: actor, action, target, reason, before/after references, request id, timestamp.
- `operation_outbox`: event type, payload, unique event key, attempts, next attempt, processed timestamp, last error.

These are conceptual names. Final names and foreign keys must be reconciled against the complete schema and existing migration history before implementation.

### Required atomic RPC operations

- `request_withdrawal`: derive the authenticated user's booster identity server-side; validate positive amount, wallet ownership, minimum/maximum and payment details; lock wallet; ensure available balance; create request; reserve funds; post ledger transaction; return the existing request on idempotent replay.
- `approve_withdrawal`: admin authorization inside the database; lock request and wallet; only transition pending -> approved/processing once; post settlement entries and update aggregates atomically.
- `reject_withdrawal`: admin authorization; lock request and wallet; only transition pending -> rejected once; release reservation exactly once with compensating ledger entries.
- `admin_adjust_wallet`: admin-only, mandatory reason, idempotency key, audit record, balanced ledger entries.
- `refund_order`: verify refundable order state and amount; prevent duplicate refund per order/reference; post reversal entries and update order/refund state atomically.
- `credit_booster_earning`: on verified order completion, post the booster share once, keyed by order id; never rebuild earnings by summing current orders and overwriting balances.
- `reconcile_wallet`: read-only comparison of cached wallet aggregates to ledger-derived balances; report discrepancies without silently rewriting money.

### Security model

- Remove direct authenticated INSERT/UPDATE access to withdrawal state once the replacement RPC is deployed and verified.
- Do not expose ledger tables for direct client writes. Prefer a non-exposed schema for internal ledger objects; explicitly grant only the minimum required operations.
- If a privileged function is genuinely required, use a fixed empty `search_path`, fully-qualified object names, explicit `auth.uid()` and role checks inside the function, revoke default PUBLIC execution, and grant EXECUTE only to intended roles.
- Never trust user-editable JWT metadata for role checks.
- Use row-level locks (`FOR UPDATE`) and unique constraints for concurrency and duplicate protection.
- Keep an immutable audit trail for every admin action, with a required reason for adjustments and manual corrections.
- Run Supabase security/performance advisors and negative authorization tests before release.

## 3. Migration and rollout sequence

1. Inspect all relevant table constraints, indexes, grants, RLS policies, triggers, and every caller of wallet/withdrawal/refund/order functions.
2. Define the ledger schema and operation contracts in a reviewed migration. Do not alter production while this design is under review.
3. Build and test RPCs in a disposable/local or dedicated development database with concurrent-request tests, duplicate-key tests, insufficient-funds tests, rollback tests, and unauthorized direct-API tests.
4. Backfill opening balances only after a documented reconciliation of current wallets and historical orders/withdrawals. Record an opening-balance source and reconciliation sign-off; do not guess historical movements.
5. Deploy additive schema and RPCs first; verify permissions and test through the actual Data API.
6. Switch frontend actions to RPC calls. Keep money-changing buttons unavailable until the database operation is deployed and verified.
7. Remove unsafe direct policies only in the same controlled release after replacement RPC paths pass.
8. Reconcile cached wallet totals against the ledger, monitor exceptions, and only then enable money operations.

## 4. Supplier/provider architecture

### Proposed entities

- `suppliers`: supplier identity, status, supported integration type, health state, support metadata.
- `supplier_credentials`: encrypted/secret references only; never store raw API secrets in browser-readable tables.
- `supplier_products`: supplier product identifier, game/service mapping, region/server, denomination, supplier cost, currency, availability, last verified time.
- `supplier_routes`: mapping from Xpro product/service to eligible suppliers, priority, margin rules, region constraints, enabled state.
- `supplier_orders`: internal order id, supplier id, external reference, idempotency key, request/response metadata with secrets redacted, status, attempt count, timestamps.
- `supplier_balance_snapshots`: supplier-reported balance/currency and observed time; informational until reconciled.
- `supplier_webhook_events`: verified event id, supplier, external reference, payload hash, processing status.
- `supplier_reconciliation_runs`: period, supplier, totals, exceptions, operator and resolution.

### Routing and execution rules

1. Match on game, product/denomination, region/server, account delivery method, and current availability.
2. Compare total landed cost in a normalized currency, including known fees and FX timestamp; never choose on advertised price alone.
3. Enforce configured minimum gross margin and maximum order value. If no eligible supplier meets rules, hold for manual fulfillment rather than guessing.
4. Persist an internal supplier order and idempotency key before dispatch. Send the same key on retries where the supplier API supports it.
5. Distinguish retryable transport/rate-limit/server errors from terminal validation/account errors. Use bounded exponential backoff with jitter.
6. Never automatically retry an ambiguous timeout unless the supplier supports idempotent lookup or status reconciliation; first query by external reference to avoid duplicate fulfillment.
7. Verify webhook signatures and deduplicate event IDs. Webhooks update supplier-order state only after signature and reference validation.
8. Keep supplier cost, customer price, gross margin, FX rate/source/time, and supplier reference as immutable order-time snapshots.
9. Manual supplier fulfillment must use the same state machine and audit trail as API fulfillment.
10. Supplier balance snapshots do not authorize spending. Require explicit credit limits and operator review until the supplier's balance API is verified.

### Supplier order state machine

`queued -> submitted -> processing -> succeeded`

Alternative terminal/exception states: `failed_retryable`, `failed_terminal`, `unknown_reconciliation_required`, `cancelled`, `manual_review`.

No state transition may silently move a customer order to completed. Only a verified supplier success response/webhook or audited manual confirmation can complete fulfillment.

## 5. Immediate blockers and release gates

- Critical: direct INSERT policy on `withdraw_requests` currently permits a request row without a corresponding atomic reservation.
- Critical: current frontend money actions must remain disabled until database-side ledger RPCs exist.
- High: confirm that every checkout path calls `create_order`; search the application and backend for any remaining calls to `guest_create_order`. The latter is not client-callable under the inspected grants, but it accepts caller-provided monetary values and is unsafe if a privileged backend forwards untrusted payload fields.
- High: complete grants, indexes, and migration-history inventory before writing SQL. The corrected constraint inventory found no amount/status validation or pending-request uniqueness constraint on `withdraw_requests`; it did confirm the wallet owner uniqueness constraint.
- High: the PR #34 booster-wallet read uses `.maybeSingle()` without an explicit user filter. This relies on RLS to return only the current booster wallet; verify the exact identity mapping and test two different booster users before merge.
- High: supplier integration must remain sandbox/manual until supplier contracts, country/region coverage, price list, funding terms, refund policy, API idempotency, and test credentials are verified.

## 6. Current release posture

- This branch contains documentation only.
- No production database writes, policy changes, wallet adjustments, supplier API calls, secrets, bot deployments, merges, or production deployments are part of this work.
- Implementation requires a separate reviewed migration and application PR after the complete schema inventory and test environment are available.


## 7. Security-definer function inventory (read-only audit)

The public-schema `SECURITY DEFINER` inventory was checked against function ACLs and function bodies:

- `create_order`: callable by `anon` and `authenticated`; uses an empty `search_path`, explicit validation, server-side pricing, idempotency lock, and database transaction. Retain as the canonical checkout RPC pending integration and negative authorization tests.
- `get_booster_assigned_orders`: callable by `authenticated`; uses an empty `search_path` and filters orders through the caller's `auth.uid()` -> `bot_users.linked_auth_user_id` mapping. Verify this mapping with separate booster accounts in tests.
- `has_role`: callable by `authenticated`; uses an empty `search_path` and requires the supplied user ID to equal `auth.uid()` before checking `user_roles`.
- `validate_coupon`: callable by `anon` and `authenticated`; uses an empty `search_path`. It accepts a client-supplied base amount for coupon preview only. Checkout must continue to recalculate the actual price in `create_order`; never treat this preview response as authoritative.
- `get_public_payment_methods`: callable by `anon` and `authenticated`; uses an empty `search_path` and returns only active payment-method display fields.
- `get_landing_stats`, `get_recent_completed_orders`, `get_top_boosters_public`, and `guest_create_order`: the inspected ACLs grant execution only to `postgres` and `service_role`, not to `anon` or `authenticated`. They are not directly callable through normal client roles under the inspected ACL. The first three use `search_path = public`; keep them unexposed to client roles unless rewritten with an empty path and a minimal, reviewed output contract. `guest_create_order` remains a privileged-backend risk because it trusts payload monetary fields.
- Trigger/event-trigger functions are owned by `postgres` and were not granted to client roles in the inspected ACL.

This is an ACL/body snapshot, not a substitute for runtime tests. Recheck function ACLs after every migration because default EXECUTE grants can change the exposure of new functions.
