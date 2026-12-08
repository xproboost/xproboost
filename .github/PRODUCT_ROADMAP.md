# XproBOOST Global Platform — Product & Engineering Roadmap

## Product objective

Build XproBOOST as a trustworthy, international gaming-services marketplace with one operational core shared by the website, Telegram, Discord, customer support, and booster workforce. The product must earn trust through verifiable prices, clear service scope, reliable fulfillment, transparent policies, and measurable service quality. No fabricated reviews, live-order counters, availability, delivery promises, or competitor claims.

## Current repository baseline (reviewed 2026-12-08)

- Frontend: React 18, TypeScript, Vite, Tailwind, shadcn/ui, React Router.
- Backend/data: Supabase Auth, Postgres, Storage, Edge Functions and RLS.
- Existing user roles and route areas: client, booster, employee, marketer, admin.
- Existing Telegram Edge Function: `supabase/functions/telegram-bot/index.ts`.
- Existing order entry points include `GameDetail.tsx` and `ClientOrder.tsx`; price calculation is currently duplicated in browser code.
- Existing booster workspace includes orders, games, wallet, achievements and chat.
- No Discord bot integration was found in the reviewed repository tree.
- Existing GitHub delivery workflow builds with Vite on Node 20 and 22 and auto-merges successful PRs. A successful frontend build is not proof of secure business logic or production readiness.

## Critical engineering findings to address first

1. **Price authority:** order screens calculate totals in the browser and submit monetary fields such as `final_price`, commission and booster profit. Browser values are user-controllable. The server must recalculate and persist authoritative quote/order totals.
2. **Identity linking:** web order flows create `bot_users` records with randomly generated numeric Telegram IDs. A web identity must never impersonate a Telegram identity. Use a nullable Telegram ID and a stable unique link to the Supabase auth user.
3. **Duplicate order paths:** public game detail and authenticated client order flows contain separate order-creation logic. Consolidate both behind one validated server-side order service.
4. **Coupon concurrency:** validating a coupon in the browser and incrementing `used_count` separately can race. Coupon reservation/redemption must be atomic and enforce limits on the server.
5. **Booster authorization:** booster dashboards call privileged-looking RPCs and read assigned work. Review the function definitions and RLS to ensure a booster can only see and update orders assigned to them and cannot set their own payout.
6. **Bot security:** the Telegram function uses a service-role client. Verify webhook secret validation, role checks, payload validation, rate limits, and audit logging on every state-changing path before expanding bot capabilities.
7. **KYC privacy:** collect only what is required, restrict access to authorized reviewers, use private storage and short retention rules, and never expose identity documents in bot messages or public URLs.
8. **Secrets:** do not add bot tokens, payment credentials, service-role keys, or webhook secrets to frontend code or Git. Configure them only as managed server-side secrets.

## Target platform architecture

### Shared commerce and operations core
- One authoritative service catalog with game, region/platform, service type, scope, prerequisites, current availability, estimated turnaround range, cancellation/refund policy, and published price rules.
- Server-side quote endpoint that validates the requested service and modifiers, computes tax/fees/discounts/commission, returns a short-lived quote ID, and stores an immutable quote snapshot.
- Server-side order creation that consumes a valid quote exactly once, checks payment state, assigns a unique order number, and records an audit event.
- Explicit order state machine: draft → awaiting payment → paid/queued → assigned → in progress → submitted for review → completed; cancellation, dispute, refund and failure paths are first-class states.
- Idempotency keys for order creation, payment callbacks, coupon redemption, and payout operations.
- Append-only financial ledger for customer charges, provider fees, booster earnings, refunds, adjustments and withdrawals. Never calculate wallet balances from client-submitted values.
- Realtime updates for customer, assigned booster, employee and admin views, filtered by authorization.
- One notification/outbox service to fan out reliable events to website, Telegram, Discord and email without creating duplicate orders or notifications.

### Customer experience
- Fast browse/search by game, platform, region and service.
- Clear service pages with inclusions, exclusions, prerequisites, estimated time range, current availability and policy.
- Guided order builder: game → service → options → quote → account/safety requirements → payment → confirmation.
- Display itemized pricing, currency, exchange-rate timestamp where applicable, coupon savings, fees, and final payable total before confirmation.
- Guest checkout with verifiable email/phone contact and a secure way to claim/link the order after account creation.
- Customer dashboard for order timeline, messages, evidence, invoices, support and dispute/refund requests.
- Accessible responsive UX, Arabic RTL and English LTR initially; internationalization designed for more locales.

### Booster workforce
- Public recruitment page and application flow for game specializations, platform/region, experience, availability, portfolio/evidence and assessment.
- Application states: submitted, screening, assessment, approved, rejected, suspended.
- Secure identity verification handled through a restricted workflow; never require a booster to share game passwords with staff.
- Booster profile with skills, approved games/services, capacity, availability calendar, quality metrics and policy acknowledgements.
- Matching/assignment based on skill, region, workload, availability, quality and service requirements; human override with audit trail.
- Booster workspace: eligible jobs, accept/decline deadlines, task checklist, customer communication, evidence submission, status updates, earnings ledger and withdrawal requests.
- Payouts are calculated and approved server-side; no booster can edit their own rate, commission or balance.

### Telegram and Discord
- Both bots are clients of the same authenticated backend APIs and event system; neither bot owns separate prices, balances or order state.
- Telegram: preserve and audit the current bot, fix identity linking, add secure deep links, customer order tracking, quote preview, support escalation, booster application/status, and admin notifications.
- Discord: create a separate bot integration with slash commands, buttons/modals, OAuth account linking, role sync based on verified platform roles, private ticket threads, order status notifications, and booster application entry point.
- Bind each external account to one verified platform user through signed, expiring, single-use linking challenges. Never trust a Discord/Telegram username as identity.
- Enforce per-user and per-channel rate limits, permission checks, webhook signature/secret validation, replay protection, and event deduplication.
- Keep tokens in Supabase/Vercel server-side secrets; do not expose them to the browser.

### Administration and trust
- Admin control center for catalog, price rules, availability, order operations, booster approvals, support, disputes, refunds, coupons, campaigns, risk flags, and audit history.
- Employee permissions scoped by job function; high-impact actions require reason capture and optional second approval.
- Operational dashboards use actual database aggregates and label their time windows; no seeded fake activity.
- Published policies for privacy, account safety, acceptable services, delivery estimates, cancellation, refunds, disputes and booster conduct.
- Customer ratings/reviews are tied to completed orders and verified users; moderate abuse without fabricating testimonials.

## Pricing model and price integrity

- Prices are managed as configurable rules per game/service/region/platform, with effective dates and an explicit currency.
- Inputs can include rank/level delta, quantity, difficulty, server region, rush option, special modifiers and verified availability.
- The backend calculates the customer price and booster share from versioned rules. The frontend only displays the server quote.
- Store quote rule version, currency, exchange-rate source/time, line items, discount, fees, total, commission and booster share with the order.
- Price changes after checkout never silently alter an existing paid order.
- Do not publish a price until operations has entered and reviewed a real cost basis and delivery capacity. Hide unavailable or unpriced services rather than inventing a price.
- FX conversion is informational unless a payment provider settles in that currency; show the actual settlement currency and rate timestamp.

## Delivery phases and acceptance gates

### Phase 0 — Audit and containment
- Map schema, RLS policies, RPCs, triggers, Edge Functions, payment callbacks and every order creation/update path.
- Fix the browser-authoritative pricing and fake Telegram identity patterns.
- Add tests for quote math, coupon limits, idempotency and role isolation.
- Confirm environment secrets and remove any public repository secret exposure only after production configuration is verified.
- Gate: security review and staging tests pass; no production schema changes without backup and rollback plan.

### Phase 1 — Commerce foundation
- Implement centralized catalog, versioned pricing rules, server quotes, atomic order creation, coupon redemption and order state machine.
- Consolidate web checkout paths and make guest/customer identity linking reliable.
- Gate: tampered browser totals are ignored; duplicate requests cannot create duplicate orders or charges; all order transitions are authorized and audited.

### Phase 2 — Booster marketplace
- Build recruitment/application review, skill profiles, availability, matching, task evidence, earnings ledger and withdrawal workflow.
- Gate: booster sees only assigned/eligible work and cannot alter price, commission or wallet totals.

### Phase 3 — Unified communications
- Harden Telegram and build Discord against the same backend APIs and event outbox.
- Gate: linking is verified and expiring; bot actions enforce platform permissions; retries do not duplicate actions.

### Phase 4 — Global customer experience
- Redesign browse, service detail, checkout, order tracking, account, support and responsive navigation.
- Add Arabic/English localization, accessibility, SEO metadata, performance budgets and analytics consent.
- Gate: mobile usability, accessibility, SEO and conversion flows tested with real users.

### Phase 5 — Growth and reliability
- Verified referral/affiliate program, loyalty, controlled promotions, CRM segmentation, support SLAs, fraud/risk monitoring, service quality analytics and incident runbooks.
- Gate: metrics are sourced from real events, consent is respected, and all campaigns have measurable attribution.

## Non-negotiable release checklist

- [ ] No service-role key, bot token, payment secret or private credential in frontend bundles or Git.
- [ ] RLS and RPC authorization tested for every role and unauthenticated access.
- [ ] All prices, discounts, commissions, payouts and refunds computed/validated server-side.
- [ ] Payment webhooks authenticated, idempotent and reconciled against provider transactions.
- [ ] Order transitions validated by a server-side state machine and audit logged.
- [ ] Telegram/Discord account linking verified, expiring and replay resistant.
- [ ] Real service availability, cost basis and delivery estimates reviewed by operations.
- [ ] Backups, migrations and rollback plan tested before production database changes.
- [ ] Build, lint, unit/integration tests and deployment smoke tests pass.
- [ ] No fake reviews, fake counters, fake online users, fake earnings or unsupported guarantees.

## Implementation rule

Work in focused short-lived branches from the latest `main`, open PRs to `main`, and rely on the existing CI/auto-merge workflow. Do not make high-impact database, payment, KYC, or production-data changes until their schema, RLS, dependencies, secrets, and rollback path have been reviewed.
