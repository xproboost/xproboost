# Xpro BOOST — Next Steps

> Ordered execution queue. Refresh current PRs, branches, CI, and Linear before starting each item.

## Immediate staged work

1. Complete review of [PR #88](https://github.com/xproboost/xproboost/pull/88): refresh head/base, inspect full diff and review threads, verify CI, and resolve outstanding findings. Merge remains a separate owner-approved action. Track in [XPR-2](https://linear.app/x-pro-boost/issue/XPR-2).
2. Complete visual QA for [PR #92](https://github.com/xproboost/xproboost/pull/92) at desktop and mobile widths. The Vercel deployment build passed, but the preview currently redirects to Vercel Authentication. Do not create a public share link or change Vercel plan without owner approval.
3. After PR #88 is merged by the owner, retarget [PR #94](https://github.com/xproboost/xproboost/pull/94) to main and review the stacked diff again. If approved, deploy in this order: `kyc-media` signer, staged Telegram bot, then Admin KYC UI. Verify admin receives a signed URL and a normal authenticated user receives 403. Do not deploy while PR #94 remains Draft.
4. Complete the actual worker application lifecycle across website, Discord, and Telegram: application intake, selected games, required game-account evidence, private ID/selfie evidence, application status, admin review, rejection/resubmission, audit history, and role grant only after approval. Track in [XPR-5](https://linear.app/x-pro-boost/issue/XPR-5/astkmal-tqdym-alamlyn-walthqq-mn-alhwyh-wmrajah-alidarh). The KYC media PR alone does not complete this workflow.

## Platform integrity and backend

5. Investigate the failed mainline Supabase Local Database Tests run recorded in `CURRENT_STATUS.md`; reproduce and document root cause before any production change.
6. Finish the secure unified order lifecycle: customer payment confirmation, booster offers/claiming, assignment, work start, delivery, review, cancellation, and idempotent synchronization across all channels. Use trusted atomic server-side transitions only. Track in [XPR-3](https://linear.app/x-pro-boost/issue/XPR-3).
7. Design and test the append-only financial ledger, atomic wallet/withdrawal operations, reconciliation, refunds, and settlement concurrency. Track in [XPR-4](https://linear.app/x-pro-boost/issue/XPR-4).
8. Complete Discord and Telegram interactive controls while preserving existing command names and callback compatibility. Fix duplicate channel/category creation, command registration drift, and button state handling. Stage backend function changes under `integrations/staged-functions/`. Track in [XPR-6](https://linear.app/x-pro-boost/issue/XPR-6).
9. Audit Supabase RLS, grants, SECURITY DEFINER functions, and storage access with regression tests. Do not change production grants by name alone. Track in [XPR-7](https://linear.app/x-pro-boost/issue/XPR-7).
10. Configure privacy-safe PostHog monitoring only after masking/redaction is verified; exclude KYC, credentials, payment data, and game-account evidence. Track in [XPR-8](https://linear.app/x-pro-boost/issue/XPR-8).

## Per-task completion gate

- [ ] Read root `AGENTS.md` and relevant project memory.
- [ ] Read the linked Linear issue and refresh related PR/branch state.
- [ ] Use Context7 for current docs when external APIs/libraries/CLIs are involved.
- [ ] Write or update tests before behavior changes (TDD); confirm the expected failing case first.
- [ ] Run targeted tests, then the full relevant suite, lint, type checks, build, security checks, and local database tests as applicable.
- [ ] Inspect the full diff for unrelated changes, secret leakage, data exposure, and accidental workflow/deployment triggers.
- [ ] Record exact commit SHA, PR URL, CI run IDs/results, and remaining risks.
- [ ] Stop before merge, deployment, production migration, live financial action, or secret rotation unless the owner explicitly authorizes that action.
