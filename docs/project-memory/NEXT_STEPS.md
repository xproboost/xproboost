# Xpro BOOST — Next Steps

> Ordered execution queue. Refresh current PRs, branches, CI, and Linear before starting each item.

## Engineering and release safety

1. Complete the review of [PR #88](https://github.com/xproboost/xproboost/pull/88): refresh its head/base, inspect the full diff and review threads, verify CI, and resolve outstanding findings. Keep merge as a separate owner-approved action. Track in [XPR-2](https://linear.app/x-pro-boost/issue/XPR-2).
2. Investigate the failed mainline Supabase Local Database Tests run recorded in `CURRENT_STATUS.md`; reproduce locally/CI and document root cause before changing production.
3. Finish secure unified order lifecycle, customer payment confirmation, booster offers/claiming, and idempotent cross-channel synchronization. Track in [XPR-3](https://linear.app/x-pro-boost/issue/XPR-3).
4. Design and test the append-only financial ledger, atomic wallet/withdrawal operations, reconciliation, and settlement concurrency. Track in [XPR-4](https://linear.app/x-pro-boost/issue/XPR-4).
5. Complete worker application, private identity/evidence handling, and admin review/approval without automatic role elevation. Track in [XPR-5](https://linear.app/x-pro-boost/issue/XPR-5).
6. Complete Discord and Telegram interactive controls while preserving existing command names/callback compatibility; stage backend function changes under `integrations/staged-functions/`. Track in [XPR-6](https://linear.app/x-pro-boost/issue/XPR-6).
7. Audit Supabase RLS, grants, SECURITY DEFINER functions, and storage access with regression tests. Track in [XPR-7](https://linear.app/x-pro-boost/issue/XPR-7).
8. Configure privacy-safe PostHog monitoring only after masking/redaction is verified; exclude KYC, credentials, payment data, and game-account evidence. Track in [XPR-8](https://linear.app/x-pro-boost/issue/XPR-8).

## Per-task completion gate

- [ ] Read root `AGENTS.md` and relevant project memory.
- [ ] Read the linked Linear issue and refresh related PR/branch state.
- [ ] Use Context7 for current docs when external APIs/libraries/CLIs are involved.
- [ ] Write or update tests before behavior changes (TDD); confirm the expected failing case first.
- [ ] Run targeted tests, then the full relevant suite, lint, type checks, build, security checks, and local database tests as applicable.
- [ ] Inspect the full diff for unrelated changes, secret leakage, data exposure, and accidental workflow/deployment triggers.
- [ ] Record exact commit SHA, PR URL, CI run IDs/results, and remaining risks.
- [ ] Stop before merge, deployment, production migration, live financial action, or secret rotation unless the owner explicitly authorizes that action.
