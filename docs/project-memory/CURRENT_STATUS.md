# Xpro BOOST — Current Status

> Snapshot date: 2026-12-10. This is a dated evidence record, not a live status feed. Refresh GitHub and Linear before relying on it.

## Repository baseline

- Repository: https://github.com/xproboost/xproboost
- Default branch: `main`
- Verified main HEAD: `c71599b1119db9a06becd93f26c285481bb5f97f` (merge of PR #81).
- Existing root `AGENTS.md` is present and contains engineering rules. It must be preserved and extended, not replaced.
- Existing CI workflows on main: Vite Build, CodeQL, Dependency Security Audit, Telegram/Discord Edge Function Checks, Supabase Local Database Tests, and wallet concurrency tests.
- No existing `docs/project-memory/` directory was found on main at the start of this setup.

## Pull requests observed

- [PR #88](https://github.com/xproboost/xproboost/pull/88) — open, not merged, head `61a25516c379eeb2eb5944b94bb101b597420521`, 52 commits, 20 changed files. Its latest observed pull-request workflow runs completed successfully, including CodeQL, Dependency Security Audit, Vite Build, Supabase Local Database Tests, Telegram/Discord checks, and Xpro BOOST Quality Gate. This does not imply production readiness.
- [PR #82](https://github.com/xproboost/xproboost/pull/82) — open draft, planning/documentation for unified order marketplace and booster bidding; not a completed implementation.
- Older open PRs #75, #48, and #55 were visible in the repository. Do not merge them without fresh base/head comparison, conflict review, and full regression/security checks.

## CI baseline evidence

- PR #88 head `61a25516c379eeb2eb5944b94bb101b597420521`: latest observed pull-request runs were successful. Example run IDs: CodeQL 48430222596, Dependency Audit 48430222591, Vite Build 48430222655, Supabase Local Database Tests 48430222606, Edge Function Checks 48430222562, Quality Gate 48430223104.
- Main HEAD `c71599b1119db9a06becd93f26c285481bb5f97f`: observed push runs included successful Vite Build, Dependency Audit, and CodeQL; Supabase Local Database Tests run 48420427201 failed. Investigate this baseline failure; do not hide it by citing only PR #88 green runs.
- The current CodeQL workflow on main uses `github/codeql-action/*@v3` and branch-specific push/PR filters. Review it for current supported action version and correct target coverage before changing.

## Linear status

The existing project [Xpro BOOST — Unified Platform](https://linear.app/x-pro-boost/project/xpro-boost-unified-platform-9e7bb3930c7e) contains existing issues XPR-2 through XPR-8. All seven were verified in Backlog on 2026-12-10. Update those issues as work progresses; do not create duplicates.

## Explicitly not done / not verified

- This setup does not authorize merge, production deploy, Supabase schema changes, bot secret changes, webhook changes, financial operations, or changes to real customer data.
- CI success does not prove Discord/Telegram interactions or end-to-end customer journeys work in production.
- Context7 and Superpowers are available as assistant capabilities; neither replaces the repository memory files or evidence.
- Update this document only with fresh, reproducible evidence and preserve historical failures.


## Assistant-memory setup PR

- [PR #90](https://github.com/xproboost/xproboost/pull/90) is open as Draft from `chore/project-memory-assistant-setup-20261210` to `main`; it is not merged.
- Tracking issue: [XPR-9](https://linear.app/x-pro-boost/issue/XPR-9/tthbyt-thakrh-almshrwa-wmrajah-msaad-albrmjh-wci).
- Branch comparison at PR creation: 10 commits ahead of main, 0 behind; 10 changed files scoped to assistant memory, CI, and CodeQL.
- The validator was executed under Node.js 22 in a local harness: all six required files passed; the missing-file negative test failed as intended.
- PR checks were started for Project Memory Validation, CodeQL Security Analysis (v4), and Dependency Security Audit. Their final status must be read from the live [PR checks](https://github.com/xproboost/xproboost/pull/90/checks); do not infer success from the in-progress snapshot.


## Follow-up feature branches — 10 Dec 2026

These changes are staged on separate branches and are not part of `main` or production:

- [PR #92](https://github.com/xproboost/xproboost/pull/92) — premium responsive landing-page redesign. Head: `d8cf366600394b6f64bdc3d984c6cee71fe01535`; 6 commits, 4 files; Draft, open, based on main. Vite Build, CodeQL, and Dependency Security Audit passed. Vercel deployment build reached READY, but visual inspection redirected to Vercel Authentication on desktop and mobile. No public share link was created.
- [PR #94](https://github.com/xproboost/xproboost/pull/94) — private KYC media hardening. Head: `7ba96ab0f9c74f42cb157ff3bda07c62d7f37aa7`; Draft, open, stacked on PR #88 branch `audit/production-readiness-verified2-dec2026`. Edge workflow #326 and Xpro BOOST Quality Gate #55 passed. Vercel preview check failed due to build-rate limit; no visual preview was available.
- PR #94 stages a private KYC upload flow in `integrations/staged-functions/telegram-bot`, an admin-only `kyc-media` signer, and Admin KYC UI that consumes five-minute signed URLs. It stores storage paths only, never Telegram file URLs or bot tokens.
- Supabase inspection confirmed `kyc-documents` is private and `kyc_verifications` contained 0 rows at inspection time. No historical KYC files needed migration then.
- PR #94 does not change production schema, storage policies, secrets, webhooks, or deployed Edge Functions. Its deployment order is signer first, Telegram second, Admin KYC UI third, followed by admin/non-admin authorization tests.
- Linear [XPR-5](https://linear.app/x-pro-boost/issue/XPR-5/astkmal-tqdym-alamlyn-walthqq-mn-alhwyh-wmrajah-alidarh) received a progress comment. The issue remains open; the full cross-channel worker application and review flow is not complete.

## Current production boundary

- `main` remains at `c71599b1119db9a06becd93f26c285481bb5f97f`; none of PRs #88, #90, #92, or #94 is merged.
- No new Supabase migration, production Edge Function deployment, webhook change, secret rotation, or financial action was performed in this follow-up.
- Do not treat the KYC staged branch as production-ready until the deployment sequence and real 401/403 authorization tests are completed.


## Live refresh — 2026-12-10 after PR #88 merge

- Verified current `main` commit: `2cba50e39b5a189e522353f7095c296e91e19b87`; PR #88 was squash-merged successfully. The earlier PR #88-open and main-at-`c71599b` statements above are historical snapshots and are superseded by this section.
- PR #88 merge commit: `2cba50e39b5a189e522353f7095c296e91e19b87`. No production migration, Edge Function deployment, webhook update, or production data mutation was performed as part of that merge.
- Post-merge push CI: Xpro BOOST Quality Gate run 48444966218 passed; Vite Build 48444966320 passed; Dependency Security Audit 48444966228 passed; Telegram and Discord Edge Function Checks 48444966223 passed. Supabase Local Database Tests run 48444966275 and CodeQL run 48444966359 were still in progress at the latest refresh; do not mark the post-merge suite fully green until both finish successfully.
- PR #90 remains Draft/open; its memory-validation, CodeQL, dependency-audit, and Vite Build runs on head `416444b39ecfb5303d5cf2c41836849870470482` passed. Its status text in this file is historical where it conflicts with this live refresh.
- PR #91 remains Draft/open and has observed failures in Quality Gate, Supabase Local Database Tests, and Telegram/Discord Edge Function Checks on head `c83c28550ef5de1ce2b851e572707e8cf0b99a09`; it requires debugging and a fresh CI run before any merge consideration.
- PR #92 remains Draft/open. Vite Build, CodeQL, and Dependency Audit passed on head `d8cf366600394b6f64bdc3d984c6cee71fe01535`; visual QA remains blocked by Vercel authentication.
- PR #94 remains Draft/open and is based on the former PR #88 branch. It must be carefully rebased/retargeted and its resulting full diff and CI re-reviewed before merge consideration. No KYC feature is live in production.
- Production Supabase inspection found `public.bot_users` currently has 0 rows. Foreign keys reference `bot_users` from orders, wallets, KYC, marketplace, escrow, auctions, referrals, ratings, disputes, and other records. This reinforces that identity consolidation must preserve referenced rows and must never use destructive deletion as a shortcut.


## Live refresh — 2026-12-10 after PR #90 merge

- Current `main`: `a768ea37359c0b239015b9dd3657f9373f0fcb11` (squash merge of PR #90). PR #88 is merged at `2cba50e39b5a189e522353f7095c296e91e19b87`; PR #90 is merged at the current HEAD.
- Post-merge CI for main HEAD `a768ea37359c0b239015b9dd3657f9373f0fcb11`: Project Memory Validation run 48445906361, Dependency Security Audit 48445906373, Vite Build 48445906256, Xpro BOOST Quality Gate 48445906225, and CodeQL Security Analysis 48445906216 all passed.
- PR #91 remains Draft/open and behind/diverged from current main. Its previous CI on the old head failed TypeScript checks (CouponPreview shape, missing getPublicPaymentDetails import, missing booster filter) and Telegram contract tests; Supabase migration parsing also found an invalid single-dollar SQL delimiter in get_booster_assigned_orders. Fix commits were added to the source branch, including typed coupon parsing, payment detail import, booster filter, corrected SQL $$ delimiters, and tests updated to assert secure RPC authorization. Those fixes have not yet received a fresh CI run, so PR #91 is not merge-ready.
- PR #92 remains Draft/open; its four-file landing redesign has green original CI but is behind current main and still lacks visual QA because Vercel preview is protected by authentication.
- PR #94 was retargeted to main after PR #88 merged. Its compare shows 83 commits ahead and 1 behind from the old merge base, with 31 changed files including inherited PR #88 changes. Do not merge this branch until it is rebuilt/rebased so the diff contains only KYC-specific changes, then re-run CI and review authorization tests.
- No Supabase production migration, Edge Function deployment, webhook change, secret rotation, or production data mutation has been performed. The mainline CI is green; production release remains separate.


## Integrated order + live catalog release candidate — 2026-12-11

- Current `main` remains `9f66d752a22ca0c51b086dd0bbe0a0359092fbfc`; production domain `xproboost.vercel.app` still points to the production deployment for that commit.
- Active integration PR: [PR #103](https://github.com/xproboost/xproboost/pull/103), branch `integration/secure-order-lifecycle-main-sync`, current head `eea2845c374b08fdf0c57f8f34ee69fa3ee05a51`. PR is open, ready for review, and GitHub reports it mergeable against current main.
- PR #116 was squash-merged into the integration branch. PR #104 was closed as superseded. PR #115 was closed as superseded by the integrated PR #103. The integrated PR now contains secure order lifecycle, full checkout, Telegram order creation, wallet/escrow protections, and live catalog revision refresh.
- All current-head CI passed: Quality Gate, Vite Build, Supabase Local Database Tests, CodeQL, Dependency Security Audit, Project Memory Validation, and Telegram/Discord Edge Function Checks.
- Local database suite: 207 pgTAP tests across 13 files passed. Wallet withdrawal concurrency test verified exactly one accepted request, one rejected request, and one reservation.
- Supabase development project `dmwvdyhmcgxzgcxhseur` has migrations through `20261210132000_revoke_role_application_trigger_execute`. A no-op UPDATE to `public.games` incremented `public.catalog_revision.revision` from 0 to 1. The revision table is RLS-enabled, SELECT-only for clients, and included in `supabase_realtime`.
- Initial Realtime Broadcast was abandoned after a development test found the managed Realtime messages table had no current partition. Final implementation uses a read-only revision table + Postgres Changes and does not modify Supabase-managed internal partitions.
- Supabase connector currently lists only the development project. Production Supabase project configured in Vercel is not accessible through the connector. No production migrations, Edge Function deployments, environment-variable changes, or production data mutations have been performed.
- Vercel deployment API rejected a new deployment with HTTP 402 because the account reached the 100-deployments/day limit; retry window reported as 24 hours. Last READY integration preview is an earlier commit `c8af0fea8ab764747a6f6785ae14a8d09dbabf21`, not the latest auth-decoupled head. Browser Use visual QA is also blocked by insufficient credits.
- Release remains gated on production Supabase access, a reviewed backup/rollback plan, Vercel deployment quota resolution, and desktop/mobile visual QA.


## Live refresh — 2026-12-11 continued engineering session

This section supersedes earlier release-first instructions where they conflict with the owner's clarified priorities.

### Operating contract

- GitHub repository `xproboost/xproboost` is the canonical source of truth for all project code, migrations, bot functions, tests, and technical documentation.
- Product completeness and code quality come before selecting a final hosting provider or domain. No final host/domain has been selected. Vercel is a temporary preview/fallback only; do not treat it as a required architecture dependency.
- Do not deploy the website, promote an alias, apply production migrations, deploy production Edge Functions, change live webhooks/secrets, or perform financial/data mutations as a substitute for completing the product. Keep production unchanged until the full release plan is reviewed and explicitly authorized.
- Protect existing working Telegram, Discord, email, database, and account integrations. Inspect before changing; never disconnect, delete, rotate, or replace working integrations speculatively.
- Work in isolated branches and pull requests. Review the exact diff and all required CI before merging into the integration branch. Keep `main` unchanged until the product is complete and the owner explicitly approves the final release.
- A feature is not complete because a screen or button exists. It must have a real backend path, authorization, persistence, error handling, auditability where relevant, and regression/end-to-end tests.
- Prefer direct tool execution and repository automation. Do not ask the owner to run Termux commands unless an operation genuinely cannot be completed through available integrations.

### Current GitHub evidence

- `main` remains at `9f66d752a22ca0c51b086dd0bbe0a0359092fbfc`.
- Integration branch: `integration/secure-order-lifecycle-main-sync`, head `881db6e91f5ae835718da015e5c502e47ab3467b`, **221 commits ahead and 0 behind** main.
- [PR #103](https://github.com/xproboost/xproboost/pull/103) remains open and mergeable. Its latest head is `881db6e91f5ae835718da015e5c502e47ab3467b`. Seven current-head workflows were triggered and were in progress at this refresh; recheck their final conclusions before any later integration decision.
- PR #118 merged into the integration branch to enable Telegram/Discord Edge Function checks for integration-branch pull requests.
- PR #119 merged: Telegram state read/write/delete failures are surfaced, user creation recovers safely from concurrent registration, and account-type updates are verified.
- PR #120 merged: marketer identity/approval lookup failures no longer silently downgrade approval checks; existing referral codes are reused across retries; new codes use cryptographically secure randomness; admin and KYC lookups fail closed.
- PR #122 merged: Telegram and Discord website links now use `PUBLIC_SITE_URL`; the current Vercel URL remains only as a backward-compatible fallback until a final domain is chosen.
- PR #124 merged: Telegram order creation now submits `selectedModifiers`, matching the modifier state shown in the order summary. Previously, the RPC payload read the wrong state property and silently sent an empty modifier list.
- PRs #117, #121, and #123 were closed as superseded; their clean-base replacements were merged or retained as the active successor.
- PR #119, #120, #122, and #124 each passed their required code, security, bot, build, and local database CI gates on their respective heads.
- No production database migration, live Telegram/Discord function deployment, webhook/secret/environment change, production data mutation, or website deployment was performed in this session.

### Hosting and release boundary

- The permanent domain `xproBoost.com` is a future option, not a current dependency.
- `PUBLIC_SITE_URL` is now the supported configuration point for bot website links. Until the final host/domain is chosen, the source fallback remains `https://xproboost.vercel.app`.
- Vercel previously rejected deployment attempts due to its 100-deployments/day API quota (HTTP 402). Do not keep retrying deployments; hosting is intentionally deferred.
- The current work is repository/product engineering, not a production release.
