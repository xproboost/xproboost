-- Secure Super Admin grant by Telegram ID.
-- Runs only against the disposable local Supabase database.
BEGIN;
SELECT plan(7);

DO $$
DECLARE
  v_super_admin uuid := '62000000-0000-4000-8000-000000000001';
  v_target uuid := '62000000-0000-4000-8000-000000000002';
  v_non_admin uuid := '62000000-0000-4000-8000-000000000003';
  v_blocked uuid := '62000000-0000-4000-8000-000000000004';
  v_unlinked uuid := '62000000-0000-4000-8000-000000000005';
BEGIN
  INSERT INTO auth.users (
    id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) VALUES
    (v_super_admin, 'authenticated', 'authenticated', 'telegram-super@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_target, 'authenticated', 'authenticated', 'telegram-target@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_non_admin, 'authenticated', 'authenticated', 'telegram-non-admin@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_blocked, 'authenticated', 'authenticated', 'telegram-blocked@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_unlinked, 'authenticated', 'authenticated', 'telegram-unlinked@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

  INSERT INTO public.admin_access (user_id, access_level, permissions, is_active)
  VALUES (v_super_admin, 'super_admin', '{}'::jsonb, true);

  INSERT INTO public.bot_users (id, telegram_id, username, first_name, user_type, linked_auth_user_id, is_blocked)
  VALUES
    ('62100000-0000-4000-8000-000000000001', 962000001, 'linked_target', 'Linked Target', 'client', v_target, false),
    ('62100000-0000-4000-8000-000000000002', 962000002, 'blocked_target', 'Blocked Target', 'client', v_blocked, true),
    ('62100000-0000-4000-8000-000000000003', 962000003, 'unlinked_target', 'Unlinked Target', 'client', null, false),
    ('62100000-0000-4000-8000-000000000004', 962000004, 'other_linked', 'Other Linked', 'client', v_non_admin, false);
END;
$$;

SELECT ok(
  to_regprocedure('public.grant_limited_admin_by_telegram_id(bigint,jsonb)') IS NOT NULL,
  'Telegram ID limited-admin grant RPC exists'
);

SELECT ok(
  coalesce(has_function_privilege('authenticated', to_regprocedure('public.grant_limited_admin_by_telegram_id(bigint,jsonb)'), 'EXECUTE'), false)
  AND NOT coalesce(has_function_privilege('anon', to_regprocedure('public.grant_limited_admin_by_telegram_id(bigint,jsonb)'), 'EXECUTE'), false),
  'Telegram ID grant RPC is available only to authenticated callers'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '62000000-0000-4000-8000-000000000001', true);

SELECT lives_ok(
  $$SELECT public.grant_limited_admin_by_telegram_id(962000001, '{"orders":true,"users":true}'::jsonb)$$,
  'Super Admin can grant a linked Telegram account limited permissions'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.admin_access
    WHERE user_id = '62000000-0000-4000-8000-000000000002'
      AND access_level = 'limited_admin'
      AND permissions = '{"orders":true,"users":true}'::jsonb
      AND is_active
  ),
  'Telegram ID grant resolves the linked website identity and stores only selected permissions'
);

SELECT set_config('request.jwt.claim.sub', '62000000-0000-4000-8000-000000000003', true);
SELECT throws_ok(
  $$SELECT public.grant_limited_admin_by_telegram_id(962000004, '{"orders":true}'::jsonb)$$,
  '42501',
  'super_admin_required',
  'non-admin cannot grant limited-admin access'
);

SELECT set_config('request.jwt.claim.sub', '62000000-0000-4000-8000-000000000001', true);
SELECT throws_ok(
  $$SELECT public.grant_limited_admin_by_telegram_id(962000003, '{"orders":true}'::jsonb)$$,
  'P0002',
  'telegram_account_not_linked',
  'unlinked Telegram identity is rejected without creating an admin'
);

SELECT throws_ok(
  $$SELECT public.grant_limited_admin_by_telegram_id(962000002, '{"orders":true}'::jsonb)$$,
  'P0002',
  'telegram_account_not_linked',
  'blocked Telegram identity is rejected without disclosing account details'
);

RESET ROLE;
ROLLBACK;
