-- Scoped, actor-bound, append-only activity log security regression tests.
-- Run only against the disposable local Supabase database.
BEGIN;
SELECT plan(15);

DO $$
DECLARE
  v_users_admin uuid := '63000000-0000-4000-8000-000000000001';
  v_analytics_admin uuid := '63000000-0000-4000-8000-000000000002';
  v_ordinary_user uuid := '63000000-0000-4000-8000-000000000003';
  v_legacy_admin uuid := '63000000-0000-4000-8000-000000000004';
BEGIN
  INSERT INTO auth.users (
    id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) VALUES
    (v_users_admin, 'authenticated', 'authenticated', 'activity-users@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_analytics_admin, 'authenticated', 'authenticated', 'activity-analytics@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_ordinary_user, 'authenticated', 'authenticated', 'activity-user@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_legacy_admin, 'authenticated', 'authenticated', 'activity-legacy@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

  INSERT INTO public.admin_access (user_id, access_level, permissions, is_active)
  VALUES
    (v_users_admin, 'limited_admin', '{"users":true}'::jsonb, true),
    (v_analytics_admin, 'limited_admin', '{"analytics":true}'::jsonb, true);

  INSERT INTO public.user_roles (user_id, role)
  VALUES (v_legacy_admin, 'admin'::public.app_role)
  ON CONFLICT (user_id, role) DO NOTHING;
END;
$$;

SELECT ok(
  EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'activity_logs'
      AND column_name = 'actor_user_id' AND data_type = 'uuid'
  ),
  'activity_logs stores a UUID actor identity'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'activity_logs'
      AND policyname = 'Admins can manage activity_logs'
  ),
  'legacy broad ALL policy is removed'
);

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'activity_logs'
      AND cmd IN ('UPDATE', 'DELETE', 'ALL')
  ),
  'no update or delete policy exists'
);

SELECT ok(
  NOT has_table_privilege('anon', 'public.activity_logs', 'SELECT')
  AND NOT has_table_privilege('anon', 'public.activity_logs', 'INSERT'),
  'anonymous role has no activity log table privileges'
);

SELECT ok(
  NOT has_table_privilege('authenticated', 'public.activity_logs', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'public.activity_logs', 'DELETE'),
  'authenticated role has no update or delete table privileges'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '63000000-0000-4000-8000-000000000001', true);
SELECT set_config('request.jwt.claims', '{"sub":"63000000-0000-4000-8000-000000000001","role":"authenticated","email":"activity-users@example.invalid"}', true);

SELECT lives_ok(
  $$INSERT INTO public.activity_logs (
    id, action_type, target_user_id, performed_by, details, actor_user_id
  ) VALUES (
    '63100000-0000-4000-8000-000000000001',
    'user_blocked',
    'target-1',
    'forged actor label',
    'test record',
    '63000000-0000-4000-8000-000000000003'
  )$$,
  'users-scoped admin can append an activity log'
);

SELECT is(
  (SELECT actor_user_id FROM public.activity_logs WHERE id = '63100000-0000-4000-8000-000000000001'),
  '63000000-0000-4000-8000-000000000001'::uuid,
  'insert trigger binds actor identity to the authenticated user'
);

SELECT is(
  (SELECT performed_by FROM public.activity_logs WHERE id = '63100000-0000-4000-8000-000000000001'),
  'activity-users@example.invalid',
  'insert trigger replaces the caller-supplied actor label with the authenticated email'
);

SELECT is(
  (SELECT count(*)::integer FROM public.activity_logs WHERE id = '63100000-0000-4000-8000-000000000001'),
  1,
  'users-scoped admin can read activity logs'
);

SELECT throws_ok(
  $$UPDATE public.activity_logs SET details = 'tampered'
    WHERE id = '63100000-0000-4000-8000-000000000001'$$,
  '42501',
  'permission denied for table activity_logs',
  'users-scoped admin cannot update an existing log'
);

SELECT throws_ok(
  $$DELETE FROM public.activity_logs
    WHERE id = '63100000-0000-4000-8000-000000000001'$$,
  '42501',
  'permission denied for table activity_logs',
  'users-scoped admin cannot delete an existing log'
);
SELECT set_config('request.jwt.claim.sub', '63000000-0000-4000-8000-000000000002', true);
SELECT set_config('request.jwt.claims', '{"sub":"63000000-0000-4000-8000-000000000002","role":"authenticated","email":"activity-analytics@example.invalid"}', true);

SELECT is(
  (SELECT count(*)::integer FROM public.activity_logs),
  0,
  'analytics-only admin cannot read user activity logs'
);

SELECT throws_ok(
  $$INSERT INTO public.activity_logs (action_type, target_user_id, performed_by)
    VALUES ('user_blocked', 'target-2', 'analytics admin')$$,
  '42501',
  'new row violates row-level security policy for table "activity_logs"',
  'analytics-only admin cannot append user activity logs'
);

SELECT set_config('request.jwt.claim.sub', '63000000-0000-4000-8000-000000000003', true);
SELECT set_config('request.jwt.claims', '{"sub":"63000000-0000-4000-8000-000000000003","role":"authenticated","email":"activity-user@example.invalid"}', true);

SELECT throws_ok(
  $$INSERT INTO public.activity_logs (action_type, target_user_id, performed_by)
    VALUES ('user_blocked', 'target-3', 'ordinary user')$$,
  '42501',
  'new row violates row-level security policy for table "activity_logs"',
  'ordinary authenticated user cannot append activity logs'
);

SELECT set_config('request.jwt.claim.sub', '63000000-0000-4000-8000-000000000004', true);
SELECT set_config('request.jwt.claims', '{"sub":"63000000-0000-4000-8000-000000000004","role":"authenticated","email":"activity-legacy@example.invalid"}', true);

SELECT lives_ok(
  $$INSERT INTO public.activity_logs (action_type, target_user_id, performed_by)
    VALUES ('user_blocked', 'target-4', 'legacy admin')$$,
  'legacy admin fallback remains available when no central admin record exists'
);

RESET ROLE;
ROLLBACK;
