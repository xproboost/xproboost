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


## 2026-12-12 — Experience-first website and bot preview

- Opened Draft [PR #131](https://github.com/xproboost/xproboost/pull/131) from `feat/experience-first-site-bots-20261212`.
- Added a design brief and implementation plan for a local-only preview before database integration.
- Added shared sample games/services, a pure bot navigation reducer, and unit tests for menu, catalog, selection, back, home, and local draft transitions.
- Added responsive `/preview/experience` with website, Telegram, and Discord simulation modes.
- Updated the quality-gate lint target and roadmap. No active bot function, Supabase object/data, production deployment, secret, webhook, or live order/payment path was changed.
- On code commit `5eb19ca7813f3ae1f54e28d480e84470d7731fa5`, Xpro BOOST Quality Gate and Vite Build passed; npm audit, Project Memory Validation, and CodeQL passed. Latest documentation-only commit CI was pending at the time of this entry.
- Vercel preview build reached Ready; visual owner approval remains outstanding.


## 2026-12-12 — Preview catalog and navigation refinement

- Aligned the sample game cards with the repository's bundled local media registry: PUBG Mobile, Mobile Legends: Bang Bang, and Free Fire.
- Added local GameImage artwork to the preview, improved internal website navigation and tab accessibility, and corrected bot simulator message line breaks.
- Updated preview navigation tests for the supported game identifiers.
- Latest code SHA `4b3b8206bc38141df1fb2bdbfab09db9ffc4f245`: Quality Gate and Vite Build passed; npm audit and Project Memory Validation passed; CodeQL was still running at the time of this update.
- Vercel's newest preview deployments were blocked by the daily free deployment limit. Do not claim the current branch alias reflects this latest commit until a new Ready deployment is confirmed.


## 2026-12-12 — Bot navigation history hardening

- Updated the shared website-independent bot preview reducer to keep a bounded 20-screen navigation history, so Back returns to the actual prior screen from help, support, account, and order flows.
- Preserved the current draft and selected game/service when a user opens Help mid-flow and returns.
- Added regression tests for cross-menu navigation, draft-context restoration, and history bounds. The suite now contains 10 navigation tests.
- No live Telegram/Discord handler, database, webhook, secret, or production deployment was changed.


## 2026-12-12 — Bot player-details step

- Added a player identifier input to the Telegram and Discord order-preview flows, with a two-character minimum and an 80-character maximum.
- The shared reducer refuses to create a draft until a valid player identifier is supplied, resets it when a different game or service is selected, and preserves it when navigating away and back.
- Added regression coverage for missing/short identifiers and input length limits. The shared preview model now has 12 tests.
- The website and bot previews remain local-only; no real order or message is created.
