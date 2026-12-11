# Live Catalog Synchronization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make all public landing-page catalog sections refresh from Supabase when catalog data changes, without exposing catalog row contents or depending on Supabase's internal broadcast-message partitions.

**Architecture:** Statement-level database triggers increment a single read-only `public.catalog_revision` row. That table is included in `supabase_realtime` and is readable by `anon` and `authenticated` under RLS, but cannot be modified by clients. A typed frontend helper subscribes to UPDATE events on the revision row. A hook debounces bursts and refreshes on tab visibility return; catalog-backed sections refetch from the existing Supabase source of truth.

**Tech Stack:** React 18, TypeScript, Supabase JS 2.x, PostgreSQL, pgTAP, Vitest, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-11-live-catalog-sync-design.md`

## Global Constraints

- Keep the existing Supabase project as the only source of truth.
- The revision table contains only a counter and timestamp; never broadcast row contents, prices, payment details, identity evidence, or secrets.
- Keep the trigger function in the non-exposed `private` schema, SECURITY DEFINER, with `SET search_path = ''`; revoke direct EXECUTE from client roles.
- Grant clients SELECT only on `public.catalog_revision`; enable RLS and publish only that table to `supabase_realtime`.
- Do not modify Supabase-managed `realtime.messages` partitions or internal tables.
- Do not add dependencies or seed fabricated business data.
- Do not apply migrations or deploy production Edge Functions from this feature branch.

## Review Focus

- A catalog row is deactivated: the revision event must still reach clients even when public RLS no longer exposes that catalog row.
- Multiple catalog statements happen in a short burst: the hook must debounce for 150 ms and issue one refetch.
- The tab is backgrounded: visibility return must schedule a fresh read.
- Realtime disconnects or cleanup occurs: no stale callbacks, leaked channels, or duplicate subscriptions.
- Clients attempt to write to the revision row or invoke the trigger function: database grants must deny it.
- A catalog trigger runs: only the revision counter changes; no row contents or payment/customer data are copied.

---

### Task 1: Database revision contract

**Files:**
- Create: `supabase/tests/database/catalog_realtime_broadcast.test.sql`
- Create: `supabase/migrations/20261210131000_catalog_revision_postgres_changes.sql`
- Create: `supabase/migrations/20261210132000_revoke_role_application_trigger_execute.sql`
- Create: `supabase/tests/database/role_application_trigger_permissions.test.sql`

**Interfaces:**
- Exposes: `public.catalog_revision(id, revision, updated_at)`, SELECT-only for anon/authenticated.
- Publishes: UPDATE events on `public.catalog_revision` through `supabase_realtime`.
- Internal trigger: `private.bump_catalog_revision()`, attached statement-level to games, services, packages, payment methods, modifiers, discount tiers, and coupons.

- [x] **Step 1: Write pgTAP contract tests** for RLS, read-only grants, publication membership, private function hardening, seven statement-level triggers, legacy broadcast cleanup, counter increment, and direct-execution revocation for the role-application trigger.
- [x] **Step 2: Run the first local database test** and confirm the original broadcast implementation was red before a trigger/function existed. The first Broadcast implementation was then rejected after a real development-project test showed `realtime.send` failing because the managed messages table had no current partition.
- [x] **Step 3: Add the revision-table migration** with RLS/SELECT-only grants, publication membership, a private revision-bump function, and one statement-level trigger per catalog table. Remove the previous broadcast triggers/function, and revoke direct client EXECUTE on the existing role-application trigger function.
- [ ] **Step 4: Run the final local database workflow** and confirm all 26 new pgTAP assertions plus existing migration/concurrency tests pass.
- [ ] **Step 5: Commit** the migration and database test.

### Task 2: Typed frontend subscription

**Files:**
- Create: `src/lib/catalogRealtime.ts`
- Create: `src/lib/catalogRealtime.test.ts`
- Create: `src/hooks/useCatalogRevision.ts`
- Create: `src/hooks/useCatalogRevision.test.ts`

**Interfaces:**
- Exports: `subscribeToCatalogChanges(client: CatalogRealtimeClient, onChange: () => void): () => void`.
- Subscribes to UPDATE events on `public.catalog_revision` and returns an idempotent cleanup callback.
- Exports: `useCatalogRevision(client: CatalogRealtimeClient): number`, which debounces bursts for 150 ms and refreshes when the document becomes visible.

- [x] **Step 1: Write failing Vitest tests** for Postgres Changes subscription, invoking the callback, idempotent cleanup, debounce across separate tasks, and visibility refresh.
- [x] **Step 2: Run the first focused tests** and confirm they fail before the helper/hook exists.
- [x] **Step 3: Implement the typed helper and hook** with one channel, no row-data handling, a 150 ms debounce, and visibility fallback.
- [ ] **Step 4: Run the focused tests and full unit suite**; verify no channel or type errors.
- [ ] **Step 5: Commit** the helper, hook, and tests.

### Task 3: Landing-page refresh propagation

**Files:**
- Modify: `src/pages/Index.tsx`
- Modify: `src/components/landing/FeaturedPackages.tsx`
- Modify: `src/components/landing/GamesShowcase.tsx`
- Modify: `src/components/landing/GuestOrderSection.tsx`
- Modify: `src/components/landing/PaymentMethodsBar.tsx`
- Modify: `src/components/landing/PricingComparison.tsx`

**Interfaces:**
- `Index` consumes `catalogRevision` from `useCatalogRevision(supabase)`.
- Each catalog-backed section receives `catalogRevision` and includes it in its catalog-fetch effect dependencies.
- `ServicesOverview` receives refreshed data through props.
- Hero game names/counts represent games with active services; the showcase still communicates unavailable services honestly.

- [x] **Step 1: Add the revision hook test** proving that catalog events update the revision and coalesce into a bounded refetch signal.
- [x] **Step 2: Verify the test failed** before the hook existed.
- [x] **Step 3: Subscribe once in Index via the hook**, debounce notification bursts, refresh on document visibility return, and increment the revision.
- [x] **Step 4: Pass the revision to catalog-backed sections** and add it to data-loading effect dependencies. Reconcile removed/changed service selections, modifiers, and payment methods.
- [ ] **Step 5: Run typecheck, ESLint, unit tests, Vite production build, database tests, and CodeQL.**
- [ ] **Step 6: Review the complete diff** for accidental data exposure, duplicate subscriptions, and unrelated changes.

### Task 4: Release evidence and handoff

**Files:**
- Update: `docs/project-memory/CURRENT_STATUS.md`
- Update: `docs/project-memory/NEXT_STEPS.md`
- Update: `docs/project-memory/CHANGELOG.md`

- [ ] **Step 1:** Record exact branch/head, PR, CI run IDs, and test outcomes.
- [ ] **Step 2:** Record that production migration and Vercel deployment remain pending because the production Supabase project is not available through the connected Supabase integration.
- [ ] **Step 3:** Keep the PR open until production project access and migration rollout are verified.
