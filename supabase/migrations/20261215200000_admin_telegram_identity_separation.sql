-- Separate Telegram Admin identity from employee/customer bot profiles.
-- The employee bot_users row remains intact; only the dedicated mapping grants central admin access.

CREATE TABLE IF NOT EXISTS public.admin_telegram_accounts (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  telegram_id bigint NOT NULL,
  username text,
  first_name text,
  last_name text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS admin_telegram_accounts_active_telegram_id_uidx
  ON public.admin_telegram_accounts (telegram_id)
  WHERE is_active = true;

CREATE TABLE IF NOT EXISTS public.admin_telegram_link_challenges (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '10 minutes'),
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS admin_telegram_link_challenges_user_active_idx
  ON public.admin_telegram_link_challenges (user_id, expires_at)
  WHERE consumed_at IS NULL;

ALTER TABLE public.admin_telegram_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_telegram_link_challenges ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.admin_telegram_accounts FROM PUBLIC, anon, authenticated;
REVOKE ALL ON TABLE public.admin_telegram_link_challenges FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.admin_telegram_accounts TO service_role;
GRANT ALL ON TABLE public.admin_telegram_link_challenges TO service_role;

CREATE OR REPLACE FUNCTION public.create_telegram_admin_link_challenge()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_token text;
BEGIN
  IF v_user_id IS NULL OR NOT public.is_super_admin(v_user_id) THEN
    RAISE EXCEPTION 'super_admin_required' USING ERRCODE = '42501';
  END IF;

  UPDATE public.admin_telegram_link_challenges
  SET consumed_at = now()
  WHERE user_id = v_user_id AND consumed_at IS NULL;

  v_token := substr(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 1, 56);

  INSERT INTO public.admin_telegram_link_challenges (token_hash, user_id, expires_at)
  VALUES (
    encode(sha256(convert_to(v_token, 'UTF8')), 'hex'),
    v_user_id,
    now() + interval '10 minutes'
  );

  RETURN v_token;
END;
$$;

CREATE OR REPLACE FUNCTION public.consume_telegram_admin_link_challenge(
  p_token text,
  p_telegram_id bigint,
  p_username text DEFAULT NULL,
  p_first_name text DEFAULT NULL,
  p_last_name text DEFAULT NULL
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid;
  v_linked_site_user_id uuid;
  v_existing_admin_user_id uuid;
  v_old_telegram_id bigint;
  v_detached_employee_profiles integer := 0;
  v_token_hash text;
BEGIN
  IF auth.role() <> 'service_role' THEN
    RAISE EXCEPTION 'service_role_required' USING ERRCODE = '42501';
  END IF;

  IF p_token IS NULL OR p_token !~ '^[0-9a-f]{56}$' OR p_telegram_id IS NULL OR p_telegram_id <= 0 THEN
    RETURN false;
  END IF;

  v_token_hash := encode(sha256(convert_to(p_token, 'UTF8')), 'hex');

  SELECT challenge.user_id
  INTO v_user_id
  FROM public.admin_telegram_link_challenges AS challenge
  WHERE challenge.token_hash = v_token_hash
    AND challenge.consumed_at IS NULL
    AND challenge.expires_at > now()
  FOR UPDATE;

  IF v_user_id IS NULL THEN
    RETURN false;
  END IF;

  IF NOT public.is_super_admin(v_user_id) THEN
    UPDATE public.admin_telegram_link_challenges
    SET consumed_at = now()
    WHERE token_hash = v_token_hash;
    RETURN false;
  END IF;

  SELECT bot_user.linked_auth_user_id
  INTO v_linked_site_user_id
  FROM public.bot_users AS bot_user
  WHERE bot_user.telegram_id = p_telegram_id
    AND bot_user.linked_auth_user_id IS NOT NULL
  LIMIT 1;

  IF v_linked_site_user_id IS NOT NULL AND v_linked_site_user_id <> v_user_id THEN
    RAISE EXCEPTION 'telegram_account_linked_to_other_site_user' USING ERRCODE = '23505';
  END IF;

  SELECT account.user_id
  INTO v_existing_admin_user_id
  FROM public.admin_telegram_accounts AS account
  WHERE account.telegram_id = p_telegram_id
    AND account.is_active = true
  FOR UPDATE;

  IF v_existing_admin_user_id IS NOT NULL AND v_existing_admin_user_id <> v_user_id THEN
    RAISE EXCEPTION 'telegram_account_already_linked' USING ERRCODE = '23505';
  END IF;

  SELECT account.telegram_id
  INTO v_old_telegram_id
  FROM public.admin_telegram_accounts AS account
  WHERE account.user_id = v_user_id
  FOR UPDATE;

  INSERT INTO public.admin_telegram_accounts (
    user_id, telegram_id, username, first_name, last_name, is_active, updated_at
  )
  VALUES (
    v_user_id,
    p_telegram_id,
    NULLIF(left(coalesce(p_username, ''), 32), ''),
    NULLIF(left(coalesce(p_first_name, ''), 256), ''),
    NULLIF(left(coalesce(p_last_name, ''), 256), ''),
    true,
    now()
  )
  ON CONFLICT (user_id) DO UPDATE SET
    telegram_id = EXCLUDED.telegram_id,
    username = EXCLUDED.username,
    first_name = EXCLUDED.first_name,
    last_name = EXCLUDED.last_name,
    is_active = true,
    updated_at = now();

  -- Detach the employee profile from the Super Admin website identity only
  -- after the new admin Telegram identity is successfully linked. Preserve the
  -- employee row, Telegram ID, role, assignments, orders, wallet, and history.
  UPDATE public.bot_users
  SET linked_auth_user_id = NULL, updated_at = now()
  WHERE linked_auth_user_id = v_user_id
    AND user_type = 'employee'
    AND telegram_id IS NOT NULL;
  GET DIAGNOSTICS v_detached_employee_profiles = ROW_COUNT;

  UPDATE public.admin_telegram_link_challenges
  SET consumed_at = now()
  WHERE token_hash = v_token_hash;

  INSERT INTO public.admin_audit_log (
    actor_user_id, target_user_id, action, old_data, new_data
  )
  VALUES (
    v_user_id,
    v_user_id,
    'telegram_admin_account_linked',
    jsonb_build_object(
      'telegram_id', v_old_telegram_id,
      'detached_employee_profiles', v_detached_employee_profiles
    ),
    jsonb_build_object('telegram_id', p_telegram_id)
  );

  RETURN true;
EXCEPTION
  WHEN unique_violation THEN
    RAISE EXCEPTION 'telegram_account_already_linked' USING ERRCODE = '23505';
END;
$$;

CREATE OR REPLACE FUNCTION public.disconnect_telegram_admin_account()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_old_telegram_id bigint;
BEGIN
  IF v_user_id IS NULL OR NOT public.is_super_admin(v_user_id) THEN
    RAISE EXCEPTION 'super_admin_required' USING ERRCODE = '42501';
  END IF;

  SELECT account.telegram_id
  INTO v_old_telegram_id
  FROM public.admin_telegram_accounts AS account
  WHERE account.user_id = v_user_id AND account.is_active = true
  FOR UPDATE;

  IF v_old_telegram_id IS NULL THEN
    RETURN false;
  END IF;

  UPDATE public.admin_telegram_accounts
  SET is_active = false, updated_at = now()
  WHERE user_id = v_user_id AND is_active = true;

  UPDATE public.admin_telegram_link_challenges
  SET consumed_at = now()
  WHERE user_id = v_user_id AND consumed_at IS NULL;

  INSERT INTO public.admin_audit_log (
    actor_user_id, target_user_id, action, old_data, new_data
  )
  VALUES (
    v_user_id,
    v_user_id,
    'telegram_admin_account_unlinked',
    jsonb_build_object('telegram_id', v_old_telegram_id),
    jsonb_build_object('is_active', false)
  );

  RETURN true;
END;
$$;

REVOKE ALL ON FUNCTION public.create_telegram_admin_link_challenge() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.consume_telegram_admin_link_challenge(text, bigint, text, text, text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.disconnect_telegram_admin_account() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_telegram_admin_link_challenge() TO authenticated;
GRANT EXECUTE ON FUNCTION public.consume_telegram_admin_link_challenge(text, bigint, text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.disconnect_telegram_admin_account() TO authenticated;
