# Xpro BOOST — Security Rules for Assistants

## Never store in repository memory, issues, analytics, or logs

- Supabase service-role keys, JWT secrets, database passwords, OAuth tokens, Discord/Telegram bot tokens, webhook secrets, API keys, recovery codes, or session cookies.
- Customer identity documents, face/ID photos, personal contact details, private payment evidence, or raw game-account credentials.
- Any production data dump or real customer record.

## Identity and evidence

- Keep KYC and game-account evidence in private storage with server-enforced access checks and short-lived signed URLs where appropriate.
- Never expose private evidence in public Discord/Telegram channels, client-side logs, analytics, error traces, or session replay.
- Do not grant worker/booster/admin roles automatically from onboarding or user-selected fields. Require the approved server-side review flow.
- Preserve ownership checks and authorization checks separately; authentication alone is not authorization.

## KYC media hardening

- Store KYC images only in the existing private `kyc-documents` bucket; persist an object path, never a Telegram file URL or bot token.
- Download Telegram media only inside the trusted Edge Function. Never log tokenized Telegram URLs or forward raw fetch exceptions to users.
- Admin image access must verify the user's JWT and the `admin` role server-side, derive the object path from the KYC row, and issue a short-lived signed URL (300 seconds).
- Never render `id_photo_url` or `selfie_photo_url` database values directly as `img.src`; never make the KYC bucket public.
- The staged KYC media implementation is not production-ready until the signer, Telegram uploader, and Admin KYC UI are deployed in the documented order and real admin/non-admin access tests pass.

## Supabase and database

- Use the existing Supabase project as the single source of truth.
- Keep RLS enabled for Data API-exposed tables and review policies for both ownership and role boundaries.
- Review each SECURITY DEFINER function's search_path, caller validation, input validation, and EXECUTE grants.
- Do not remove grants or disable public RPCs by name alone; verify intended public behavior and regression tests.
- Never use production for tests, load tests, concurrency tests, or migration experiments.
- Do not apply migrations or alter production schema without an isolated validation path and explicit owner approval.

## Financial and order integrity

- Do not directly edit wallet balances, ledger entries, payment states, commissions, escrow, or withdrawal states from browser or bot clients.
- Sensitive transitions must use trusted, atomic, idempotent server-side operations and append-only audit/ledger records.
- No real top-ups, payments, refunds, withdrawals, or payouts during testing.
- Fail closed if a secure server contract is unavailable; do not fall back to client-priced or non-atomic flows.

## GitHub Actions and release controls

- Use the least permissions required for each workflow.
- Treat pull-request code and artifacts as untrusted input; never use privileged `pull_request_target` workflows to check out and execute untrusted PR code.
- Do not echo secrets or pass them to untrusted actions.
- Do not add duplicate CodeQL workflows; inspect existing configuration first.
- A green workflow is evidence for that commit and workflow only, not a production readiness certification.
- Never merge, deploy, publish Edge Functions, modify webhooks, or rotate secrets without explicit owner approval.
