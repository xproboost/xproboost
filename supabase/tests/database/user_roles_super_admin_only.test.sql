-- Role assignment is Super Admin-only, even for a Limited Admin carrying a legacy admin role.
-- Run only on a disposable local Supabase database.
BEGIN;
SELECT plan(9);

DO $$
DECLARE
  v_owner uuid := '62400000-0000-4000-8000-000000000001';
  v_limited uuid := '62400000-0000-4000-8000-000000000002';
  v_client uuid := '62400000-0000-4000-8000-000000000003';
  v_new_user uuid := '62400000-0000-4000-8000-000000000004';
BEGIN
  INSERT INTO auth.users (
    id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) VALUES
    (v_owner, 'authenticated', 'authenticated', 'role-owner@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_limited, 'authenticated', 'authenticated', 'role-limited@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_client, 'authenticated', 'authenticated', 'role-client@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_new_user, 'authenticated', 'authenticated', 'role-new@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

  INSERT INTO public.admin_access(user_id, access_level, permissions, is_active)
  VALUES
    (v_owner, 'super_admin', '{}'::jsonb, true),
    (v_limited, 'limited_admin', '{"dashboard":true}'::jsonb, true);

  -- Auth triggers create default client-role rows. Remove those fixture defaults
  -- so this test controls the exact role set and can model a legacy admin role.
  DELETE FROM public.user_roles
  WHERE user_id IN (v_owner, v_limited, v_client, v_new_user);

  -- Deliberately give the Limited Admin a legacy admin role to prove that
  -- the old has_role('admin') policy cannot be used to elevate other users.
  INSERT INTO public.user_roles(id, user_id, role)
  VALUES
    ('62410000-0000-4000-8000-000000000001', v_owner, 'admin'),
    ('62410000-0000-4000-8000-000000000002', v_limited, 'admin'),
    ('62410000-0000-4000-8000-000000000003', v_client, 'client');
END;
$$;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '62400000-0000-4000-8000-000000000002', true);

SELECT ok(public.has_admin_permission('dashboard'), 'Limited Admin retains only the granted dashboard scope');
SELECT is((SELECT count(*)::integer FROM public.user_roles), 1, 'Limited Admin can read only their own role row');
SELECT lives_ok(
  $q$UPDATE public.user_roles SET role = 'admin'
    WHERE user_id = '62400000-0000-4000-8000-000000000003'$q$,
  'Limited Admin update attempt is rejected by RLS without exposing another row'
);
SELECT throws_ok(
  $q$INSERT INTO public.user_roles(id, user_id, role)
    VALUES ('62410000-0000-4000-8000-000000000004', '62400000-0000-4000-8000-000000000004', 'admin')$q$,
  '42501',
  NULL,
  'Limited Admin cannot insert an admin role'
);
SELECT lives_ok(
  $q$DELETE FROM public.user_roles WHERE user_id = '62400000-0000-4000-8000-000000000003'$q$,
  'Limited Admin delete attempt is rejected by RLS without exposing another row'
);

SELECT set_config('request.jwt.claim.sub', '62400000-0000-4000-8000-000000000001', true);
SELECT is((SELECT count(*)::integer FROM public.user_roles), 3, 'Super Admin can inspect all user roles');
SELECT is(
  (SELECT role::text FROM public.user_roles WHERE user_id = '62400000-0000-4000-8000-000000000003'),
  'client',
  'Limited Admin update and delete attempts did not alter the target role'
);
SELECT lives_ok(
  $q$UPDATE public.user_roles SET role = 'booster'
    WHERE user_id = '62400000-0000-4000-8000-000000000003'$q$,
  'Super Admin can update a user role'
);
SELECT lives_ok(
  $q$INSERT INTO public.user_roles(id, user_id, role)
    VALUES ('62410000-0000-4000-8000-000000000004', '62400000-0000-4000-8000-000000000004', 'seller')$q$,
  'Super Admin can assign a non-admin application role'
);

RESET ROLE;
ROLLBACK;
