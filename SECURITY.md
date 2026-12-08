# Security Policy

## Scope
XproBOOST handles customer identities, orders, payments, wallets, commissions, and staff/booster access. Treat these as sensitive business data.

## Reporting
Do not publish exploit details, credentials, customer records, or proof-of-concept payloads in public issues. Use GitHub's private vulnerability reporting / Security Advisories for this repository where available.

## Required engineering controls
- Keep service-role and provider secrets server-side only. Never use a `VITE_` prefix for a secret.
- Use Row Level Security on every table exposed through Supabase Data API.
- Review every RLS policy for both row ownership and role authorization; authentication alone is not authorization.
- Keep privileged functions out of exposed schemas where possible. For unavoidable SECURITY DEFINER functions, pin `search_path`, validate the caller and inputs, and grant EXECUTE only to required roles.
- Derive prices, discounts, commissions, wallet movements, and payment state on trusted server-side code.
- Verify payment provider signatures server-side; never trust browser redirects as proof of payment.
- Use idempotency keys and transactional writes for order, coupon, wallet, and commission mutations.
- Validate Telegram/Discord webhook secrets and external account-link challenges server-side.
- Rate-limit public endpoints and guest checkout; log security-relevant events without logging secrets.
- Keep dependencies locked and review dependency alerts before release.

## Release checklist
1. Run build, unit tests, static analysis, dependency review, and CodeQL.
2. Review database migrations and RLS policies against the actual production project.
3. Test guest and authenticated order flows, retries, coupon limits, and authorization boundaries in staging.
4. Verify Vercel headers, environment configuration, runtime errors, and rollback readiness.
5. Do not claim a security control is complete until it has been tested in the deployed environment.
