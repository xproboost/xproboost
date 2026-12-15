-- Admin Telegram identities must be separate from employee bot profiles.
BEGIN;
SELECT plan(17);

DO $$
DECLARE
  v_owner uuid := '62500000-0000-4000-8000-000000000001';
  v_limited uuid := '62500000-0000-4000-8000-000000000002';
  v_other_owner uuid := '62500000-0000-4000-8000-000000000003';
BEGIN
  INSERT INTO auth.users (
    id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) VALUES
    (v_owner, 'authenticated', 'authenticated', 'admin-tg-owner@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_limited, 'authenticated', 'authenticated', 'admin-tg-limited@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_other_owner, 'authenticated', 'authenticated', 'admin-tg-owner-2@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

  INSERT INTO public.admin_access(user_id, access_level, permissions, is_active)
  VALUES
    (v_owner, 'super_admin', '{}'::jsonb, true),
    (v_limited, 'limited_admin', '{"dashboard":true}'::jsonb, true),
    (v_other_owner, 'super_admin', '{}'::jsonb, true)
  ON CONFLICT (user_id) DO UPDATE SET access_level = EXCLUDED.access_level, permissions = EXCLUDED.permissions, is_active = true;

  DELETE FROM public.user_roles WHERE user_id IN (v_owner, v_limited, v_other_owner);
  INSERT INTO public.bot_users (telegram_id, user_type, linked_auth_user_id, first_name)
  VALUES (625000001, 'employee', v_owner, 'Existing Employee Profile')
  ON CONFLICT (telegram_id) DO UPDATE SET user_type = 'employee', linked_auth_user_id = EXCLUDED.linked_auth_user_id, first_name = EXCLUDED.first_name;
END;
$$;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '62500000-0000-4000-8000-000000000001', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
DO $$
DECLARE v_token text;
BEGIN
  v_token := public.create_telegram_admin_link_challenge();
  PERFORM set_config('test.admin_telegram_token', v_token, true);
END;
$$;

SELECT ok(current_setting('test.admin_telegram_token', true) ~ '^[0-9a-f]{56}$', 'Super Admin receives a one-time 56-character challenge');
SELECT ok(
  NOT has_table_privilege('authenticated', 'public.admin_telegram_accounts', 'SELECT'),
  'Authenticated clients cannot read the private admin Telegram mapping table'
);
SELECT ok(
  NOT has_table_privilege('authenticated', 'public.admin_telegram_link_challenges', 'SELECT'),
  'Authenticated clients cannot read private admin link challenges'
);

RESET ROLE;
SET LOCAL ROLE service_role;
SELECT set_config('request.jwt.claim.role', 'service_role', true);
SELECT is(
  (SELECT count(*)::integer FROM public.admin_telegram_link_challenges
   WHERE token_hash = encode(sha256(convert_to(current_setting('test.admin_telegram_token', true), 'UTF8')), 'hex')),
  1,
  'Only the token hash is stored'
);
SELECT is(
  public.consume_telegram_admin_link_challenge(current_setting('test.admin_telegram_token', true), 625000002, 'xproadmin', 'Admin', 'Account'),
  true,
  'Telegram bot can consume a valid Super Admin link challenge'
);
SELECT is(
  (SELECT telegram_id FROM public.admin_telegram_accounts WHERE user_id = '62500000-0000-4000-8000-000000000001' AND is_active),
  625000002::bigint,
  'New admin Telegram ID is stored in the separate mapping'
);
SELECT is(
  public.consume_telegram_admin_link_challenge(current_setting('test.admin_telegram_token', true), 625000002, 'xproadmin', 'Admin', 'Account'),
  false,
  'A consumed admin Telegram challenge cannot be reused'
);
SELECT is(
  (SELECT user_type FROM public.bot_users WHERE telegram_id = 625000001),
  'employee',
  'Existing employee bot profile keeps its original user type'
);
SELECT is(
  (SELECT linked_auth_user_id FROM public.bot_users WHERE telegram_id = 625000001),
  NULL::uuid,
  'Existing employee profile is detached from the Super Admin website account after successful admin link'
);
SELECT is(
  (SELECT count(*)::integer FROM public.admin_telegram_accounts WHERE telegram_id = 625000001 AND is_active),
  0,
  'Employee Telegram ID does not become an admin Telegram identity automatically'
);

-- A second Super Admin cannot claim an already active Telegram identity.
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '62500000-0000-4000-8000-000000000003', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
DO $$
DECLARE v_token text;
BEGIN
  v_token := public.create_telegram_admin_link_challenge();
  PERFORM set_config('test.admin_telegram_token_2', v_token, true);
END;
$$;
RESET ROLE;
SET LOCAL ROLE service_role;
SELECT set_config('request.jwt.claim.role', 'service_role', true);
SELECT throws_ok(
  format(
    'SELECT public.consume_telegram_admin_link_challenge(%L, 625000002, %L, %L, %L)',
    current_setting('test.admin_telegram_token_2', true),
    'otheradmin',
    'Other',
    'Admin'
  ),
  '23505',
  'telegram_account_already_linked',
  'A Telegram identity cannot be actively linked to two Super Admin accounts'
);

-- Limited Admin cannot create an admin Telegram challenge.
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '62500000-0000-4000-8000-000000000002', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
SELECT throws_ok(
  'SELECT public.create_telegram_admin_link_challenge()',
  '42501',
  'super_admin_required',
  'Only Super Admin can create an admin Telegram link'
);

-- Disconnect deactivates only the admin mapping and preserves employee history.
SELECT set_config('request.jwt.claim.sub', '62500000-0000-4000-8000-000000000001', true);
SELECT is(public.disconnect_telegram_admin_account(), true, 'Super Admin can disconnect the admin Telegram mapping');
RESET ROLE;
SET LOCAL ROLE service_role;
SELECT set_config('request.jwt.claim.role', 'service_role', true);
SELECT is(
  (SELECT is_active FROM public.admin_telegram_accounts WHERE user_id = '62500000-0000-4000-8000-000000000001'),
  false,
  'Disconnect deactivates the admin mapping without deleting it'
);
SELECT is(
  (SELECT telegram_id FROM public.bot_users WHERE telegram_id = 625000001),
  625000001::bigint,
  'Disconnect leaves the employee Telegram ID and profile untouched'
);

-- The same Telegram account can be linked again after a deliberate disconnect.
RESET ROLE;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '62500000-0000-4000-8000-000000000001', true);
DO $$
DECLARE v_token text;
BEGIN
  v_token := public.create_telegram_admin_link_challenge();
  PERFORM set_config('test.admin_telegram_token_3', v_token, true);
END;
$$;
RESET ROLE;
SET LOCAL ROLE service_role;
SELECT set_config('request.jwt.claim.role', 'service_role', true);
SELECT is(
  public.consume_telegram_admin_link_challenge(current_setting('test.admin_telegram_token_3', true), 625000002, 'xproadmin', 'Admin', 'Account'),
  true,
  'The same Telegram identity can be linked again after disconnect'
);
SELECT is(
  (SELECT is_active FROM public.admin_telegram_accounts WHERE user_id = '62500000-0000-4000-8000-000000000001'),
  true,
  'Re-linking reactivates the dedicated admin mapping'
);

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
