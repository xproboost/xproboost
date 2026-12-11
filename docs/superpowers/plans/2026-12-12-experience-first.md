# Experience-First Website and Bot Preview Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Deliver an isolated interactive prototype of the Xpro BOOST website journey and Telegram/Discord button flows, with no database or live messaging integration.

**Architecture:** Add a pure local experience model and tests, then a responsive preview page that renders website, Telegram, and Discord modes from the same sample catalog. Register one preview-only route; do not modify live landing, backend functions, Supabase schema, or deployed integrations.

**Tech Stack:** React 18, TypeScript, Vite, Tailwind CSS, lucide-react, Vitest, existing React Router.

**Spec:** `docs/superpowers/specs/2026-12-12-experience-first.md`

## Global Constraints

- Keep all data local and visibly marked as demo/sample content.
- Never call Supabase, Telegram Bot API, or Discord API from this preview.
- Never create real orders, payments, messages, users, channels, or roles.
- Preserve current landing page, existing auth/role checks, deployed Edge Functions, secrets, webhooks, and database migrations.
- Keep the preview route isolated to the feature branch until owner approval.

## Review Focus

- Refresh or restart from every simulator state without stale selection.
- Back navigation from nested catalog and draft states returns to the correct parent.
- Missing game/service selection never produces a draft.
- Demo draft completion is clearly labelled and never invokes a backend.
- Narrow mobile viewport keeps the bot controls and order CTA usable without horizontal overflow.

---

### Task 1: Shared local experience model

**Files:**
- Create: `src/lib/experiencePreview.ts`
- Test: `src/lib/experiencePreview.test.ts`

**Interfaces:**
- Export typed sample games/services and `BotPreviewState`.
- Export `createInitialBotPreviewState()`, `reduceBotPreview(state, action)`, and `getBotPreviewScreen(state)`.
- State transitions cover home, catalog, game, service, orders, account, help, support, and local draft confirmation.

- [ ] **Step 1: Write tests first** for initial state, opening catalog, selecting a game/service, back, home/reset, invalid selections, and draft completion.
- [ ] **Step 2: Run tests and confirm the missing module causes the expected failure.**
- [ ] **Step 3: Implement the typed local model with no browser, network, or database dependency.**
- [ ] **Step 4: Run the targeted Vitest file and confirm it passes.**

### Task 2: Responsive experience preview page

**Files:**
- Create: `src/pages/ExperiencePreview.tsx`
- Modify: `src/App.tsx`

**Interfaces:**
- Route: `/preview/experience`.
- Page modes: Website, Telegram, Discord.
- All modes consume the same sample catalog from `experiencePreview.ts`.
- Website order wizard creates only a local demo draft and shows an explicit non-submission notice.
- Telegram/Discord simulators use `reduceBotPreview` for all navigation and buttons.

- [ ] **Step 1: Implement the page using existing project styling and lucide-react.**
- [ ] **Step 2: Add the preview-only route without changing existing route guards.**
- [ ] **Step 3: Verify every button has a local action and all views share sample data.**

### Task 3: Documentation and verification

**Files:**
- Modify: `roadmap.md`
- Modify at handoff: `docs/project-memory/CURRENT_STATUS.md`, `NEXT_STEPS.md`, and `CHANGELOG.md`.

- [ ] **Step 1: Document the review route and explicit no-database boundary.**
- [ ] **Step 2: Run targeted tests, full Vitest suite, typecheck, lint, and production build.**
- [ ] **Step 3: Review the diff for accidental Supabase/API calls, live bot changes, secrets, and unrelated edits.**
- [ ] **Step 4: Report exact branch/commit/CI evidence and remaining verification limits.**

## Release gate

No merge, production deployment, Supabase migration, Edge Function deployment, webhook change, secret change, or live bot action is included. Owner approval of the preview is required before the next integration phase.
