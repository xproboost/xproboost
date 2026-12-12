# Xpro BOOST — Project Memory

> Durable project context for coding assistants. Read this file together with the root `AGENTS.md` and `CURRENT_STATUS.md` before changing code.

## Product and architecture

Xpro BOOST is a gaming-services platform spanning the web application, one existing Supabase backend, Discord, Telegram, and administrative operations.

- The existing Supabase project is the single source of truth for identity, applications, orders, services, wallets, and operational records.
- Website, Discord, Telegram, and admin interfaces must converge on shared server-side contracts and the same underlying records.
- The existing repository and deployed systems are authoritative. Do not create parallel backends, databases, or shadow sources of truth.
- Stack observed on 2026-12-10: React 18, TypeScript, Vite, Supabase Auth/Postgres/Edge Functions, Vitest, ESLint, npm, and GitHub Actions.
- The existing `AGENTS.md` and `SECURITY.md` remain mandatory. This memory supplements them; it does not override them.

## Engineering operating model

1. Read `AGENTS.md`, this directory, relevant feature docs, and linked Linear issues before starting.
2. Inspect the current `main`, target branch, open PRs, and latest CI runs. Never trust an old status snapshot without refreshing it.
3. Use Context7 for current library/API/CLI documentation before authoring integrations or code that depends on external APIs.
4. Use Superpowers process skills where applicable: brainstorming for new behavior, writing-plans for multi-step work, TDD for behavior changes, systematic-debugging for failures, and verification-before-completion before claims/PRs.
5. Prefer small isolated branches and focused PRs. Preserve existing behavior and compatibility unless a reviewed spec explicitly changes it.
6. Update `CURRENT_STATUS.md`, `NEXT_STEPS.md`, and `CHANGELOG.md` at handoff with commit/PR/CI evidence.
7. A green CI run is not proof of production readiness or successful real-user journeys.

## Connected project tools

- GitHub: source code, branches, pull requests, reviews, CodeQL, and Actions.
- Supabase: existing production backend; never use production as a test sandbox.
- Linear project: [Xpro BOOST — Unified Platform](https://linear.app/x-pro-boost/project/xpro-boost-unified-platform-9e7bb3930c7e).
- Existing Linear issues: [XPR-2](https://linear.app/x-pro-boost/issue/XPR-2), [XPR-3](https://linear.app/x-pro-boost/issue/XPR-3), [XPR-4](https://linear.app/x-pro-boost/issue/XPR-4), [XPR-5](https://linear.app/x-pro-boost/issue/XPR-5), [XPR-6](https://linear.app/x-pro-boost/issue/XPR-6), [XPR-7](https://linear.app/x-pro-boost/issue/XPR-7), [XPR-8](https://linear.app/x-pro-boost/issue/XPR-8), and [XPR-9](https://linear.app/x-pro-boost/issue/XPR-9) for this assistant-memory setup.
- Context7: connected documentation lookup for version-appropriate library/API references; it is not project memory.
- Superpowers: installed engineering workflow skills; it is not a persistent project database.
- PostHog: monitoring only after privacy masking/redaction is verified; never send KYC, game-account credentials, payment details, or secrets.

## Durable decision log

- Keep the current Supabase project; no parallel project or paid database branch.
- Owner decision (2026-12-12): use one canonical codebase on GitHub `main`. Bot behavior is developed and tested in `supabase/functions/discord-bot` and `supabase/functions/telegram-bot`; `integrations/staged-functions/` is legacy input only and must not receive new feature work. Preserve current production services until the complete release is explicitly approved.
- Never promote UI-only assumptions into production claims. Server-side authorization and database invariants must enforce sensitive transitions.
- No automatic role elevation from onboarding or client-side role selection.
- Financial changes require atomic server-side operations, idempotency, append-only audit/ledger semantics, and isolated concurrency tests.
- Identity and game-account evidence must remain private, access-controlled, and excluded from analytics/session replay.
