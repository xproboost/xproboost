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


## 2026-12-11 — Live catalog synchronization release candidate

- Created [PR #115](https://github.com/xproboost/xproboost/pull/115) with a read-only `public.catalog_revision` table, RLS SELECT-only grants, Realtime publication membership, and private statement-level triggers for catalog tables.
- Added a typed Postgres Changes subscription, 150 ms debounce, tab-visibility refresh, and revision propagation to landing games, packages, order form, payment methods, and pricing.
- Order form now reconciles removed/changed services, modifiers, and payment methods when catalog revision changes.
- Replaced an initial Realtime Broadcast implementation after development testing showed Supabase `realtime.send` could not write because the managed messages table lacked a current partition. The final implementation does not modify Supabase-managed internal Realtime partitions.
- Added direct EXECUTE revocation for the role-application trigger function; development Security Advisor no longer flags that trigger as publicly executable.
- Applied the migration sequence to development Supabase project `dmwvdyhmcgxzgcxhseur` only. Verified a no-op catalog UPDATE increments revision from 0 to 1.
- All CI passed on implementation commit `54351f7578d0d5a9d8ef3d7852326053c5f78548`; 125 pgTAP tests passed, including wallet-withdrawal concurrency verification.
- Vercel preview READY at https://xproboost-kq4b8e7vi-xproboosts-projects.vercel.app with branch-scoped development Supabase variables.
- Production release was deliberately held: Vercel production points to Supabase project `epcohvyaqpooomyjxato`, which is not accessible through the current Supabase connector. No production migration, environment change, or production deployment was performed.
