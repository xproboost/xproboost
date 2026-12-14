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


## Discord bot restoration — 12 Dec 2026

1. Run and review CI for feat/discord-command-restoration-20261212; fix every TypeScript, contract, lint, security, and build failure before considering merge.
2. Verify the 18 registered commands against a test Discord application/server. Specifically validate VIP role uniqueness/hierarchy, unban permission, announcement-channel resolution, and that existing commands are preserved by sync.
3. Verify /setup preserves an existing system channel and assigns the welcome channel only when none exists; confirm native Community Onboarding configuration.
4. Keep direct in-Discord referral-code display deferred until account linking and a least-privilege server-side access contract are implemented; /referral currently hands off to the Telegram command, which displays the linked Telegram account's own code.
5. Scope a persistent Gateway worker for branded join messages and other real-time events; do not claim those events are handled by the HTTP Edge Function.
6. Do not deploy or synchronize commands to the live Discord application until the feature branch passes CI and a staging/test server validation is complete.


## Post-deployment verification — 12 Dec 2026

1. In the Xpro BOOST Discord server, verify /admin, /stats, /vip, /unban, /announce, /search, and /referral with appropriately permissioned test accounts.
2. Run /setup once from a server administrator account if the welcome panel is not already present; verify that an existing system channel remains unchanged and no duplicate welcome panel is posted.
3. Send /referral to the Telegram bot from a registered account and confirm the correct personal referral code/link is returned.
4. Re-run the Vercel deployment for the merged admin-search UI when the daily build quota allows; do not treat the successful Vite build as proof of a production website deployment.
5. Scope a persistent Discord Gateway worker only if branded personalized member-join messages are still required.
6. Consider direct in-Discord referral display only after a secure Discord-to-Xpro account-linking flow exists.


## Shop and Discord completion queue — 12 Dec 2026

1. Finish all required GitHub checks on the latest PR #137 head, including Supabase local database tests and CodeQL; fix any failure and rerun the complete suite.
2. Review the final PR #137 diff, then merge only after all required checks pass. Verify the production Vercel deployment is READY for the merge commit and test `/shop` against the production catalog.
3. Confirm that the connected Supabase Edge Function and Discord credentials belong to a separate test application and disposable test server before deploying the staged Discord bot. The existing dev function has credentials but its application/server isolation has not yet been independently confirmed.
4. Configure `XPRO_SITE_URL` to the approved shop URL and `DISCORD_GUILD_ID` to the disposable test server in the test Supabase project; never reuse production secrets or guild ID for beta testing.
5. Deploy the staged Discord function only to the confirmed test project, then test `/menu`, `/catalog`, the shop link, and existing permissions/commands. Keep the production Discord function untouched until a separate release approval.
6. Verify that the production catalog has active services before calling the shop ready for purchases; do not seed fake prices or services to make the preview look populated.


7. After Vercel build capacity is available, deploy the latest PR #137 head and verify direct GETs for /shop, /game/:id, and a protected dashboard route. The old preview's root succeeded but /shop returned 404 before the SPA rewrite; do not treat that old deployment as fixed.
8. Confirm the production deployment after PR #137 merge and verify the shop reads the public production catalog (the live homepage currently reports 12 games and 118 active services).
9. Keep the Discord function staged until the connected Edge Function is confirmed to use a separate test Discord application and disposable guild. Then deploy only to that test project and verify the shop link from /menu and /catalog.


## Release blockers after PR #137 — 12 Dec 2026

1. Restore Vercel deployment capacity (wait for the reported 24-hour reset or have the owner resolve the plan/billing limit). Then deploy main commit `86b63425d3dac42eed5fbe76fe4817e958f1658c` and verify direct `/shop` and `/game/:id` URLs return the app, not 404.
2. Confirm the new production shop loads the existing production catalog (currently the public homepage reports 12 games and 118 active services), then test search, category filters, sorting, currency, and game-to-order navigation.
3. Confirm whether the connected Supabase `discord-bot` function belongs to a separate test Discord application and disposable server. If it is production, do not overwrite it for beta testing. If a separate app/server exists, configure only test secrets `DISCORD_APPLICATION_ID`, `DISCORD_BOT_TOKEN`, `DISCORD_PUBLIC_KEY`, `DISCORD_GUILD_ID`, and `XPRO_SITE_URL`, then deploy the staged bot to that isolated test project.
4. After test deployment, verify `/menu`, `/catalog`, the shop link, and existing command permissions. Keep production Discord deployment behind explicit release confirmation.
 

## GitHub-first standalone preparation — 13 Dec 2026

1. Review the open PR for `chore/github-first-standalone-prep`; inspect the full diff, especially Telegram URL interpolation and the generic AI endpoint configuration.
2. Run npm clean install, TypeScript, ESLint, Vitest, Vite build, and all applicable Deno/Edge Function workflows. Confirm the npm lockfile remains consistent after editor-only dependencies were removed.
3. Search the entire repository for remaining editor-platform references, hard-coded editor URLs, and credentials or project identifiers that do not belong in source control. Distinguish intentional historical documentation from runtime dependencies.
4. Do not merge or deploy this branch until CI and review pass. Do not publish Edge Functions or modify current webhook/secrets.
5. After the owner chooses the database provider/project, create a separate development environment, review schema/RLS/migrations, and connect the app only after explicit approval.
6. After the owner chooses the final domain, set `PUBLIC_APP_URL`, hosting domain/DNS, OAuth redirect URLs, and sitemap/canonical metadata in a separate release task.


## Consolidation follow-up — 14 Dec 2026

1. Complete remote branch hygiene after reviewing the live branch/PR inventory. Delete only branches whose pull requests were merged directly into `main`; retain `main`, all `backup/*` branches, open-PR branches, and any branch whose code is not proven integrated.
2. Do not re-merge PR #140 (Discord customer order center), PR #141 (GitHub-first standalone preparation), or PR #142 (Discord unified order checkout): all three are already merged into `main`.
3. Review the Vercel production status after the deployment-storage quota is resolved. The previously observed Usage page showed Deployment Storage at 11.19 GB / 10 GB; preserve the currently serving domain alias and working production deployment until the new main deployment is verified.
4. Perform real website, Discord, and Telegram user-journey checks after a successful deployment. CI success alone does not prove production integrations or bot interactions work.
5. Keep database migrations, production Edge Function deployments, webhook changes, secrets, financial actions, and customer-data changes behind explicit release approval.


## Live execution order — 2026-12-14

1. Review and owner-approve [PR #147](https://github.com/xproboost/xproboost/pull/147). It contains the duplicate migration-version repair, the email/Telegram-ID Limited Admin grant path, and the Telegram scoped-permission fallback fix. Do not merge automatically.
2. After merge, the owner must explicitly select the target environment and approve applying `20261214104000_grant_limited_admin_by_telegram_id.sql`. Do not apply it to production based only on PR approval or CI.
3. After a separately approved Edge Function release, securely link the owner's Telegram account to the website identity, then verify the Telegram admin panel with real-user tests. Link Discord separately; no linked bot identities were present during the latest read-only inspection.
4. Implement website Limited Admin enforcement before assigning real Limited Admin users: extend the authenticated role context and route guards to consume central `admin_access`, map each dashboard route to a specific permission scope, and audit/add matching server-side RLS/RPC authorization for every data operation. Then implement central `admin_access` parity for Discord platform workflows while keeping Discord guild moderation permissions distinct.
5. Review the Supabase Security Advisor warnings for SECURITY DEFINER RPC execution grants and the disabled leaked-password protection setting. Distinguish intentional guarded RPCs from real exposure; do not change production grants or Auth settings without explicit approval.
6. Refresh and update XPR-6 with the approved Super Admin/Limited Admin scope and the final PR/CI evidence. Keep PR #146 separate until its stale branch is reconciled against current main.
