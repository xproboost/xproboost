# Engineering rules

- Resolve game media through the typed local registry and GameImage; Vite owns URLs and responsive variants, avoiding runtime path/CDN failures.
- Never fall back from secure create_order to client-priced guest_create_order; unavailable server contracts must fail closed.
- Stage bot backend changes under integrations/staged-functions, not supabase/functions, until the owner approves shared-backend deployment; Cloud auto-deploy affects the published app too.
- Authenticate admin integrations server-side with the existing roles table; no browser tokens or schema changes are needed for provider configuration.
- Apply database changes through the Lovable Database migration tool; keep its generated Drizzle migration history with the project so applied changes remain traceable.