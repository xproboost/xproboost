-- Shared bot UI configuration access and the dedicated Limited Admin scope.
BEGIN;
SELECT plan(8);

DO $$
BEGIN
  INSERT INTO auth.users (
    id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) VALUES
    ('62800000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'bot-owner@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    ('62800000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'bot-limited@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    ('62800000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'bot-outsider@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());
  INSERT INTO public.admin_access(user_id, access_level, permissions, is_active)
  VALUES ('62800000-0000-4000-8000-000000000001', 'super_admin', '{}'::jsonb, true);
END;
$$;

SELECT ok(to_regclass('public.bot_ui_configurations') IS NOT NULL, 'shared bot configuration table exists');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE oid = 'public.bot_ui_configurations'::regclass), 'row-level security is enabled');
SELECT ok(
  NOT has_table_privilege('anon', 'public.bot_ui_configurations', 'SELECT')
  AND NOT has_table_privilege('anon', 'public.bot_ui_configurations', 'INSERT'),
  'anonymous users cannot read or write bot configuration'
);
SELECT is((SELECT count(*)::integer FROM public.bot_ui_configurations), 2, 'one configuration row is seeded for each platform');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '62800000-0000-4000-8000-000000000001', true);
SELECT lives_ok(
  $$SELECT public.grant_limited_admin('bot-limited@example.invalid', '{"bots":true}'::jsonb)$$,
  'Super Admin can grant the dedicated bots scope'
);
SELECT ok(
  public.has_admin_permission('bots', '62800000-0000-4000-8000-000000000002'::uuid),
  'the limited administrator receives the bots permission'
);

SELECT set_config('request.jwt.claim.sub', '62800000-0000-4000-8000-000000000002', true);
SELECT is((SELECT count(*)::integer FROM public.bot_ui_configurations), 2, 'limited admin with bots scope can read both platform configs');

SELECT set_config('request.jwt.claim.sub', '62800000-0000-4000-8000-000000000003', true);
SELECT is((SELECT count(*)::integer FROM public.bot_ui_configurations), 0, 'ordinary authenticated user cannot read bot configs');

RESET ROLE;
ROLLBACK;
