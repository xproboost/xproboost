-- Centralize activity log access under the scoped admin model.
-- Preserve legacy admin access only for accounts without a central admin_access row.
-- Authenticated activity records are actor-bound and append-only through RLS.

ALTER TABLE public.activity_logs
  ADD COLUMN IF NOT EXISTS actor_user_id uuid
  REFERENCES auth.users(id) ON DELETE SET NULL
  DEFAULT auth.uid();

CREATE INDEX IF NOT EXISTS activity_logs_created_at_idx
  ON public.activity_logs (created_at DESC);

CREATE INDEX IF NOT EXISTS activity_logs_actor_created_at_idx
  ON public.activity_logs (actor_user_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.bind_activity_log_actor()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
BEGIN
  IF v_actor IS NOT NULL THEN
    NEW.actor_user_id := v_actor;
    NEW.performed_by := COALESCE(
      NULLIF(auth.jwt() ->> 'email', ''),
      v_actor::text
    );
  END IF;
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.bind_activity_log_actor() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS activity_logs_bind_actor ON public.activity_logs;
CREATE TRIGGER activity_logs_bind_actor
BEFORE INSERT ON public.activity_logs
FOR EACH ROW
EXECUTE FUNCTION public.bind_activity_log_actor();

DROP POLICY IF EXISTS "Admins can manage activity_logs" ON public.activity_logs;

CREATE POLICY activity_logs_scoped_read
ON public.activity_logs
FOR SELECT
TO authenticated
USING (
  public.is_super_admin(auth.uid())
  OR public.has_admin_permission('users', auth.uid())
  OR (
    NOT EXISTS (
      SELECT 1 FROM public.admin_access aa WHERE aa.user_id = auth.uid()
    )
    AND public.has_role(auth.uid(), 'admin'::public.app_role)
  )
);

CREATE POLICY activity_logs_scoped_insert
ON public.activity_logs
FOR INSERT
TO authenticated
WITH CHECK (
  actor_user_id = auth.uid()
  AND (
    public.is_super_admin(auth.uid())
    OR public.has_admin_permission('users', auth.uid())
    OR (
      NOT EXISTS (
        SELECT 1 FROM public.admin_access aa WHERE aa.user_id = auth.uid()
      )
      AND public.has_role(auth.uid(), 'admin'::public.app_role)
    )
  )
);

-- No UPDATE or DELETE policies are created: the browser can only append and read.
REVOKE ALL ON TABLE public.activity_logs FROM PUBLIC, anon;
REVOKE UPDATE, DELETE, TRUNCATE, REFERENCES, TRIGGER
  ON TABLE public.activity_logs FROM authenticated;
GRANT SELECT, INSERT ON TABLE public.activity_logs TO authenticated;
