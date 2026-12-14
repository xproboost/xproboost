-- Allow Super Admin to delegate the existing bot-management scope to a Limited Admin.
-- This does not grant the scope to any account by default.
CREATE OR REPLACE FUNCTION public.grant_limited_admin(p_email text, p_permissions jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_target uuid;
  v_key text;
  v_allowed constant text[] := ARRAY[
    'dashboard','orders','users','support','broadcast',
    'analytics','withdrawals','catalog','bots'
  ];
BEGIN
  IF v_actor IS NULL OR NOT public.is_super_admin(v_actor) THEN
    RAISE EXCEPTION 'super_admin_required' USING ERRCODE = '42501';
  END IF;

  IF p_email IS NULL OR length(trim(p_email)) < 5 OR length(trim(p_email)) > 254
     OR position('@' IN p_email) < 2 THEN
    RAISE EXCEPTION 'invalid_admin_email' USING ERRCODE = '22023';
  END IF;

  IF p_permissions IS NULL OR jsonb_typeof(p_permissions) <> 'object' THEN
    RAISE EXCEPTION 'invalid_permissions_object' USING ERRCODE = '22023';
  END IF;

  FOR v_key IN SELECT jsonb_object_keys(p_permissions) LOOP
    IF NOT (v_key = ANY(v_allowed)) OR jsonb_typeof(p_permissions -> v_key) <> 'boolean' THEN
      RAISE EXCEPTION 'unsupported_admin_permission' USING ERRCODE = '22023';
    END IF;
  END LOOP;

  IF NOT EXISTS (
    SELECT 1 FROM jsonb_each(p_permissions) e WHERE e.value = 'true'::jsonb
  ) THEN
    RAISE EXCEPTION 'at_least_one_permission_required' USING ERRCODE = '22023';
  END IF;

  SELECT id INTO v_target
  FROM auth.users
  WHERE lower(email) = lower(trim(p_email))
  LIMIT 1;

  IF v_target IS NULL THEN
    RAISE EXCEPTION 'auth_user_not_found' USING ERRCODE = 'P0002';
  END IF;

  IF v_target = v_actor THEN
    RAISE EXCEPTION 'cannot_convert_owner_to_limited_admin' USING ERRCODE = '42501';
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.admin_access
    WHERE user_id = v_target AND access_level = 'super_admin'
  ) THEN
    RAISE EXCEPTION 'super_admin_cannot_be_downgraded_here' USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.admin_access(user_id, access_level, permissions, is_active, granted_by)
  VALUES (v_target, 'limited_admin', p_permissions, true, v_actor)
  ON CONFLICT (user_id) DO UPDATE
  SET access_level = 'limited_admin',
      permissions = EXCLUDED.permissions,
      is_active = true,
      granted_by = v_actor,
      updated_at = now();

  RETURN v_target;
END;
$$;

REVOKE ALL ON FUNCTION public.grant_limited_admin(text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.grant_limited_admin(text, jsonb) TO authenticated, service_role;
