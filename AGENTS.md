# Engineering rules

- Resolve game media through the typed local registry and GameImage; Vite owns URLs and responsive variants, avoiding runtime path/CDN failures.
- Never fall back from secure create_order to client-priced guest_create_order; unavailable server contracts must fail closed.
- The owner has approved a single-mainline development model. Implement and maintain bot behavior in the canonical `supabase/functions/{discord-bot,telegram-bot}` handlers and their colocated tests. Do not add new feature work to `integrations/staged-functions`; treat existing staged copies as legacy migration inputs only, and remove them only after all required behavior is safely integrated and verified. Never deploy Edge Functions or change live webhooks/secrets without explicit release approval.
- Authenticate admin integrations server-side with the existing roles table; no browser tokens or schema changes are needed for provider configuration.
- Keep database schema changes in reviewed Drizz​​le/Supabase migration files committed to GitHub. Do not connect, provision, or apply migrations to any database until the owner explicitly selects the target environment and approves the operation.

## Persistent project memory and assistant handoff

- Before every task, read `docs/project-memory/PROJECT_MEMORY.md`, `CURRENT_STATUS.md`, `NEXT_STEPS.md`, and `SECURITY_RULES.md` in addition to this file and the relevant feature documentation.
- Refresh GitHub branch/PR/CI state and the linked Linear issue; dated memory is a snapshot, never a substitute for live verification.
- Use Context7 for current library, SDK, API, and CLI documentation before writing integrations or code that depends on external interfaces.
- Use the installed Superpowers skills where applicable: brainstorming, writing-plans, TDD, systematic-debugging, code review, and verification-before-completion.
- Keep Linear work in the existing Xpro BOOST — Unified Platform project. Update existing XPR issues; do not create duplicate tracking items.
- At every handoff, update `CURRENT_STATUS.md`, `NEXT_STEPS.md`, and `CHANGELOG.md` with confirmed facts, exact commit/PR/CI evidence, and unresolved risks.
- Never store secrets, identity documents, customer records, payment evidence, or game-account credentials in project memory, issues, logs, or analytics.
- Do not merge, deploy, apply production migrations, publish Edge Functions, or modify live secrets/webhooks without explicit owner approval.
