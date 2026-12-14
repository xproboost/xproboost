# Live Supabase RLS and Central Admin Audit

**Audit date:** 2026-12-14  
**Repository baseline:** `d3b15790950f62ef0ae3da3e116b1b52ce6c727f`  
**Supabase project:** `dmwvdyhmcgxzgcxhseur` (metadata only; no secrets or customer records included)  
**Method:** read-only catalog queries against the connected Supabase project, compared with migrations on GitHub.

## Executive findings

1. All inspected `public` tables have Row Level Security enabled. No public table without RLS was found in the live table inventory.
2. There are **37 public RLS policies across 32 tables** whose predicates still depend on `has_role(..., 'admin')`.
3. The live `public.has_role(uuid, app_role)` function is SECURITY DEFINER with an empty search_path and only returns true when the supplied user ID equals `auth.uid()` and that same user has the requested row in `public.user_roles`. It does not consult `public.admin_access`.
4. The live `public.has_admin_permission(text, uuid)` helper does consult `admin_access`, is restricted to the caller (or service role), and is executable by authenticated/service_role but not anon.
5. Live `admin_access` aggregate: one active Super Admin, zero active Limited Admins. The one active Super Admin also has the legacy `admin` role. No individual identifiers are recorded here.
6. The live migration ledger currently ends at `20261214104000_grant_limited_admin_by_telegram_id`. The repository migration `20261214105000_enforce_backend_admin_scopes.sql` from PR #152 is **not recorded as applied** in the live project.
7. Two Storage SELECT policies also still use legacy `has_role(..., 'admin')`: payment proofs and role-application evidence. Owner-only upload/read policies remain separate.
8. No ordinary views were returned in `public` by the inspected catalog query.

## Public tables with legacy admin-policy predicates

- `activity_logs`
- `auction_bids`
- `auctions`
- `booster_games`
- `booster_gamification`
- `booster_ratings`
- `bot_users`
- `broadcasts`
- `chat_messages`
- `chat_rooms`
- `discount_coupons`
- `discount_tiers`
- `disputes`
- `dynamic_modifiers`
- `escrow_transactions`
- `games`
- `kyc_verifications`
- `marketplace_accounts`
- `orders`
- `packages`
- `payment_methods`
- `profiles`
- `referral_codes`
- `referral_earnings`
- `referrals`
- `role_application_evidence`
- `role_application_games`
- `role_applications`
- `services`
- `user_roles`
- `wallets`
- `withdraw_requests`

## Security interpretation

The legacy policies are not automatically equivalent to the new central scope model. Because `has_role` checks the caller's own legacy role, Limited Admin grants do not automatically satisfy these policies. Conversely, replacing every occurrence with a broad `has_admin_permission` check would be unsafe: several policies grant `ALL` operations over financial, identity, role-assignment, and evidence tables.

In particular:

- `user_roles` writes must not be granted merely by the `users` scope; that could create privilege-escalation paths.
- `wallets`, `withdraw_requests`, and financial/escrow data need narrow read/write boundaries and must preserve atomic RPC workflows.
- KYC and role-application evidence require privacy-aware read access and tightly controlled review transitions.
- Chat policies combine customer/assigned-employee access with admin access. The employee and participant paths must remain intact.
- Storage policies need separate scope-aware read decisions without weakening owner-folder restrictions.
- SECURITY DEFINER functions and triggers must be audited independently; RLS policies alone do not constrain code running with definer privileges.

## Required implementation sequence

1. Map every legacy admin policy to one of the eight central scopes and classify its allowed operations (SELECT/INSERT/UPDATE/DELETE). Do not assign a scope by table name alone.
2. Trace the website, Telegram and Discord handlers that read/write each affected table. Identify mutations that must move behind narrow RPCs rather than broad table policies.
3. Add scope-aware policies while preserving customer, booster, employee, owner and service-role workflows. Keep Super Admin behavior explicit.
4. Audit SECURITY DEFINER RPCs, triggers, function EXECUTE grants, Storage policies and any dynamic SQL paths.
5. Add pgTAP regression cases for Super Admin, each relevant Limited Admin scope, missing/inactive scope, ordinary user, employee, anonymous caller and lookup failure.
6. Validate on an isolated local Supabase database and staging first. Compare migration ledger and schema before any production release.

## Release boundary

This audit performed read-only metadata queries only. It did not apply migrations, change policies, alter production data, grant/revoke roles, modify secrets, deploy Edge Functions, change webhooks, or deploy the website/bots. Production rollout requires a separate explicit release approval after the full regression suite passes.


## Supabase Security Advisor findings (live, 2026-12-14)

The connected project's Security Advisor returned four lint categories:

1. **RLS enabled, no policy (INFO): 5 tables**
   - `private.wallet_ledger_entries`
   - `public.discord_link_challenges`
   - `public.order_creation_rate_limits`
   - `public.order_request_idempotency`
   - `public.telegram_link_challenges`

   These tables appear to be internal ledger, rate-limit, idempotency, and account-link challenge stores. No policy is not itself a vulnerability: with RLS enabled and no applicable policy, direct client access is denied. Preserve this default-deny posture unless a specific client-facing use case is proven.

2. **SECURITY DEFINER callable by anon (WARN): 3 functions**
   - `public.create_order(...)`
   - `public.get_public_payment_methods()`
   - `public.validate_coupon(text,numeric)`

   Review of the live function bodies indicates these are public-facing flows: guest order creation, public active payment-method lookup, and coupon validation. `create_order` validates required request/service, guest contact, quantities/modifiers, rate-limits by actor, verifies active service/payment method, and binds retries to the request identity/contact hash. Do not revoke anon access without replacing the guest checkout flow. Keep these functions under ongoing abuse/rate-limit review and add explicit anonymous regression tests.

3. **SECURITY DEFINER callable by authenticated (WARN): 15 functions**
   - Includes order completion, Telegram/Discord link challenge creation, assigned booster order lookup, public payment methods, limited-admin grant/activation/list helpers, central permission helpers, withdrawal request/processing, and coupon validation.
   - Body review found explicit identity/role/owner checks in the inspected privileged functions: `confirm_order_completion` binds the actor to the linked order owner (or service role to the matching actor); `grant_limited_admin`, `set_limited_admin_active`, and `list_admin_access` require Super Admin; `has_admin_permission` constrains the requested user to the caller (or service role); `request_withdrawal` requires the caller's booster role and linked bot identity.
   - **Production exception:** live `process_withdrawal` still checks legacy `has_role(v_user_id, 'admin')`, not the central `withdrawals` scope. This is consistent with the live migration ledger not containing PR #152 migration `20261214105000_enforce_backend_admin_scopes.sql`. Limited Admin withdrawal processing therefore is not active in production and must remain unavailable until the migration is reviewed, staged, and separately approved for release.
   - The advisor warning is a call-surface inventory, not proof that each function is exploitable. Keep only intended caller roles and validate function bodies, ownership checks, EXECUTE ACLs, and regression tests together. Revoking one role while leaving PUBLIC/default grants can be ineffective; inspect effective privileges for both `anon` and `authenticated`.

4. **Leaked password protection disabled (WARN)**
   - Auth currently does not reject passwords known to be compromised through HaveIBeenPwned checks.
   - This is an Auth project setting, not a database migration. No setting was changed. Enablement should be reviewed as a separate Auth configuration change and tested against sign-in/sign-up UX before production activation.

## Additional policy and privilege observations

- The live `profiles` admin policies target the `public` role, but their predicate calls `has_role(auth.uid(),'admin')`; the helper returns false when `auth.uid()` is null. The owner policies also bind to `auth.uid() = user_id`. Do not misread the policy role target as unconditional anonymous access.
- `user_roles` has a broad legacy admin `ALL` policy. It must remain Super Admin-only or be replaced with a narrowly designed role-management RPC; the `users` scope must never directly grant arbitrary role writes.
- Direct table grants exist for `anon` on several public tables, but RLS still applies. Table grants and RLS predicates must be reviewed together; neither alone describes effective access.
- The private ledger and challenge/idempotency tables have no policies and therefore remain default-deny for client roles. Keep wallet ledger writes inside trusted database functions.

## Updated risk priority

1. **Critical release blocker:** complete the central-scope backend/RLS migration and tests before Limited Admin production use; in particular verify `process_withdrawal` against the new `withdrawals` scope.
2. **High:** map the legacy `ALL` policies on `user_roles`, `wallets`, `withdraw_requests`, `kyc_verifications`, `bot_users`, and `orders` to narrow operation-specific access without breaking customer/booster/employee paths.
3. **High:** audit all 18 SECURITY DEFINER findings (3 anon + 15 authenticated) against effective EXECUTE grants and caller checks; preserve the three intentionally public order/checkout helpers only with abuse controls.
4. **Medium:** separately enable leaked-password protection after staging verification.
5. **Informational/default-deny:** retain no-policy RLS on internal ledger, challenge, rate-limit, and idempotency tables unless an explicit service requirement is identified.
