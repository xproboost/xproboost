# Xpro BOOST — Project Memory Changelog

## 2026-12-10 — Initial repository-backed assistant memory

- Added a durable project architecture and operating model.
- Added a dated current-status snapshot with verified main SHA, open PRs, and CI evidence, including the mainline Supabase test failure.
- Added an ordered next-step queue linked to existing Linear issues XPR-2 through XPR-8.
- Added explicit security, privacy, financial-integrity, and deployment boundaries.
- Added a memory validation workflow and script (see repository history for exact commit and CI run evidence).
- Existing application source, Supabase schema/data, bot secrets, and production deployments were not changed by this memory setup.

- Opened draft [PR #90](https://github.com/xproboost/xproboost/pull/90) and linked it to Linear [XPR-9](https://linear.app/x-pro-boost/issue/XPR-9/tthbyt-thakrh-almshrwa-wmrajah-msaad-albrmjh-wci).

## 2026-12-10 — Landing and private KYC follow-up

- Opened [PR #92](https://github.com/xproboost/xproboost/pull/92) for the premium red/obsidian responsive landing page. Latest observed Vite Build, CodeQL, and Dependency Audit passed; visual QA remains blocked by Vercel Authentication.
- Opened [PR #94](https://github.com/xproboost/xproboost/pull/94), stacked on PR #88, for private KYC media handling. Telegram stores private object paths only; the staged admin signer issues five-minute signed URLs; Admin KYC no longer renders raw database fields.
- Edge workflow #326 and Xpro BOOST Quality Gate #55 passed for the KYC branch. Vercel preview check was blocked by build-rate limit.
- Confirmed the private `kyc-documents` bucket exists and `kyc_verifications` contained zero rows at inspection time.
- Added progress evidence to Linear XPR-5. No production schema, storage policy, Edge Function, secret, webhook, or data change was made; both feature PRs remain Draft.


## 2026-12-10 — PR #88 merged and mainline verification

- PR #88 was squash-merged into `main`; resulting commit: `2cba50e39b5a189e522353f7095c296e91e19b87`.
- Post-merge Quality Gate, Vite Build, Dependency Security Audit, and Telegram/Discord Edge Function Checks passed. Supabase Local Database Tests and CodeQL were still running at the latest recorded refresh.
- Reordered remaining work: complete mainline CI; refresh PR #90 memory snapshot; debug PR #91 CI failures; complete visual QA for #92; carefully rebase and re-review staged private KYC PR #94.
- No production database migration, live Edge Function deployment, webhook change, secret rotation, or production data mutation was performed.


## 2026-12-10 — PR #90 merged; mainline green

- PR #90 was squash-merged successfully into main as `a768ea37359c0b239015b9dd3657f9373f0fcb11`.
- All five post-merge workflows passed: Project Memory Validation, Dependency Security Audit, Vite Build, Xpro BOOST Quality Gate, and CodeQL.
- PR #91 received targeted fixes for the observed TypeScript errors, Telegram contract expectations, and an invalid SQL dollar-quote delimiter. These fixes still require fresh CI after rebasing against current main.
- PR #94 was retargeted to main for inspection; the compare revealed inherited PR #88 changes due the squash-merge ancestry. It must be rebuilt to a KYC-only diff before merge consideration.
- PR #92 remains blocked on visual QA because the Vercel preview requires authentication.
- No production migrations, Edge Function deployments, webhook/secret changes, or production data changes were made.


## 2026-12-12 — Discord command restoration

- Added /admin and /stats routes to the existing moderator control panel and live Discord server overview.
- Added /vip for safe grant/revoke of one existing non-managed VIP role, /unban with Ban Members permission, and /announce to the single unambiguous private staff-updates channel with mention parsing disabled.
- Added a safe setup step that assigns the existing welcome channel as the Discord system channel only when no system channel is configured.
- Added an idempotent branded welcome panel with catalog/help/preferences/website buttons; existing panel messages are preserved.
- Added contract tests for command registration/routing, VIP role safety, announcement mention suppression/channel selection, and welcome-channel preservation.
- Documented that direct in-Discord referral display requires secure account linking/data access, and that custom member-join messages require a persistent Gateway worker.
- PR #132 merged the Discord moderator command restoration into main; no production Edge Function deployment or live Discord command sync was performed by that PR.
- Follow-up branch adds /search as a safe handoff to authenticated admin orders/customers search, prefilled from the Discord command.
- Added Telegram /referral to display the sender's own referral code and Discord /referral as a safe handoff to that Telegram experience.


## 2026-12-12 — Production bot deployment

- Deployed discord-bot version 15 to Supabase; status ACTIVE and verify_jwt=false preserved.
- Deployed telegram-bot version 3 to Supabase; status ACTIVE and verify_jwt=false preserved.
- Verified 20 Discord function POST requests returned HTTP 200 with zero error-like log entries in the inspected window.
- Confirmed the deployment did not apply database migrations or modify secrets/webhook URLs.
- Recorded remaining live verification: send Telegram /referral, test the Discord moderator commands in the Xpro BOOST server, and deploy the merged admin-search UI after Vercel build quota recovers.


## 2026-12-12 — Live shop and Discord shop handoff

- Built a new public `/shop` route using the active `games` and `services` tables; the page includes search, service-type filters, sorting, currency display, responsive cards, and safe loading/error/empty states.
- Added the store entry to desktop and mobile navigation. Each available game links to the existing `/game/:id` order flow; no duplicate checkout or pricing logic was introduced.
- Kept active games visible when no active services exist, and prevented missing prices from being rendered as zero. No demo catalog, prices, or service records were inserted.
- Synced the staged Discord function with the current mainline source and added `/shop` links to its main menu and catalog. The production Edge Function was not changed or deployed by this work.
- Added contract tests for staged shop links, `DISCORD_GUILD_ID`, `XPRO_SITE_URL`, and absence of the former hard-coded guild ID.
- PR #137 contains the shop and staged Discord changes. Vercel preview deployment is READY; automated checks are running on the latest head.
- The connected development Supabase project currently reports 12 active games and 0 services. The preview therefore displays the active games without fabricated service availability or prices; production catalog visibility must be verified after the production site deployment.
- Browser visual QA through the metered browser session was unavailable due insufficient Browser Use credits; Vercel build completed successfully. The preview is protected by Vercel Authentication.


## 2026-12-12 — Vercel direct-route fix

- Direct GET to the READY preview's root returned HTTP 200, while direct GET to /shop returned Vercel 404. This exposed a missing SPA fallback, not a React route failure.
- Added a Vercel rewrite from client-side routes to /index.html in vercel.json, covering /shop, /game/:id, and other BrowserRouter routes while retaining the existing security headers.
- A new Vercel build for the rewrite commit is currently blocked by the project's build-rate limit; the prior READY preview predates this routing fix and must not be used to claim the direct route is fixed.


## 2026-12-12 — PR #137 merged; deployment blocked by Vercel quota

- PR #137 merged to main as commit `86b63425d3dac42eed5fbe76fe4817e958f1658c`.
- Added the live `/shop` storefront, responsive navigation, real Supabase catalog reads, pricing semantics, empty/unavailable states, and Vercel SPA rewrites for direct BrowserRouter routes.
- Staged the current Discord bot source with shop links in its main menu and catalog, plus tests for environment configuration and no hard-coded guild ID. No Supabase Edge Function was deployed by this PR.
- Post-merge Vite Build, Quality Gate, Project Memory Validation, Dependency Audit, Telegram/Discord Edge checks, CodeQL, and Supabase Local Database Tests all passed.
- Production Vercel remains on the previous deployment because the Vercel API rejected a new deployment with HTTP 402 `api-deployments-free-per-day` (100 deployments/day; retry after 86400 seconds). No plan/billing settings were changed.
- The production homepage currently reports 12 games and 118 active services. The new shop code is merged but not yet live until Vercel can deploy the new main commit.
- Discord shop link is staged only. The connected Supabase project has an active Discord function v15, but its Discord application/guild isolation has not been independently confirmed; do not overwrite it until the owner confirms a separate test app/server or explicitly authorizes a production bot release.
 

## 2026-12-13 — GitHub-first standalone preparation

- Confirmed the complete source tree of the current project source commit was already present in GitHub `main` (506 tree entries); no fresh export or parallel repository was needed.
- Created `chore/github-first-standalone-prep` and removed editor-only build dependencies, editor-generated artifacts, the provider-specific generated MCP endpoint, and Bun lockfiles. npm `package-lock.json` remains the canonical dependency lock.
- Made Telegram website links configurable through server-only `PUBLIC_APP_URL`; the existing Vercel alias remains the fallback until a final domain is selected.
- Made the AI engine use an OpenAI-compatible endpoint configured by server-only `AI_API_BASE_URL`, `AI_API_KEY`, and `AI_MODEL`. It fails closed with HTTP 503 until the owner configures a provider.
- Changed Drizzle to read `DATABASE_URL` and added an Arabic GitHub-first setup guide.
- No database, domain, DNS, deployment, Edge Function, webhook, secret, or production data was changed. Validation is pending CI on the PR.


## 2026-12-14 — Single canonical bot source

- Merged PR #143 (`chore: remove legacy staged bot copies`) into `main` at `8a4f3881c1b4fc80bf39f5eed3ee067e3d92e595`.
- Removed the duplicate staged Discord/Telegram source tree; retained canonical handlers and colocated tests under `supabase/functions/`.
- Updated the root README to document the canonical sources, current test commands, and separation between code merge and production release.
- All PR checks passed, including CodeQL and the Xpro BOOST Quality Gate. No production services, databases, secrets, webhooks, or deployments were changed.


## 2026-12-14 — Approved Telegram admin panel design and plan

- Owner selected expansion of the existing Telegram bot admin panel; a separate admin bot was explicitly not chosen.
- Added the approved design at `docs/superpowers/specs/2026-12-14-telegram-admin-panel-design.md`.
- Added the TDD implementation plan at `docs/superpowers/plans/2026-12-14-telegram-admin-panel-expansion.md`.
- Saved both documents on `feat/telegram-admin-panel-expansion-20261214`, based on main. This is documentation only; no product code, tests, production services, schema, secrets, webhooks, or deployments were changed.
- Next gate: owner reviews and approves the plan before implementation.


## 2026-12-14 — Telegram admin panel implementation (Draft PR #146)

- Expanded the existing Telegram bot admin panel in supabase/functions/telegram-bot/index.ts; added source-contract coverage in supabase/functions/telegram-bot/contract.test.ts.
- Added fail-closed central admin authorization, KYC status-only queue, bounded aggregate metrics, deterministic user pagination, malformed filter/page rejection, HTML escaping, and reduced data selection for user/withdrawal views.
- Verified 40 Telegram contract tests, 7 Discord resource-identity tests, and 49 Discord contract tests, plus Telegram/Discord type checks. Quality Gate, Vite Build, Dependency Audit, Project Memory Validation, CodeQL, and Supabase Local Database Tests passed on the PR head.
- No production database, schema, RLS, secret, webhook, Edge Function deployment, or live service was changed. PR #146 remains Draft and unmerged.
- Telegram-specific activity-log writes remain deferred until the existing activity_logs write/RLS contract is verified. Discord parity, dynamic website-managed controls, and games/XP remain follow-on work.
