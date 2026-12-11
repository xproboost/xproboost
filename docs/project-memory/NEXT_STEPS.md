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


## Experience-first review — 12 Dec 2026

1. Review [PR #131](https://github.com/xproboost/xproboost/pull/131) and open the [experience preview](https://xproboost-git-feat-experience-first-c37e18-xproboosts-projects.vercel.app/preview/experience) on mobile and desktop.
2. Exercise the website game/service selection and local draft confirmation; verify the notice that no order is submitted.
3. Exercise Telegram and Discord menu, catalog, game, service, back, home, help, orders, account, support, and local draft paths.
4. Capture owner feedback and revise the UI/labels/flows before moving to real bot handlers.
5. After UI approval, port approved interactions into `integrations/staged-functions/` and run Telegram/Discord contract tests. Keep active `supabase/functions/` untouched until a separate explicit release approval.
6. Only after the website and bot behavior are approved, begin the database/auth/RLS/order/payment integration phase. Reconcile the work with PR #91 blockers before any database integration.
7. Keep PR #131 Draft until the latest CI is green and the owner approves the preview. Do not merge, deploy production, apply migrations, or modify secrets/webhooks as part of this phase.


## Preview deployment and final review — 12 Dec 2026

- The branch preview URL is `https://xproboost-git-feat-experience-first-c37e18-xproboosts-projects.vercel.app/preview/experience`.
- Vercel's latest deployment attempts were blocked by the free daily deployment limit. Treat the currently available preview URL as potentially stale; wait for deployment quota reset or agree on another preview host before asking for final visual approval.
- Latest code commit `4b3b8206bc38141df1fb2bdbfab09db9ffc4f245` passed Xpro BOOST Quality Gate and Vite Build; npm audit and Project Memory Validation passed. Confirm CodeQL result before changing PR #131 from Draft.
- Current sample games use the existing local asset registry: PUBG Mobile, Mobile Legends: Bang Bang, and Free Fire. All labels/services remain demo data, not a live catalog.
- Keep the sequence: owner approves UX → implement approved bot interactions in staged functions → test Telegram/Discord contracts → owner approves data integration → resolve PR #91 blockers → database/auth/RLS/order integration.
