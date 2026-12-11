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


## Live refresh — 2026-12-11: catalog sync release candidate

- Current `main` is still `9f66d752a22ca0c51b086dd0bbe0a0359092fbfc`. The catalog synchronization work is not merged.
- Final release-candidate PR: [PR #115](https://github.com/xproboost/xproboost/pull/115), branch `feat/live-catalog-broadcast-sync-rc2-dec2026`, head `54351f7578d0d5a9d8ef3d7852326053c5f78548`. PR is open, not merged.
- All CI workflows passed on that implementation head: Xpro BOOST Quality Gate, Vite Build, Supabase Local Database Tests, CodeQL, Dependency Security Audit, and Project Memory Validation.
- Local database suite: 125 pgTAP tests passed. The concurrent wallet-withdrawal test verified one accepted request, one rejected request, and one reservation only.
- Vercel preview is READY at https://xproboost-kq4b8e7vi-xproboosts-projects.vercel.app. This preview branch has branch-scoped variables pointing to the development Supabase project only.
- Development Supabase project `dmwvdyhmcgxzgcxhseur` is the project available through the Supabase connector. Eleven migrations were applied there in order, ending with `20261210132000_revoke_role_application_trigger_execute`. A no-op UPDATE against `public.games` incremented `public.catalog_revision.revision` from 0 to 1. The table is RLS-enabled, SELECT-only for clients, and included in `supabase_realtime`.
- The initial Realtime Broadcast approach was abandoned after the development project logged `no partition of relation messages found for row` from `realtime.send`. The final design uses a read-only revision table and Postgres Changes; Supabase-managed Realtime partitions were not modified.
- Security Advisor no longer flags `public.grant_approved_role_application()` as client-executable after migration `20261210132000`. Remaining warnings include intentional guest/public RPCs (`create_order`, `get_public_payment_methods`, `validate_coupon`), authenticated RPCs with in-function authorization, internal RLS tables with no client policies, and leaked-password protection disabled.
- **Production Supabase is a different project:** Vercel production environment variables point to `epcohvyaqpooomyjxato`. The connected Supabase integration cannot access that project; only `dmwvdyhmcgxzgcxhseur` is listed/accessible. No production migration, production environment change, or production deployment was performed.
- Important correction: the earlier counts showing 0 services/packages/payment methods/orders were read from the development project `dmwvdyhmcgxzgcxhseur`, not the production project. They must not be treated as production counts.
- Production domain `xproboost.vercel.app` remains assigned to deployment `dpl_8gajwpvytVKEVs11SDvPFK1en3xY` (commit `9f66d752a22ca0c51b086dd0bbe0a0359092fbfc`). PR #115 is not deployed to production.
- PRs #112, #113, and #114 were closed as superseded; PR #115 is the active release candidate.
- Next release blocker: connect the Supabase account/project `epcohvyaqpooomyjxato` to the Supabase integration, then back up/review its schema and apply the ordered migration set before promoting the frontend.
