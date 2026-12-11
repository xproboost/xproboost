# Xpro BOOST — Next Steps

> Ordered execution queue. Refresh current PRs, branches, CI, and Linear before starting each item.

## Immediate staged work

1. Complete review of [PR #88](https://github.com/xproboost/xproboost/pull/88): refresh head/base, inspect full diff and review threads, verify CI, and resolve outstanding findings. Merge remains a separate owner-approved action. Track in [XPR-2](https://linear.app/x-pro-boost/issue/XPR-2).
2. Complete visual QA for [PR #92](https://github.com/xproboost/xproboost/pull/92) at desktop and mobile widths. The Vercel deployment build passed, but the preview currently redirects to Vercel Authentication. Do not create a public share link or change Vercel plan without owner approval.
3. After PR #88 is merged by the owner, retarget [PR #94](https://github.com/xproboost/xproboost/pull/94) to main and review the stacked diff again. If approved, deploy in this order: `kyc-media` signer, staged Telegram bot, then Admin KYC UI. Verify admin receives a signed URL and a normal authenticated user receives 403. Do not deploy while PR #94 remains Draft.
4. Complete the actual worker application lifecycle across website, Discord, and Telegram: application intake, selected games, required game-account evidence, private ID/selfie evidence, application status, admin review, rejection/resubmission, audit history, and role grant only after approval. Track in [XPR-5](https://linear.app/x-pro-boost/issue/XPR-5/astkmal-tqdym-alamlyn-walthqq-mn-alhwyh-wmrajah-alidarh). The KYC media PR alone does not complete this workflow.

## Platform integrity and backend

5. Investigate the failed mainline Supabase Local Database Tests run recorded in `CURRENT_STATUS.md`; reproduce and document root cause before any production change.
6. Finish the secure unified order lifecycle: customer payment confirmation, booster offers/claiming, assignment, work start, delivery, review, cancellation, and idempotent synchronization across all channels. Use trusted atomic server-side transitions only. Track in [XPR-3](https://linear.app/x-pro-boost/issue/XPR-3).
7. Design and test the append-only financial ledger, atomic wallet/withdrawal operations, reconciliation, refunds, and settlement concurrency. Track in [XPR-4](https://linear.app/x-pro-boost/issue/XPR-4).
8. Complete Discord and Telegram interactive controls while preserving existing command names and callback compatibility. Fix duplicate channel/category creation, command registration drift, and button state handling. Stage backend function changes under `integrations/staged-functions/`. Track in [XPR-6](https://linear.app/x-pro-boost/issue/XPR-6).
9. Audit Supabase RLS, grants, SECURITY DEFINER functions, and storage access with regression tests. Do not change production grants by name alone. Track in [XPR-7](https://linear.app/x-pro-boost/issue/XPR-7).
10. Configure privacy-safe PostHog monitoring only after masking/redaction is verified; exclude KYC, credentials, payment data, and game-account evidence. Track in [XPR-8](https://linear.app/x-pro-boost/issue/XPR-8).

## Per-task completion gate

- [ ] Read root `AGENTS.md` and relevant project memory.
- [ ] Read the linked Linear issue and refresh related PR/branch state.
- [ ] Use Context7 for current docs when external APIs/libraries/CLIs are involved.
- [ ] Write or update tests before behavior changes (TDD); confirm the expected failing case first.
- [ ] Run targeted tests, then the full relevant suite, lint, type checks, build, security checks, and local database tests as applicable.
- [ ] Inspect the full diff for unrelated changes, secret leakage, data exposure, and accidental workflow/deployment triggers.
- [ ] Record exact commit SHA, PR URL, CI run IDs/results, and remaining risks.
- [ ] Stop before merge, deployment, production migration, live financial action, or secret rotation unless the owner explicitly authorizes that action.


## Live execution order — 2026-12-10 (supersedes earlier queue above)

1. Finish post-merge CI on `main` commit `2cba50e39b5a189e522353f7095c296e91e19b87`; investigate any failed database or CodeQL job before advancing.
2. Refresh PR #90 against the new main commit and correct all stale project-memory statements. Keep it Draft until its updated branch CI passes and the complete diff is reviewed.
3. PR #91 is blocked by failed quality/database/edge checks. Debug failures from job logs, repair with regression tests, and rerun CI; do not merge while any required check fails.
4. PR #92 needs an authorized visual QA route; do not bypass Vercel protection or publish a public preview merely to pass review.
5. PR #94 must be compared against the new main after PR #88 squash merge. Verify the diff contains only intended KYC changes, then run all required CI and review the signer/uploader/admin authorization path. Do not deploy until explicitly approved.
6. After those gates, continue the worker application/review workflow and the atomic order/payment/ledger work. Keep all production migrations, Edge Function deployments, webhooks, secrets, and live payment actions behind explicit approval.


## Live execution order — 2026-12-10 after PR #90 merge

1. Keep production unchanged. Main HEAD `a768ea37359c0b239015b9dd3657f9373f0fcb11` has all five post-merge workflows green.
2. Rebase/rebuild PR #91 against current main without dropping the secure order/payment changes. Re-run TypeScript, lint, unit tests, Vite build, local Supabase migrations/pgTAP/concurrency, CodeQL, and Telegram/Discord contracts. Do not merge while the branch is behind or checks are missing/failing.
3. Rebuild PR #94 on current main with only its KYC-specific delta. Confirm private bucket handling, JWT + admin-only signer, short-lived signed URLs, safe Telegram upload, and no direct rendering of database paths. Re-run CI and real authorization tests before any production release.
4. Rebase PR #92 onto current main and complete desktop/mobile visual QA through an authorized preview. Do not bypass Vercel authentication or change the Vercel plan without approval.
5. After the feature PRs are independently verified and merged, continue the worker application/review workflow across website, Discord, and Telegram, then complete atomic ledger/refund/escrow controls. Keep production migrations, Edge Functions, secrets, webhooks, and financial actions behind explicit approval.


## Current execution queue — 2026-12-11

1. Obtain authorized Supabase connector access to the actual production project configured by Vercel. Do not run production migrations against the development project `dmwvdyhmcgxzgcxhseur`.
2. Back up and inspect production migration history, tables/data, Auth/storage settings, and Security Advisor. Prepare rollback steps, then apply the reviewed order lifecycle + catalog migrations in exact order and verify the catalog revision trigger and RPC permissions.
3. Resolve Vercel's HTTP 402 deployment quota (100 deployments/day; retry window 24 hours) or wait for quota reset. Deploy exact PR #103 head to a development-backed preview, then perform desktop/mobile visual QA and end-to-end checkout without placing real orders.
4. Verify live catalog changes propagate from admin to website and to Telegram/Discord using the canonical catalog contract. Do not fabricate missing catalog items, prices, packages, or payment methods.
5. After production database verification, all CI green, visual QA, and bot contract tests: merge PR #103 to main, confirm the Vercel production alias, and verify homepage, login, order creation, payment proof, order lifecycle, wallet, and booster settlement.


## Corrected execution queue — 2026-12-11

1. Refresh all seven CI checks for the latest PR #103 integration head `881db6e91f5ae835718da015e5c502e47ab3467b`. Preserve the green results from the independently merged PRs, but do not assume the new integration head is green until its own checks complete.
2. Continue the Telegram order-flow audit. Fix preview/data consistency issues: quantity-discount lookup errors and pagination parity with the canonical SQL pricing function; inactive/missing service and modifier handling; coupon validation error reporting and minimum-price rounding parity. Ensure the Telegram preview never silently omits a discount or modifier that the canonical order RPC will apply.
3. Verify the complete catalog contract across admin, website, Telegram, and Discord: games, services, modifiers, packages, payment methods, prices, activation/deactivation, and error/retry behavior. The bots should read current catalog data rather than duplicate hardcoded prices.
4. Complete admin user management using authenticated server-side actions, explicit partial-failure reporting/retry, and audit records. Verify the existing `manage-users` function is actually connected to the interface; do not claim archive/deactivation is complete until the full UI-to-database path is tested.
5. Finish role application intake and admin review, including private evidence storage, approval/rejection, resubmission, and role grants only after approval.
6. Continue security review of order lifecycle, wallet ledger, withdrawal, escrow, payment proof, marketplace, referral, and bot identity paths. Keep unsafe financial actions disabled until their atomic RPCs, idempotency, authorization, and concurrency tests are complete.
7. Track and reduce full-repository lint/type debt without hiding it behind changed-files-only checks. Add meaningful behavior tests, not only source-text assertions, wherever practical.
8. Maintain deployment portability. Keep the final host/domain undecided until the product is complete; then configure `PUBLIC_SITE_URL` and host-specific environment settings for the selected provider.
9. Only after code, data model, integrations, user journeys, security, tests, documentation, and rollback planning are complete should a final release plan be proposed. Production migrations/deployments and merging PR #103 into `main` remain separate approval gates.

## Non-negotiable completion gate

- [ ] GitHub remains the single source of truth; all changes are isolated, reviewed, and traceable.
- [ ] No fake/mock-only feature, dead button, client-trusted price, or silent partial failure.
- [ ] Every financial state transition is server-authoritative, atomic, idempotent, audited, and concurrency-tested.
- [ ] Telegram and Discord use the same canonical backend/catalog/order data.
- [ ] Existing integrations and customer data remain protected.
- [ ] Required CI, security checks, local migrations, pgTAP, and end-to-end tests pass on the exact candidate head.
- [ ] No final hosting choice or production release is made prematurely.
