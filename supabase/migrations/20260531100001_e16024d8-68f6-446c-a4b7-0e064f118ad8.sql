-- 1) Remove overly-broad payment-proofs SELECT policy.
-- Owner-scoped + admin policies remain.
DROP POLICY IF EXISTS "Authenticated users can view payment proofs" ON storage.objects;

-- 2) Remove public SELECT on marketplace_accounts to prevent leaking account_details.
-- Admins and sellers retain access via existing ALL policies.
DROP POLICY IF EXISTS "Public view approved marketplace listings" ON public.marketplace_accounts;