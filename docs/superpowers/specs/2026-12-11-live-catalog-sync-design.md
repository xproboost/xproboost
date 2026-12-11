# Live Catalog Broadcast Synchronization — Design

## Intent

Keep the public Xpro BOOST website's catalog-backed sections current when an administrator changes games, services, packages, payment methods, modifiers, quantity discounts, or coupons. The same catalog remains in the existing Supabase project; this adds a notification path, not a second source of truth.

## Current evidence

- The landing page loads catalog data in one-time React effects and does not subscribe to database changes.
- The available development Supabase project has no current partition for `realtime.messages`; `realtime.send` logs `no partition of relation messages found for row` and silently drops broadcasts.
- Direct Postgres Changes on catalog rows can miss a deactivation when the changed row is no longer visible under public RLS.
- No service worker is present in the current public asset tree.

## Goals

- Broadcast a minimal, non-sensitive `catalog_changed` signal after INSERT, UPDATE, or DELETE on the catalog tables.
- Use a public Realtime channel carrying only table name and operation; never broadcast prices, payment details, customer data, or row contents.
- Refetch canonical catalog data from Supabase after a signal and when a tab becomes visible again.
- Refresh all landing sections that independently fetch catalog data.
- Clean up Realtime subscriptions on unmount and avoid duplicate subscriptions.
- Add database regression tests for every trigger and frontend tests for subscription lifecycle.

## Non-goals

- No fake games, services, prices, packages, payment methods, coupons, or sample customer records.
- No client-side authority over prices, discounts, payment details, order creation, or financial state.
- No bot deployment or changes to live secrets/webhooks in this feature.
- Adds one read-only revision table, one private trigger function, publication membership, and statement-level triggers on existing catalog tables. It does not modify Supabase-managed Realtime internal tables or partitions.

## Approaches considered

1. Manual reload only: lowest risk but does not satisfy live synchronization.
2. Postgres Changes subscriptions: simple, but public RLS can suppress notifications when a catalog row is deactivated.
3. Database Broadcast trigger with a generic event: selected. It works independently of row visibility and exposes no row payload; the client refetches the authorized catalog through existing APIs.

## Chosen architecture

A SECURITY DEFINER trigger function in the non-exposed `private` schema with an empty search_path increments a singleton `public.catalog_revision` row after each statement that changes `games`, `services`, `packages`, `payment_methods`, `dynamic_modifiers`, `discount_tiers`, or `discount_coupons`. The table contains only a monotonic revision and timestamp, has RLS enabled, grants clients SELECT only, and is added to the `supabase_realtime` publication. The function is not executable by client roles. This avoids dependence on Realtime's internal broadcast-message partitions and avoids exposing catalog row data.

A small typed client helper subscribes to UPDATE events on `public.catalog_revision` and returns a cleanup callback. The landing page increments a catalog revision on notifications and on visibility return; data-fetching sections depend on that revision and refetch from Supabase. Existing RLS and server-side order pricing remain authoritative.

## Constraints and safety

- Keep the existing React 18, TypeScript, Vite, Supabase JS 2.x, Vitest, and pgTAP stack.
- Do not add dependencies.
- Broadcast only metadata; never include row values or secrets.
- No production migration is applied as part of branch development. CI rebuilds a disposable local Supabase database from migrations and runs pgTAP.
- Production migration/deployment remains a separate release action after review and a production backup/rollback plan.
