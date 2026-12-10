# Private KYC Media — Design

Date: 2026-12-10
Status: implementation in an isolated branch; no production deployment authorized.

## Intent
Protect booster identity documents and selfies submitted through Telegram. The current Telegram handler builds a Telegram file URL containing the bot token and stores that URL in `kyc_verifications`; the Admin KYC page renders the stored URL directly. The `kyc-documents` bucket already exists and is private. The live KYC table currently contains zero rows, so there are no existing KYC photo URLs to migrate.

## Goals
- Download Telegram photos only inside the trusted Edge Function.
- Store image bytes in the existing private `kyc-documents` bucket under a bot-user-scoped random path.
- Store only the storage object path in the existing `id_photo_url` / `selfie_photo_url` columns; never store a Telegram URL or bot token.
- Provide short-lived (300-second) signed URLs only to authenticated administrators through a staged Edge Function.
- Update Admin KYC so it never renders database values as image URLs.
- Add CI coverage for staged Telegram and KYC media functions.

## Non-goals
- No production database schema changes, RLS changes, bucket changes, secret rotation, webhook changes, function deployment, or KYC data migration in this branch.
- No changes to payment proofs, wallet operations, or KYC approval policy.
- No public bucket access and no permanent image URLs.

## Architecture
1. Telegram staged function validates the Telegram file response, enforces a 10 MiB maximum and image MIME allowlist, uploads bytes to `kyc-documents/<bot_user_id>/kyc/<kind>-<uuid>.<ext>`, then stores that path in the existing KYC row.
2. A staged `kyc-media` Edge Function requires a valid Supabase user JWT and an `admin` row in `user_roles`. It accepts only a verification UUID and media kind, reads the matching path from `kyc_verifications` using the service role, verifies the path is scoped to that record's bot user, and returns a five-minute signed URL.
3. Admin KYC requests signed URLs on demand and displays them only in the preview dialog. It does not place `id_photo_url` or `selfie_photo_url` values directly in `img.src`.

## Constraints
- Keep backend changes under `integrations/staged-functions/` until the owner explicitly approves deployment.
- Preserve the existing Supabase project and private bucket.
- Never log bot tokens, Telegram file URLs, document bytes, or signed URLs.
- All new behavior must have regression tests and pass Deno checks plus the existing web typecheck/build.
- Any later production rollout must deploy the signer before enabling the Admin KYC UI and bot upload path.
