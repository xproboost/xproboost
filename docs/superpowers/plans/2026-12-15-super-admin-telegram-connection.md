# Super Admin Telegram Connection Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a Super Admin-only Telegram connection center for the owner's Telegram identity, with safe connect/disconnect and active bot identity visibility.

**Architecture:** A JWT-protected Supabase Edge Function verifies the authenticated user against the central active Super Admin record, then returns safe bot/account status, creates the existing one-time link challenge, or clears the Telegram identity while retaining the linked website identity and bot profile. A dedicated React page is guarded by the existing Super Admin route guard.

**Tech Stack:** React 18, TypeScript, Vite, Supabase Edge Functions, Supabase Auth/Postgres, Deno contract tests, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-15-super-admin-telegram-connection-design.md`

## Global Constraints
- Use existing Supabase project and central admin_access as source of truth.
- No schema migration or new identity table.
- Never expose or log TELEGRAM_BOT_TOKEN.
- Keep verify_jwt=true for telegram-admin-control.
- Disconnect must preserve bot_users, linked_auth_user_id, and all referenced history.
- Only active Super Admin can access this page or invoke the function.

## Review Focus
- Missing/invalid JWT returns 401.
- Limited Admin or inactive Super Admin returns 403.
- Missing or malformed TELEGRAM_BOT_USERNAME fails closed and no Bot Token enters the endpoint.
- Existing connected account remains unchanged until owner confirms disconnect.
- Disconnect invalidates pending challenges and preserves the existing bot-user row.

---

### Task 1: Super Admin Edge Function

**Files:**
- Create: supabase/functions/telegram-admin-control/index.ts
- Test: supabase/functions/telegram-admin-control/contract.test.ts

**Interfaces:**
- POST body { action: "status" | "create_link" | "disconnect" }.
- status returns bot identity and safe linked-account metadata.
- create_link returns the existing one-time challenge link.
- disconnect clears the Telegram ID/profile fields, keeps linked_auth_user_id and all history, invalidates pending challenges, and records an audit event.

- [ ] Add contract tests for JWT/Super Admin checks, action allowlist, token non-disclosure, and non-destructive disconnect.
- [ ] Run Deno contract tests and confirm they fail before implementation.
- [ ] Implement the function with verify_jwt=true at deployment.
- [ ] Run the Deno contract tests.

### Task 2: Super Admin UI

**Files:**
- Create: src/pages/TelegramAdminConnection.tsx
- Modify: src/App.tsx
- Modify: src/components/DashboardLayout.tsx
- Modify: src/lib/adminPermissions.ts

**Interfaces:**
- Route: /dashboard/telegram-admin, guarded by superAdminOnly.
- Sidebar item visible only to Super Admin.
- Use supabase.functions.invoke("telegram-admin-control").

- [ ] Add route and navigation entry.
- [ ] Add a typed page for status, connect, change account, and disconnect.
- [ ] State clearly that changing the bot requires updating TELEGRAM_BOT_TOKEN and TELEGRAM_BOT_USERNAME through Supabase secret management; never expose the token in the website.

### Task 3: Verification and release handoff

**Files:**
- Modify: docs/project-memory/CURRENT_STATUS.md
- Modify: docs/project-memory/NEXT_STEPS.md
- Modify: docs/project-memory/CHANGELOG.md

- [ ] Run npm clean install, typecheck, lint, Vitest, and Vite build through CI.
- [ ] Run Telegram/Discord Edge Function contract checks and CodeQL.
- [ ] Inspect the full diff and CI evidence.
- [ ] Merge only after all required checks pass.
- [ ] Deploy the web mainline and the new Edge Function with JWT verification enabled.
- [ ] Verify status, link, disconnect, and re-link with the owner's real Telegram account; do not change the bot token without the replacement token and separate secret-management action.
