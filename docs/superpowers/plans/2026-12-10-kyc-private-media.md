# Private KYC Media Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Store KYC identity images in the existing private Supabase bucket and expose them to administrators only through five-minute signed URLs.

**Architecture:** The Telegram bot downloads image bytes server-side and stores a random object path, never a Telegram file URL. A staged admin-only Edge Function resolves a verification ID and media kind to a short-lived signed URL; the Admin KYC page requests this URL on demand.

**Tech Stack:** Deno 2, Supabase Edge Functions, Supabase Storage private bucket, Supabase JS, React, TypeScript, Vitest, GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-12-10-kyc-private-media-design.md`

## Global Constraints
- Do not change production Supabase schema, RLS, buckets, records, secrets, or webhooks.
- Keep all backend function changes under `integrations/staged-functions/`.
- Do not deploy Edge Functions or merge this branch.
- Reuse the existing private `kyc-documents` bucket.
- Never store or log Telegram file URLs, bot tokens, image bytes, or signed URLs.
- Use a maximum image size of 10 MiB and allow only JPEG, PNG, and WebP.
- Signed media URLs expire after 300 seconds.
- Preserve the existing KYC columns and store object paths in them.

## Review Focus
- Non-admin JWTs must not obtain a signed URL, even with a valid verification ID.
- A caller cannot request a path directly or substitute another user's object path; the resolver is CORS-limited to the production site and disables caching.
- Missing, expired, malformed, oversized, or non-image Telegram files fail without updating KYC rows.
- Failed database updates must not leave a newly uploaded object orphaned.
- Legacy external URLs must never be rendered directly by the Admin KYC UI.

---

### Task 1: Add failing staged KYC media contracts and CI coverage

**Files:**
- Create: `integrations/staged-functions/telegram-bot/contract.test.ts`
- Create: `integrations/staged-functions/kyc-media/contract.test.ts`
- Modify: `.github/workflows/edge-functions-check.yml`

**Interfaces:**
- Produces test contracts for the staged Telegram uploader and admin media signer.

- [x] **Step 1: Write failing Telegram upload contract tests** asserting private bucket upload, random scoped object paths, 10 MiB limit, MIME allowlist, and path-only persistence.
- [x] **Step 2: Write failing signer contract tests** asserting JWT validation, admin-role check, verification-row lookup, bot-user path scoping, and 300-second signed URLs.
- [x] **Step 3: Extend CI triggers and steps** to type-check and test staged Telegram and KYC media functions.
- [x] **Step 4: Run the staged Deno tests** and confirm they fail because the implementation is not present.

### Task 2: Secure Telegram KYC photo upload

**Files:**
- Modify: `integrations/staged-functions/telegram-bot/index.ts`
- Test: `integrations/staged-functions/telegram-bot/contract.test.ts`

**Interfaces:**
- Consumes: Telegram photo file ID, bot-user UUID, and KYC media kind.
- Produces: `storeKycPhoto(botUserId: string, fileId: string, column: "id_photo_url" | "selfie_photo_url"): Promise<string>`, returning a private storage path.

- [x] **Step 1: Implement the uploader** using Telegram `getFile`, server-side download through a sanitized Telegram downloader, size/MIME validation, random object key, and private bucket upload.
- [x] **Step 2: Persist only the object path** in the matching pending KYC row; on database update failure remove the just-uploaded object.
- [x] **Step 3: Replace both identity-photo and selfie handlers** with the uploader and remove all direct Telegram URL persistence.
- [x] **Step 4: Run the staged Telegram Deno tests and type-check.**

### Task 3: Add admin-only signed media resolver

**Files:**
- Create: `integrations/staged-functions/kyc-media/index.ts`
- Test: `integrations/staged-functions/kyc-media/contract.test.ts`

**Interfaces:**
- Request: `{ verification_id: string, media_type: "id_photo" | "selfie_photo" }`.
- Success response: `{ signedUrl: string, expiresIn: 300 }`.
- Errors: 401 unauthenticated, 403 non-admin, 404 missing record/media, 400 malformed input.

- [x] **Step 1: Implement bearer-token verification** with Supabase Auth.
- [x] **Step 2: Verify the caller's `admin` role** using the existing `user_roles` table.
- [x] **Step 3: Resolve the requested media path from the verification row** with the service role; reject external URLs, traversal, malformed JSON, and paths outside the exact bot-user-scoped image key format.
- [x] **Step 4: Create a 300-second signed URL** from the private `kyc-documents` bucket.
- [x] **Step 5: Run signer Deno tests and type-check.**

### Task 4: Update Admin KYC media viewing

**Files:**
- Modify: `src/pages/AdminKYC.tsx`
- Create: `src/lib/kyc-media.ts`
- Test: `src/lib/kyc-media.test.ts`

**Interfaces:**
- `getKycSignedMedia(verificationId: string, mediaType: "id_photo" | "selfie_photo"): Promise<string>`.

- [x] **Step 1: Write failing tests** for media-type validation, missing signed URL, and rejection of non-HTTPS results.
- [x] **Step 2: Implement the typed Edge Function client helper.**
- [x] **Step 3: Replace direct `img.src` usage and raw URL previews** with an on-demand signed-URL request; show a safe error for legacy external URLs.
- [x] **Step 4: Run the focused Vitest test, full web tests, typecheck, lint on changed files, and production build.**

### Task 5: Final verification and handoff

**Files:**
- Modify: `docs/SECURITY_AUDIT_FINDINGS_AR.md`
- Modify: `integrations/staged-functions/README.md`

- [x] **Step 1: Document the private-media flow and staged deployment order.**
- [x] **Step 2: Record that the live KYC table was empty at inspection and no legacy media migration was required at that time.**
- [x] **Step 3: Run all staged Deno checks, web tests, typecheck, lint, and build; inspect the complete diff for secrets and unrelated changes.**
- [x] **Step 4: Keep the PR Draft and stop before deployment, secret rotation, database changes, or merge.**

## Verification Commands
- `deno check integrations/staged-functions/telegram-bot/index.ts`
- `deno test --allow-read=integrations/staged-functions/telegram-bot/index.ts integrations/staged-functions/telegram-bot/contract.test.ts`
- `deno check integrations/staged-functions/kyc-media/index.ts`
- `deno test --allow-read=integrations/staged-functions/kyc-media/index.ts integrations/staged-functions/kyc-media/contract.test.ts`
- `npm test -- --run src/lib/kyc-media.test.ts`
- `npm run typecheck`
- `npm run build`
