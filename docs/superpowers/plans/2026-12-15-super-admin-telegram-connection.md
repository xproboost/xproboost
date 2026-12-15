# Super Admin Telegram Identity Separation — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the current employee-linked Telegram admin identity with a dedicated Super Admin Telegram mapping while preserving the employee profile and its history.

**Architecture:** A new RLS-protected mapping table and one-time challenge table separate admin Telegram identity from bot_users. A JWT-protected Edge Function manages status/challenge/disconnect; the Telegram webhook consumes adm_ challenges and resolves admin permissions/notifications through the new mapping. The existing link_ flow remains unchanged for ordinary users.

**Tech Stack:** React 18, TypeScript, Supabase Edge Functions, Postgres security-definer RPCs, Telegram Bot API, Deno contract tests, pgTAP, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-15-super-admin-telegram-connection-design.md`

## Global Constraints
- Never delete or convert the existing employee bot_users row.
- After the first successful admin Telegram link, clear only the employee row's linked_auth_user_id association to the Super Admin; preserve telegram_id, user_type, orders, wallet, assignments, and history.
- Only active Super Admin can create, inspect, replace, or disconnect the dedicated admin Telegram mapping.
- Super Admin Telegram permissions require an active admin_telegram_accounts mapping.
- Limited Admin Telegram access remains linked to its existing bot_users profile and continues to be scope-checked; do not break it.
- Existing link_ customer/employee account linking must remain unchanged.
- Keep verify_jwt=true for telegram-admin-control.
- Never expose or log TELEGRAM_BOT_TOKEN.

## Review Focus
- Before the first dedicated admin mapping exists, preserve the current Super Admin Telegram access as a rollout fallback. After a mapping row is created, the old employee Telegram ID must not receive central Super Admin menu access or notifications, even after disconnect.
- A new admin Telegram ID must receive only the permissions of its linked admin_access user.
- Limited Admin permissions must remain scoped; no legacy admin fallback may widen a central account.
- A Telegram ID already linked to another website account or another active Super Admin must be rejected.
- Disconnect must deactivate the admin mapping, invalidate pending challenges, and preserve the employee profile.
- A disconnected Telegram ID may be linked again after explicit reconnection.

---

### Task 1: Database identity separation

**Files:**
- Create: supabase/migrations/20261215200000_admin_telegram_identity_separation.sql
- Test: supabase/tests/database/admin_telegram_identity_separation.test.sql

**Interfaces:**
- admin_telegram_accounts: user_id primary key, telegram_id unique while active, username/name metadata, is_active.
- admin_telegram_link_challenges: hashed one-time tokens with 10-minute expiry.
- create_telegram_admin_link_challenge(): authenticated Super Admin only.
- consume_telegram_admin_link_challenge(): service_role only.
- disconnect_telegram_admin_account(): authenticated Super Admin only.

- [ ] Add pgTAP tests for challenge hash/expiry, Super Admin authorization, duplicate mapping prevention, disconnect, re-link, and employee-profile preservation.
- [ ] Run the tests and confirm they fail before migration implementation.
- [ ] Apply the migration in the disposable CI database and run all database tests.

### Task 2: Telegram bot identity and permissions

**Files:**
- Modify: supabase/functions/telegram-bot/index.ts
- Modify: supabase/functions/telegram-bot/contract.test.ts

- [ ] Handle /start adminlink_<token> before the regular link_ flow.
- [ ] Resolve central admin permissions from admin_telegram_accounts and admin_access.
- [ ] Ensure the old employee Telegram ID loses central admin access without changing its employee profile.
- [ ] Send central admin notifications only to dedicated active admin mappings.
- [ ] Show an admin-only Telegram menu for mapped accounts.
- [ ] Keep legacy admins only where no central admin_access row exists.
- [ ] Add Deno contract tests for the identity split and notification routing.

### Task 3: Super Admin website controls

**Files:**
- Create: supabase/functions/telegram-admin-control/index.ts
- Test: supabase/functions/telegram-admin-control/contract.test.ts
- Create: supabase/functions/_shared/telegram-link.ts
- Create: src/pages/TelegramAdminConnection.tsx
- Modify: src/App.tsx
- Modify: src/components/DashboardLayout.tsx
- Modify: src/config/mobileNav.ts
- Modify: src/lib/adminPermissions.ts
- Modify: src/lib/adminPermissions.test.ts
- Modify: supabase/config.toml

- [ ] Add Super Admin-only status, connect, change account, and disconnect controls.
- [ ] Use the dedicated admin mapping RPCs; never update bot_users from this page.
- [ ] Validate the fixed Telegram link origin and adminlink_ token before displaying/copying.
- [ ] Keep bot token rotation outside the website and require Supabase secret management by the project owner.

### Task 4: Verification and release

- [ ] Run TypeScript, lint, Vitest, Vite build, Deno checks/tests, pgTAP, CodeQL, dependency audit, and project-memory validation.
- [ ] Inspect the full PR diff and ensure no employee profile mutation exists in the admin connect/disconnect path.
- [ ] Merge only after all required checks pass.
- [ ] Apply the new identity-separation migration to production.
- [ ] Deploy telegram-admin-control with JWT verification enabled.
- [ ] Deploy the updated telegram-bot function.
- [ ] Verify the old employee Telegram ID no longer receives admin controls, then link the new Telegram account and verify admin permissions/notifications.
