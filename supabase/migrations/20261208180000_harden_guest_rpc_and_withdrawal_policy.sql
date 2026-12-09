-- Harden the legacy service-role-only guest order RPC and remove direct user withdrawal inserts.
-- The RPC remains unavailable to anon/authenticated; only its name resolution is hardened.
ALTER FUNCTION public.guest_create_order(jsonb) SET search_path = '';

-- Withdrawal requests must be created through a trusted atomic reservation operation.
-- Admins retain their existing ALL policy; owners retain SELECT-only access.
DROP POLICY IF EXISTS "Users create own withdraw_requests" ON public.withdraw_requests;
