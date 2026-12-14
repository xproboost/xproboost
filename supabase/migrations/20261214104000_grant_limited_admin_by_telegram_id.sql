-- Grant limited-admin access through a Telegram ID only when that Telegram account
-- is already securely linked to an authenticated website account.
CREATE OR REPLACE FUNCTION public.grant_limited_admin_by_telegram_id(
  p_telegram_id bigint,
  p_permissions jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := auth.uid();
  v_target_user_id uuid;
  v_email text;
BEGIN
  IF v_actor IS NULL OR NOT public.is_super_admin(v_actor) THEN
    RAISE EXCEPTION 'super_admin_required' USING ERRCODE = '42501';
  END IF;

  IF p_telegram_id IS NULL OR p_telegram_id <= 0 THEN
    RAISE EXCEPTION 'invalid_telegram_id' USING ERRCODE = '22023';
  END IF;

  SELECT bu.linked_auth_user_id
  INTO v_target_user_id
  FROM public.bot_users bu
  WHERE bu.telegram_id = p_telegram_id
    AND bu.is_blocked = false;

  IF v_target_user_id IS NULL THEN
    RAISE EXCEPTION 'telegram_account_not_linked' USING ERRCODE = 'P0002';
  END IF;

  SELECT u.email::text
  INTO v_email
  FROM auth.users u
  WHERE u.id = v_target_user_id;

  IF v_email IS NULL THEN
    RAISE EXCEPTION 'telegram_account_not_linked' USING ERRCODE = 'P0002';
  END IF;

  -- Reuse the canonical grant path so permission validation, self-grant
  -- protection, Super Admin protection, and audit-trigger behavior stay identical.
  RETURN public.grant_limited_admin(v_email, p_permissions);
END;
$$;

REVOKE ALL ON FUNCTION public.grant_limited_admin_by_telegram_id(bigint, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.grant_limited_admin_by_telegram_id(bigint, jsonb) TO authenticated;
