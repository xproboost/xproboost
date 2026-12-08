-- The service_role bypasses Storage RLS and does not need a permissive DELETE policy.
-- This policy was assigned to {public}, which includes anon and authenticated roles.
-- Removing it prevents client roles from deleting payment proof objects.
DROP POLICY IF EXISTS "Service role can delete payment proofs" ON storage.objects;
