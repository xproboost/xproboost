# Live Supabase Security Audit Refresh

**Snapshot:** 2026-12-14 (read-only refresh after PR #154)  
**Repository baseline:** `c4b0d0d2520fdbf2675d792da3f90dc327fa8f81`  
**Supabase project:** `dmwvdyhmcgxzgcxhseur`  
**Method:** read-only PostgreSQL catalog queries, live Security Advisor, and comparison with the current GitHub migration.

This is a supplemental snapshot to [LIVE_SUPABASE_RLS_ADMIN_AUDIT_2026-12-14.md](./LIVE_SUPABASE_RLS_ADMIN_AUDIT_2026-12-14.md). It records the refreshed counts and reconciles a broader `has_role` scan with the admin-only policy count.

## Repository validation

After PR #154 merged, all six post-merge checks on this exact main commit completed successfully:
- Vite Build
- Xpro BOOST Quality Gate
- Supabase Local Database Tests / pgTAP
- CodeQL Security Analysis
- Dependency Security Audit
- Project Memory Validation

These are repository/local-database checks; they do not prove that a migration has been applied to the live Supabase project.

## Refreshed live RLS inventory

- **37 public policies across 32 tables** contain an admin-role predicate `has_role(..., 'admin')`.
- A broader predicate scan returned **38 policies** because it also includes one booster-only auction visibility policy using `has_role(..., 'booster')`. That extra policy is not an admin policy and must not be migrated as one.
- Two Storage SELECT policies continue to use the legacy admin role: payment-proof reads and role-application-evidence reads.
- The live `public.has_role(uuid, app_role)` SECURITY DEFINER helper still checks the caller's own `user_roles` row and does not consult `admin_access`.
- The live `public.has_admin_permission(text, uuid)` helper checks active central admin grants, allows Super Admin or the requested permission, and constrains a non-service caller to their own user ID.

The 37 admin policies are not a homogeneous permission set. Several are `ALL` policies. In particular, `user_roles`, wallet/withdrawal/escrow data, KYC, evidence, bot-user records, orders, and chat require operation-by-operation treatment. Do not globally replace `has_role(..., 'admin')` with a central permission helper.

## SECURITY DEFINER and effective EXECUTE refresh

The live catalog currently contains **28 SECURITY DEFINER functions in public** and one in the private schema. Effective role checks for the 28 public functions show:
- **3** executable by `anon`
- **15** executable by `authenticated`
- **25** executable by `service_role`

These counts overlap; they are not additive. The Security Advisor independently reports 3 anon-callable and 15 authenticated-callable public SECURITY DEFINER functions. The three anon-callable functions remain the public checkout/payment/coupon surface:
- `create_order(...)`
- `get_public_payment_methods()`
- `validate_coupon(text,numeric)`

The current advisor also reports:
- **5 RLS-enabled tables with no policies**: `private.wallet_ledger_entries`, `public.discord_link_challenges`, `public.order_creation_rate_limits`, `public.order_request_idempotency`, and `public.telegram_link_challenges`. Preserve this default-deny posture unless a concrete client access requirement is established.
- **Leaked password protection disabled** in Auth. This is a separate Auth setting; no change was made.

## Confirmed production exception: withdrawal processing

The live `public.process_withdrawal(...)` function still uses the legacy admin-role check and does **not** call `has_admin_permission('withdrawals', ...)`.

The repository migration `20261214105000_enforce_backend_admin_scopes.sql` (PR #152) is still absent from the live migration ledger at this snapshot. Therefore:
- Limited Admin withdrawal processing is **not enabled in production**.
- The passing PR #154 pgTAP case validates the intended behavior in the local test database only.
- Do not claim that the new `withdrawals` scope controls production withdrawal processing until the migration has been staged, verified against real workflows, and separately approved for production release.

## Next implementation order

1. Build a policy-by-policy matrix of table, command, predicate, actor, and intended central scope. Separate the one booster-only policy from the 37 admin policies.
2. Preserve customer, booster, employee, owner, and service-role paths while designing narrow SELECT/INSERT/UPDATE/DELETE rules.
3. Keep role assignment Super Admin-only or behind a narrow role-management RPC; `users` scope must never authorize arbitrary `user_roles` writes.
4. Keep wallet ledger writes and financial transitions inside narrowly authorized atomic RPCs; test approval, rejection, retries, and legacy-withdrawal reconciliation separately.
5. Review KYC/evidence privacy and chat participant/employee access before changing those policies.
6. Add Storage-specific tests for payment proofs and role-application evidence.
7. Test every affected path locally and in staging before any production migration.

## Release boundary and platform note

This refresh used read-only production metadata queries only. No live schema, policies, records, roles, grants, Auth settings, secrets, Edge Functions, webhooks, or deployments were changed.

Supabase's current changelog notes that CLI v3 is local-by-default and confirms hosted changes; use the documented CLI version and explicitly review any hosted release step. See [Supabase breaking-change changelog](https://supabase.com/changelog?types=breaking-change) and [RLS documentation](https://supabase.com/docs/guides/database/postgres/row-level-security).
