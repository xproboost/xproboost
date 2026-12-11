# Xpro BOOST — Experience-First Preview

**Date:** 2026-12-12  
**Status:** Implementation brief for the isolated review branch  
**Branch:** `feat/experience-first-site-bots-20261212`

## Decision

Build a reviewable, responsive experience prototype before connecting or changing data flows. The prototype lives at `/preview/experience` on the feature branch and uses local, clearly labelled sample data only.

## Audience and outcome

The owner needs to inspect the customer-facing website journey and the Telegram/Discord button experience, click through realistic flows, and approve the interaction model before database and production integration work begins.

## In scope

- A responsive website preview with a premium Xpro BOOST visual direction, featured games, service cards, trust cues, and a multi-step order draft.
- A Telegram-style bot simulator with inline buttons and clear back/home navigation.
- A Discord-style bot simulator with slash-command entry points and component buttons.
- Local sample content for games, services, FAQ, and a sample order. No live prices or availability are implied.
- A visible preview-only notice. Every order action ends as a local draft; it must never submit, charge, message a real user, or persist to Supabase.
- Keyboard-accessible controls, responsive mobile layout, empty/error handling in the simulator, and unit tests for the navigation state model.

## Out of scope

- Supabase reads/writes, auth, RPCs, storage, payment proof, wallet, referral, KYC, or order creation.
- Calling Telegram Bot API or Discord API, registering commands, editing webhooks, sending messages, or creating channels/roles.
- Replacing the current public landing page or changing its existing database integration.
- Publishing or merging the feature branch.

## UX principles

1. Keep the website and both bots on the same vocabulary and customer journey.
2. Make primary actions obvious; keep back/home/help available throughout the bot flow.
3. Explain what happens next before a user commits to a step.
4. Never display demo data as live catalog, live price, or real order state.
5. Keep the prototype isolated from production functionality until approval.

## Proposed website flow

Home → choose game → choose service → enter demo details → review draft.  
The final action is labelled “إنشاء معاينة الطلب” and produces a local confirmation marked “تجريبي — لم يتم إرسال الطلب”.

## Proposed shared bot flow

Start / Menu → Catalog → Game → Service → Service details → Order draft.  
Other menu destinations: My orders (sample record), Account (sample profile), Help / FAQ, and Support instructions.  
The Discord simulator additionally exposes `/menu`, `/catalog`, and `/help` as visible entry points.

## Acceptance criteria

- The preview route loads without Supabase calls and is accessible on mobile and desktop.
- Website, Telegram, and Discord previews all use the same sample game/service labels.
- Every visible interactive control has a real local action; no inert buttons.
- Order creation is local-only and visibly marked as a draft.
- Back, home, restart, and help work from all simulator states.
- Unit tests cover navigation, selection, back, reset, and draft completion.
- Existing production routes, bots, migrations, secrets, webhooks, and customer data remain untouched.
