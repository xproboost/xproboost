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


## 2026-12-12 — Discord command restoration

- Confirmed the production Discord Edge Function exists at supabase/functions/discord-bot/index.ts; it is an HTTP Interactions endpoint with Ed25519 request verification, command/component routing, and Discord REST actions.
- The existing production registry contained 11 commands: help, catalog, menu, preferences, workspace, setup, audit, publish, support, health, and organize.
- PR #132 merged five routed moderator commands into main: admin, stats, vip, unban, and announce. The mainline registry now contains 16 commands. This follow-up branch adds /search and /referral, bringing the branch registry to 18.
- /vip only changes one existing, unambiguous, non-managed VIP role with no elevated permissions; /unban requires Ban Members; /announce requires Manage Server, posts to the private staff-updates channel, and disables mention parsing; /admin and /stats are moderator-gated.
- /setup sets the welcome-الترحيب channel as Discord's system channel only when none is configured, preserving any existing choice. It also posts one persistent branded welcome panel with catalog/help/preferences/website actions and checks history to avoid duplicates. Native onboarding remains the guided join flow; personalized per-member join messages still require a Gateway worker.
- /search is a permission-gated handoff to authenticated admin orders/users search with a prefilled query; Discord never receives private order/customer records. Discord /referral opens the existing Telegram bot, where the new Telegram /referral command shows the current Telegram account's code and link. Displaying the code directly in Discord still requires verified Discord-to-Xpro account linking.
- A branded per-member join message is not possible from the current HTTP Interactions endpoint alone; it requires a separate persistent Discord Gateway worker. The existing endpoint does not subscribe to member-join events.
- Changes are isolated to the feature branch. No production Edge Function deployment, Discord command sync, server action, Supabase migration, secret, webhook, order, or payment was changed by this branch.


## Production bot deployment — 2026-12-12

- Deployed the merged mainline Discord Edge Function to the connected Xpro BOOST Supabase project: discord-bot version 15, status ACTIVE, verify_jwt=false.
- Deployed the merged mainline Telegram Edge Function: telegram-bot version 3, status ACTIVE, verify_jwt=false.
- Discord mainline now contains 18 registered slash-command definitions: help, catalog, menu, preferences, workspace, setup, audit, publish, support, health, organize, admin, stats, vip, unban, announce, search, and referral.
- After the Discord deployment, the function logs showed 20 POST requests with HTTP 200 and zero error-like log entries in the inspected 30-minute window. This confirms the endpoint responded successfully; it does not independently prove every command's end-user behavior.
- Telegram version 3 is active and includes the /referral command. No post-deployment Telegram webhook request was observed during the log check, so a real Telegram message test remains outstanding.
- No database migration, secret, Telegram webhook URL, Discord app credential, or production data was changed during deployment.
- The Vite build and Quality Gate passed, but the Vercel preview was rate-limited by the daily build quota. The admin search UI is merged in GitHub but its deployed website visibility remains pending a successful site deployment.
- The current Discord HTTP Interactions architecture supports a persistent welcome panel and native join notifications; custom personalized per-member join messages still require a separate persistent Gateway worker.


## Live refresh — 2026-12-12 — Shop and Discord staged candidate

- Current main at start of this work: `90df905200ca7182753c8952cdfa932fccbcdafe` (PR #136 merged).
- Open PR #137: `feat/live-shop-experience-dec2026`; public shop route `/shop`, desktop/mobile navigation, live Supabase catalog aggregation, category filters/search/sort, and links into the existing game order flow.
- PR #137 also updates only `integrations/staged-functions/discord-bot/` to sync the current bot source and add the new shop link to Discord's main menu and catalog. Production `supabase/functions/discord-bot/index.ts` remains unchanged in this PR.
- Vercel preview deployment for head `247f8aa20fa8de916cb608f2886181c11ff4a17d` is READY at `https://xproboost-q1qy8q2hd-xproboosts-projects.vercel.app` (preview protected by Vercel Authentication).
- Read-only inspection of the connected development Supabase project `dmwvdyhmcgxzgcxhseur` found 12 active games, 0 active services, and 0 total service rows. No sample records were inserted. The shop deliberately shows active games with an unavailable state and no price until services exist.
- The Deno Discord contract tests, TypeScript, ESLint, Vite build, and several security/database workflows have been run on recent heads; the latest head's complete CI result must be recorded before merge.
- No production migration, Edge Function deployment, Discord secret change, webhook change, or production data mutation was performed for PR #137.


- Public production homepage inspection on 2026-12-12 reports 12 available games and 118 enabled services. This is a public frontend snapshot, not a direct query of the production database. The connected development Supabase project remains separate and has 12 active games but 0 service rows, so the preview intentionally shows unavailable service states rather than fabricated inventory.
- Vercel preview deployment for the current code commit `247f8aa20fa8de916cb608f2886181c11ff4a17d` is READY, but the subsequent docs-only head's Vercel check is rate-limited. The production deployment still points to main commit `90df905200ca7182753c8952cdfa932fccbcdafe`.


- Direct-route smoke test against the earlier READY preview: / returned HTTP 200; /shop returned HTTP 404. Root cause was missing Vercel SPA fallback in vercel.json.
- PR #137 now adds a rewrite from /(.*) to /index.html while preserving existing security headers. This must be verified by a new Vercel deployment; the current preview build is blocked by the Vercel build-rate limit.


## Live refresh — 2026-12-12 after PR #137 merge

- Current main commit: `86b63425d3dac42eed5fbe76fe4817e958f1658c` (PR #137 merged).
- Main contains `src/pages/Shop.tsx`, `src/lib/shopCatalog.ts`, `/shop` route, desktop/mobile navigation, and `vercel.json` rewrite to `/index.html` for SPA paths.
- Main contains staged Discord candidate under `integrations/staged-functions/discord-bot/` with shop links in main menu/catalog and Deno contract coverage. Production `supabase/functions/discord-bot/index.ts` was not modified by PR #137.
- Post-merge CI all passed: Vite Build #48949247538, Quality Gate #48949247531, Project Memory Validation #48949247529, Dependency Audit #48949247507, Telegram/Discord Edge Checks #48949247530, CodeQL #48949247524, and Supabase Local Database Tests #48949247541.
- Vercel production still serves commit `90df905200ca7182753c8952cdfa932fccbcdafe`; latest production deployment record is still `dpl_HNAUjz6M33ELejaNvPX6mBunKLQc`. The deployment API rejected a new production deployment with HTTP 402 `api-deployments-free-per-day`, retry-after 86400 seconds. Vercel CLI is not installed in the execution environment and no CLI token is available; do not attempt another account/plan workaround.
- Public production homepage snapshot reports 12 games and 118 enabled services. The connected development Supabase project has 12 active games and 0 service rows, so preview intentionally shows no fake prices/services.
- Direct route test against the earlier READY preview found `/` HTTP 200 and `/shop` HTTP 404 before the SPA rewrite. The rewrite is merged, but cannot be verified on a fresh deployment until Vercel deployment capacity is restored.
- The connected Supabase project has Discord Edge Function version 15 ACTIVE. Its application and guild cannot be confirmed as isolated test resources; no new bot deployment or command sync was performed.
 

## 2026-12-13 — GitHub-first standalone preparation (in progress)

- Verified the project source commit `8799bfeb02409f9a3e35ed20df33fda9231aefdb` is also the GitHub `main` HEAD at the start of this work. The repository tree contains 506 entries; the website, assets, dashboards, bot sources, tests, workflows, and documentation are already versioned in GitHub.
- Created branch `chore/github-first-standalone-prep` from that main commit. Work is scoped to making the repository independent from the editor platform and preparing environment documentation.
- Removed editor-only build dependencies and generated editor artifacts, including the generated provider-specific MCP Edge Function. Removed Bun lockfiles; npm `package-lock.json` is the canonical lockfile and does not contain those editor-only dependencies.
- Replaced the Telegram bot's editor-hosted URL with configurable `PUBLIC_APP_URL` (defaults to the existing Vercel alias until the owner selects a final domain).
- Replaced the AI engine's vendor-specific gateway with configurable OpenAI-compatible `AI_API_BASE_URL`, `AI_API_KEY`, and `AI_MODEL`. The endpoint returns HTTP 503 when these are not configured; no provider account or secret was connected.
- Changed Drizzle migration tooling to use `DATABASE_URL` and added `docs/GITHUB_FIRST_SETUP_AR.md` plus environment placeholders.
- No database was provisioned or modified, no migrations were applied, no domain/DNS was changed, and no website or Edge Function was deployed. The branch and its CI checks remain pending review.


## 2026-12-14 — Canonical bot consolidation

- PR #143 was squash-merged into `main` as commit `8a4f3881c1b4fc80bf39f5eed3ee067e3d92e595`.
- Removed the complete legacy `integrations/staged-functions/` tree (staged Discord/Telegram handlers, staged Discord command JSON, duplicate resource helper, and outdated operations note).
- Canonical Discord and Telegram sources remain under `supabase/functions/{discord-bot,telegram-bot}/`, with their contract tests and Discord resource-identity tests intact. No canonical handler, migration, secret, webhook, deployment, or production data was changed by this cleanup.
- Function inventory comparison found no Discord functions present only in the staged copy. The staged Telegram copy contained legacy withdrawal handlers that are intentionally absent from the canonical bot; these were not reintroduced because sensitive wallet actions must remain fail-closed and atomic.
- PR #143 checks passed: Xpro BOOST Quality Gate, Vite Build, Dependency Security Audit, Project Memory Validation, CodeQL, TypeScript/lint/unit tests, and Node 22 build.
- The GitHub main tree was re-read after merge: no `integrations/staged-functions/` paths remain; both canonical bot handlers and tests remain present.
- No production deployment was performed. The merged commit's Vercel status was still pending at the time of this refresh.
- Remote branch cleanup remains outstanding: the repository has a large branch backlog. Only branches confirmed merged directly into `main` should be deleted automatically; retain `main`, `backup/*`, open-PR branches, and unmerged/uncertain branches until their unique changes are reviewed.


## Live execution evidence — 2026-12-14

- Verified current `main` baseline at `e7eafd5f4121bcdb165cf0f3332ee4948c73f98d`.
- Open PR [#147](https://github.com/xproboost/xproboost/pull/147), branch `fix/unique-supabase-migration-versions-dec2026`, was compared directly with current main: 15 commits ahead, 0 behind, 7 changed files. Implementation head verified at `2d23d5241c265f68618230a52268b15a0f098274`; PR remains unmerged.
- Root cause of the mainline Supabase Local Database Tests failure was confirmed from run 49227928857: two files shared migration version `20261214102000`, causing `schema_migrations_pkey` duplicate-key failure. PR #147 removes the duplicate file and adds a CI uniqueness guard.
- PR #147 stages the Super Admin-only Telegram-ID grant RPC, the existing website admin form's email/Telegram-ID choice, and a fail-closed authorization correction so a centrally managed Limited Admin cannot use a legacy `user_roles.admin` row to bypass scoped permissions.
- Limited Admin scopes remain selectable in the existing admin page: dashboard, orders, users, support, broadcast, analytics, withdrawals, and catalog.
- CI for implementation head `2d23d5241c265f68618230a52268b15a0f098274` passed: Telegram/Discord Edge Function Checks #513 (49257612876), Vite Build #892 (49257612837), Xpro BOOST Quality Gate #428 (49257612826), Dependency Security Audit #833 (49257612950), Project Memory Validation #325 (49257612886), Supabase Local Database Tests #385 (49257612847), and CodeQL Security Analysis #833 (49257612916).
- Supabase local database evidence: 9 pgTAP files / 152 tests passed; the isolated wallet race test accepted exactly one withdrawal request, rejected one, and created exactly one reservation. These tests used disposable local data only.
- Read-only production inspection confirmed the central owner Super Admin record is active. At inspection time, no Telegram or Discord bot account was linked to that auth identity. This means the Telegram/Discord admin surfaces still require secure account linking before live access can be verified.
- The new migration `20261214104000_grant_limited_admin_by_telegram_id.sql` exists only in PR #147. No production migration was applied, no Edge Function was deployed, and no live webhook, token, secret, customer data, or financial state was changed.
- PR #146 remains open and Draft on a branch that was 13 commits behind and 29 commits ahead of main at inspection. Do not merge it over the newer mainline; PR #147 is based directly on current main.

- Explicit limitation: the website `AuthContext` and `ProtectedRoute` still resolve admin access from legacy `user_roles`; website route-level Limited Admin enforcement and the underlying per-scope data-policy/RLS audit are not complete. The new management form and Telegram authorization do not make website Limited Admin access production-ready.
- Discord still uses its separate guild moderation permission model; central `admin_access` parity for Discord is not implemented. Keep those permission systems distinct.
