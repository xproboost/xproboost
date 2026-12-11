-- This function is a trigger implementation, not a client-callable RPC.
-- PostgreSQL checks EXECUTE privilege when the trigger is created; client roles
-- do not need EXECUTE permission when the trigger fires.
REVOKE ALL ON FUNCTION public.grant_approved_role_application()
  FROM PUBLIC, anon, authenticated, service_role;
