-- Security fix: new accounts must never receive administrator privileges by default.
-- The original role migration assigned 'admin' to every new signup and backfilled
-- every existing profile as admin. This migration fixes future signups only;
-- existing grants are intentionally preserved for a separate owner-reviewed audit.

DO $role_migration$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'profiles'
      AND column_name = 'role'
  ) THEN
    ALTER TABLE public.profiles ALTER COLUMN role SET DEFAULT 'client';
  END IF;
END;
$role_migration$;

CREATE OR REPLACE FUNCTION public.handle_new_user_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'client'::public.app_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.handle_new_user_role() IS
  'Assigns the least-privileged client role to new accounts. Administrative and staff roles must be granted explicitly by an authorized administrator.';
