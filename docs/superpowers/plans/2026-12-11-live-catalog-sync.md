# Live Catalog Broadcast Synchronization Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make all public landing-page catalog sections refresh from Supabase when catalog data changes, without broadcasting private row contents.

**Architecture:** A SECURITY DEFINER trigger sends a generic public Realtime Broadcast event for catalog mutations. A typed frontend helper subscribes once, and the landing page propagates a revision counter to each catalog-backed section so it refetches from the existing Supabase source of truth.

**Tech Stack:** React 18, TypeScript, Supabase JS 2.x, PostgreSQL, pgTAP, Vitest, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-11-live-catalog-sync-design.md`

## Global Constraints

- Keep the existing Supabase project as the only source of truth.
- Broadcast only `table` and `operation`; never include row contents, prices, payment details, identity evidence, or secrets.
- Use `SECURITY DEFINER` with `SET search_path = ''` and fully-qualified object references.
- Do not add dependencies or seed fabricated business data.
- Do not apply migrations or deploy production Edge Functions from this feature branch.

## Review Focus

- A catalog row is deactivated: notification must still reach clients even when public RLS no longer exposes the row.
- Multiple rows change in one admin action: clients should coalesce bursts into a bounded refetch, not fetch once per row.
- The tab is backgrounded or reconnects: visibility return must refresh from the canonical source.
- Realtime disconnects or cleanup occurs: no stale callbacks, leaked channels, or duplicate subscriptions.
- A malicious/accidental payload contains row values: client contract and database trigger must ignore it and expose only metadata.

---

### Task 1: Database broadcast contract

**Files:**
- Create: `supabase/tests/database/catalog_revision_sync.test.sql`
- Create: `supabase/migrations/20261210131000_catalog_revision_postgres_changes.sql`

**Interfaces:**
- Produces: public read-only table `public.catalog_revision`, included in `supabase_realtime` publication; it contains only a revision counter and timestamp.

- [ ] **Step 1: Write the failing pgTAP test** asserting that all seven catalog tables have an AFTER INSERT OR UPDATE OR DELETE trigger pointing to `public.broadcast_catalog_change()`, and that the function is SECURITY DEFINER with an empty search_path.
- [ ] **Step 2: Run the local database workflow** and confirm the test fails because the trigger/function is not installed.
- [ ] **Step 3: Add the minimal migration** creating the revision table with RLS/SELECT-only grants, publication membership, a private revision-bump function, and one statement-level trigger per catalog table. Remove the previous broadcast triggers/function.
- [ ] **Step 4: Run the local database workflow** and confirm the new pgTAP test and all existing database/concurrency tests pass.
- [ ] **Step 5: Commit** the migration and database test.

### Task 2: Typed frontend subscription

**Files:**
- Create: `src/lib/catalogRealtime.ts`
- Create: `src/lib/catalogRealtime.test.ts`

**Interfaces:**
- Exports: `subscribeToCatalogChanges(client: CatalogRealtimeClient, onChange: () => void): () => void` and `useCatalogRevision(client: CatalogRealtimeClient): number`.
- Subscribes to UPDATE events on `public.catalog_revision` and returns an idempotent cleanup callback.

- [ ] **Step 1: Write failing Vitest tests** for subscription topic/event, invoking the callback on a broadcast, ignoring payload contents, and removing the channel exactly once on cleanup.
- [ ] **Step 2: Run the focused test** and confirm it fails because the helper does not exist.
- [ ] **Step 3: Implement the typed helper** with one channel and no row-data handling.
- [ ] **Step 4: Run the focused test and full unit suite**; verify no channel or type errors.
- [ ] **Step 5: Commit** the helper and tests.

### Task 3: Landing-page refresh propagation

**Files:**
- Modify: `src/pages/Index.tsx`
- Modify: `src/components/landing/FeaturedPackages.tsx`
- Modify: `src/components/landing/GamesShowcase.tsx`
- Modify: `src/components/landing/GuestOrderSection.tsx`
- Modify: `src/components/landing/PaymentMethodsBar.tsx`
- Modify: `src/components/landing/PricingComparison.tsx`

**Interfaces:**
- Parent owns `catalogRevision: number`; child sections receive it as a prop and include it in catalog-fetch effect dependencies.
- ServicesOverview already receives refreshed data through props.

- [ ] **Step 1: Add component tests or focused fetch-contract tests** that prove each catalog-backed section reruns its loader when `catalogRevision` changes.
- [ ] **Step 2: Verify the tests fail** before implementation.
- [ ] **Step 3: Subscribe once in Index**, coalesce notification bursts, refresh on document visibility return, and increment `catalogRevision`.
- [ ] **Step 4: Pass the revision to each catalog-backed section** and add it to each data-loading effect dependency list. Keep existing loading, empty, and error behavior.
- [ ] **Step 5: Run typecheck, ESLint, unit tests, Vite production build, database tests, and CodeQL.**
- [ ] **Step 6: Review the complete diff** for accidental row data in broadcasts, duplicate subscriptions, and unrelated changes; commit.

### Task 4: Release evidence and handoff

**Files:**
- Update: `docs/project-memory/CURRENT_STATUS.md`
- Update: `docs/project-memory/NEXT_STEPS.md`
- Update: `docs/project-memory/CHANGELOG.md`

- [ ] **Step 1:** Record exact branch/head, PR, CI run IDs, and test outcomes.
- [ ] **Step 2:** Record that production migration and Vercel deployment remain pending until reviewed.
- [ ] **Step 3:** Open a Draft PR against `main` with the test evidence and production rollout sequence.
