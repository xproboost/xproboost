# Xpro BOOST — Discord & Telegram Bot Expansion Plan

Status: staged planning artifact only. This file does not change either deployed bot.

## Non-negotiable compatibility and safety rules

- Preserve all current slash commands, Telegram commands, callback IDs, menus, and existing behavior. New routes must be additive; never repurpose an existing callback ID.
- Do not change wallet, balance, order settlement, withdrawal, payment, KYC, identity, or customer-private-data flows.
- Do not add paid infrastructure, external paid APIs, or new secrets as a prerequisite. Prefer the existing Supabase Edge Functions, Discord HTTP Interactions, Telegram Bot API, and existing database schema.
- Keep backend changes under `integrations/staged-functions/` until the owner explicitly approves promotion to shared production backend.
- Do not deploy or change Supabase secrets/webhooks as part of feature development.
- Every privileged Discord action must re-check the actor's guild permissions and bot permissions at execution time. Use least privilege; never request Administrator.
- Never log bot tokens, interaction tokens, Telegram secret tokens, Discord signatures, message content, or private customer data.

## Confirmed current baseline

### Discord
- HTTP Interactions endpoint with Ed25519 signature and timestamp verification.
- Existing menu/help/catalog, preferences, workspace, setup, publish, admin overview, channel/role tools, member moderation, and private support tickets.
- Slash commands remain fallback entry points; button/select interactions provide the primary experience.
- No persistent Gateway/WebSocket process is present.

### Telegram
- Webhook-based bot with private-chat-only handling for conversational updates.
- Existing inline keyboards, persisted conversation state, catalog/order/support/admin workflows, and webhook health actions.
- Existing callback IDs and state-machine behavior must remain backward compatible.

## Feature roadmap

### Phase 1 — Safe member experience (first implementation target)
1. **Unified Help & Quick Actions**
   - Add structured help categories and concise FAQ navigation in both bots.
   - Include Home / Back / Help navigation consistently.
   - Keep old `/help`, `/menu`, `/catalog` and Telegram callback routes working.
2. **Catalog UX**
   - Add search/filter and paginated navigation where the existing API and schema support it.
   - Display active games/services only; never calculate or accept client-supplied order prices.
   - Keep the website as the only place for authenticated order placement.
3. **User profile & preferences**
   - Show only safe profile metadata already available to the bot.
   - Provide language preference and clear navigation; do not expose email, phone, balance, order history, or KYC data.
4. **Support-ticket improvements**
   - Add clear ticket status and staff-facing claim/resolve controls only after verifying current channel ownership and permission logic.
   - Closing must never delete ticket history. Confirm destructive-looking actions explicitly.

### Phase 2 — Staff productivity
1. **Staff command center** with refreshable operational summaries that exclude financial/customer-private information.
2. **Ticket triage**: assign/claim, priority labels, and resolution reason, using existing storage if available; otherwise keep it channel-local and do not add a database migration without approval.
3. **Safe announcements**: preview, confirm, and publish to configured destinations; include rate limits and duplicate-send protection.
4. **Audit trail** for bot administrative actions, recording actor, action type, target resource ID, timestamp, and outcome only.

### Phase 3 — Reliability and quality
1. Add automated tests for Discord signature/timestamp validation, permission gates, interaction response types, Telegram webhook secret validation, callback routing, and duplicate-update handling.
2. Add structured health checks that report configuration state without revealing secret values.
3. Add graceful handling for Discord/Telegram rate limits, transient API errors, malformed callbacks, and expired interactions.
4. Add Arabic/English parity checks for all new user-facing messages.

## Platform constraints — do not promise unsupported features

- Discord HTTP Interactions do not receive ordinary chat messages, member-join events, or voice-state events. Real-time anti-spam, welcome-event listeners, and voice monitoring require a separate persistent Gateway runtime and hosting. Do not simulate these features with polling or claim they are active.
- Telegram bot updates are delivered by webhook; use Telegram's supported update types and preserve pending updates during webhook repair.
- Scheduled messages require a reliable scheduler/cron. Do not promise background scheduling until an existing free scheduler is verified and configured.

## Acceptance criteria for every feature PR

- Additive change only; legacy commands and callback IDs remain available.
- Tests pass for changed paths; Deno checks, app build, dependency audit, and security checks pass where applicable.
- No schema or production-secret changes unless separately reviewed and approved.
- No wallet/order/payment/KYC code touched.
- Changes remain staged until a separate production-promotion approval.
- Provide a test checklist that the owner can run from a phone, with exact command/button names and expected results.

## Immediate next engineering tasks

1. Build a source-backed inventory of every current Discord command, component custom ID, Telegram command, and callback ID before changing handlers.
2. Identify safe existing tables and RLS policies for non-sensitive ticket metadata; do not infer table shape from UI code.
3. Implement Phase 1 help/catalog navigation in isolated staged copies, with regression tests for legacy routes.
4. Submit a reviewable PR; do not merge or deploy staged backend changes automatically.
