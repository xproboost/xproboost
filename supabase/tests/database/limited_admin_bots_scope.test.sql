-- Limited Admin bot-management scope can only be delegated by Super Admin.
-- Disposable local Supabase database only.
BEGIN;
SELECT plan(6);

DO $$
DECLARE
  v_owner uuid := '62300000-0000-4000-8000-000000000001';
  v_target uuid := '62300000-0000-4000-8000-000000000002';
  v_non_admin uuid := '62300000-0000-4000-8000-000000000003';
BEGIN
  INSERT INTO auth.users (
    id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) VALUES
    (v_owner, 'authenticated', 'authenticated', 'bots-owner@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_target, 'authenticated', 'authenticated', 'bots-limited@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_non_admin, 'authenticated', 'authenticated', 'bots-user@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

  INSERT INTO public.admin_access(user_id, access_level, permissions, is_active)
  VALUES (v_owner, 'super_admin', '{}'::jsonb, true);
END;
$$;

SELECT ok(
  has_function_privilege('authenticated', 'public.grant_limited_admin(text,jsonb)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.grant_limited_admin(text,jsonb)', 'EXECUTE'),
  'limited-admin grant RPC is executable by authenticated users only'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '62300000-0000-4000-8000-000000000001', true);

SELECT lives_ok(
  $$SELECT public.grant_limited_admin('bots-limited@example.invalid', '{"bots":true}'::jsonb)$$,
  'Super Admin can delegate the bots scope'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM public.admin_access
    WHERE user_id = '62300000-0000-4000-8000-000000000002'
      AND access_level = 'limited_admin'
      AND is_active
      AND permissions = '{"bots":true}'::jsonb
  ),
  'delegated bots scope is stored explicitly and no other scope is added'
);

SELECT set_config('request.jwt.claim.sub', '62300000-0000-4000-8000-000000000002', true);
SELECT ok(
  public.has_admin_permission('bots'),
  'the delegated Limited Admin receives the bots backend scope'
);

SELECT set_config('request.jwt.claim.sub', '62300000-0000-4000-8000-000000000001', true);
SELECT throws_ok(
  $$SELECT public.grant_limited_admin('bots-limited@example.invalid', '{"arbitrary_code":true}'::jsonb)$$,
  '22023',
  'unsupported_admin_permission',
  'unknown permission keys remain rejected'
);

SELECT set_config('request.jwt.claim.sub', '62300000-0000-4000-8000-000000000003', true);
SELECT throws_ok(
  $$SELECT public.grant_limited_admin('bots-limited@example.invalid', '{"bots":true}'::jsonb)$$,
  '42501',
  'super_admin_required',
  'ordinary users cannot delegate bot-management access'
);

RESET ROLE;
ROLLBACK;
