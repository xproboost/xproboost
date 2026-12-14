# Telegram Admin Panel Expansion — Design

**Date:** 2026-12-14  
**Status:** Approved by owner in conversation  
**Repository:** `xproboost/xproboost`  
**Canonical handler:** `supabase/functions/telegram-bot/index.ts`

## Intent

Expand the existing Xpro BOOST customer Telegram bot with a private, role-gated administration workspace. Administrators should be able to monitor platform activity and perform the same approved operational workflows available in the website/Discord administration surfaces without maintaining a second admin bot or a second identity system.

## Current evidence

- The canonical Telegram handler already links a Telegram `bot_users` row to `linked_auth_user_id` and checks `user_roles.role = admin` in `isAdmin()`.
- Role-aware menus already conditionally expose `admin_panel`.
- The handler already contains admin order-list pagination, admin callback routing, broadcasts, and other partial admin operations.
- The existing colocated `supabase/functions/telegram-bot/contract.test.ts` protects menu, callback, pagination, ownership, and HTML escaping contracts.
- The canonical Discord handler remains `supabase/functions/discord-bot/index.ts`. It has its own platform-specific moderation permissions; those must not be confused with central Xpro BOOST administrator roles.
- The website, Telegram, and Discord must continue using the existing Supabase project as the single source of truth.

## Goals

1. Keep one customer-facing Telegram bot and expand its existing admin panel.
2. Expose administration controls only to Telegram accounts linked to an authenticated Xpro account with the central `admin` role.
3. Re-check authorization on every admin callback/action; hiding buttons is presentation, not security.
4. Deliver useful, bounded, paginated admin views for platform overview, boosters/applications, orders, KYC review status, users, and operational notifications.
5. Reuse existing trusted server-side contracts for state changes. If a secure contract is missing, fail closed and document the gap rather than writing sensitive state directly.
6. Preserve all existing customer, booster, marketer, seller, order, payment, referral, help, and support journeys.
7. Keep implementation and tests in canonical GitHub paths with no staged or duplicate bot copies.

## Non-goals for this first Telegram delivery

- Creating a second Telegram admin bot.
- Changing the production database schema, RLS, grants, secrets, webhook, Edge Function deployment, or production data.
- Direct wallet balance, ledger, payout, withdrawal, refund, escrow, or payment-state mutation from Telegram.
- Granting admin/booster roles from Telegram onboarding or a user-selected field.
- Replacing Discord's server moderation permissions with central platform roles.
- Executing arbitrary callback code or database-defined SQL.
- Shipping the later dynamic feature/button designer or game/XP system in this first panel slice. Those remain follow-on work after the shared admin contracts are defined and tested.

## Approved approach and alternatives considered

### Chosen — expand the existing Telegram bot

Add a private admin navigation surface to the current bot, preserving the existing bot identity, webhook, callback model, and customer journeys. Reuse central role checks and existing server-side workflows. This matches the owner's explicit choice and avoids a second bot credential, deployment, and account-linking lifecycle.

### Rejected — separate admin-only Telegram bot

This would duplicate bot operations, credentials, routing, and onboarding while still requiring the same shared authorization and backend. It adds operational complexity without improving the required security boundary.

### Rejected — website-only administration with Telegram notifications

This leaves the owner unable to inspect and operate common admin workflows from Telegram, which is the core requested outcome.

## User experience

- Existing users continue to receive their current role-specific main menu.
- A central admin role adds the `🛡️ لوحة تحكم الأدمن` entry to the existing menu.
- Opening it shows an admin home with compact sections: overview, boosters/applications, orders, users, KYC status/review handoff, and operational announcements.
- Lists use bounded pagination, stable ordering, concise summaries, and explicit back/refresh navigation.
- Destructive or sensitive operations require confirmation and server-side authorization; unsupported operations are unavailable rather than simulated.
- Unauthorized callback attempts receive a neutral denial and do not reveal protected records.

## Security and data rules

- Resolve the Telegram bot user from the authenticated callback sender; never trust a user ID supplied in callback data.
- Resolve the linked auth user and verify the current central `admin` role server-side for every privileged action.
- A missing link, role lookup error, blocked bot user, malformed callback, or unknown action fails closed.
- Validate callback identifiers and page bounds; keep callback payloads within Telegram limits.
- Escape untrusted HTML and cap displayed user-provided text.
- Enforce ownership checks for non-admin routes and never weaken them to support admin shortcuts.
- Never expose KYC object URLs, raw identity media, payment evidence, credentials, or private account data in public chats or logs. Use the existing approved private-media signer workflow if it is verified and available; otherwise show status/metadata only.
- Financial state changes remain behind existing atomic, idempotent server-side contracts and explicit owner-approved release controls.
- Log security-relevant administrative actions without secrets or sensitive personal data. Do not invent an audit table or migration in this slice; first inspect existing audit facilities and record any gap.

## Architecture and boundaries

- Telegram remains an adapter: parse Telegram updates, resolve the sender, authorize, call an approved application operation, and render a Telegram-specific response.
- The Supabase project remains the source of truth.
- Prefer existing secure RPCs/services for mutations; read-only queries must be bounded and scoped.
- Extract only focused admin helpers from the large handler when tests show the boundary; do not perform a broad rewrite.
- Discord parity and website-driven dynamic feature configuration will consume the same central admin contracts in later, separately verified slices. Telegram-specific keyboards remain Telegram presentation, not the source of business rules.

## Delivery and release constraints

- Use one temporary feature branch from current `main`, one focused PR, and the canonical handler/test paths.
- Test-first: add a failing contract test, verify the failure, implement the smallest safe change, then run targeted and full applicable checks.
- Do not merge, deploy, publish Edge Functions, modify production webhooks/secrets, apply migrations, or perform financial operations without explicit owner approval.
- Review the open PR #145 independently; do not stack this feature branch on it or merge either PR implicitly.

## Acceptance criteria

1. Existing Telegram journeys and callback identifiers continue to work.
2. A linked central admin can open and navigate the admin panel.
3. A non-admin, unlinked user, blocked user, and a user whose role lookup fails cannot access admin data/actions.
4. Authorization is repeated at the action boundary, not only at menu rendering.
5. Admin lists are bounded, deterministic, and safely paginated.
6. Untrusted text is escaped and private KYC/payment material is not exposed.
7. No unsafe direct wallet/payment/withdrawal mutation is added.
8. Colocated contract tests, type/lint checks, and relevant CI pass on the feature PR.
9. Production remains unchanged until separately approved.
