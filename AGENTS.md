# Engineering rules

- Resolve game media through the typed local registry and GameImage; Vite owns URLs and responsive variants, avoiding runtime path/CDN failures.
- Never fall back from secure create_order to client-priced guest_create_order; unavailable server contracts must fail closed.
- Stage bot backend changes under integrations/staged-functions, not supabase/functions, until the owner approves shared-backend deployment; Cloud auto-deploy affects the published app too.
- Authenticate admin integrations server-side with the existing roles table; no browser tokens or schema changes are needed for provider configuration.
- Apply database changes through the Lovable Database migration tool; keep its generated Drizzle migration history with the project so applied changes remain traceable.

## Persistent project memory and assistant handoff

- Before every task, read `docs/project-memory/PROJECT_MEMORY.md`, `CURRENT_STATUS.md`, `NEXT_STEPS.md`, and `SECURITY_RULES.md` in addition to this file and the relevant feature documentation.
- Refresh GitHub branch/PR/CI state and the linked Linear issue; dated memory is a snapshot, never a substitute for live verification.
- Use Context7 for current library, SDK, API, and CLI documentation before writing integrations or code that depends on external interfaces.
- Use the installed Superpowers skills where applicable: brainstorming, writing-plans, TDD, systematic-debugging, code review, and verification-before-completion.
- Keep Linear work in the existing Xpro BOOST — Unified Platform project. Update existing XPR issues; do not create duplicate tracking items.
- At every handoff, update `CURRENT_STATUS.md`, `NEXT_STEPS.md`, and `CHANGELOG.md` with confirmed facts, exact commit/PR/CI evidence, and unresolved risks.
- Never store secrets, identity documents, customer records, payment evidence, or game-account credentials in project memory, issues, logs, or analytics.
- Do not merge, deploy, apply production migrations, publish Edge Functions, or modify live secrets/webhooks without explicit owner approval.
