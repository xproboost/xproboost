-- Xpro BOOST role-application approval and evidence security regression tests.
-- Runs only in the isolated local Supabase database via `supabase test db`.
-- The transaction is rolled back; deterministic fixtures cannot touch production.
BEGIN;

SELECT plan(22);

DO $$
BEGIN
  INSERT INTO auth.users (
    id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) VALUES
    ('31000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated',
     'role-applicant-a@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    ('31000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated',
     'role-applicant-b@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    ('31000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated',
     'role-app-admin@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

  INSERT INTO public.user_roles (user_id, role)
  VALUES ('31000000-0000-4000-8000-000000000003', 'admin'::public.app_role)
  ON CONFLICT (user_id, role) DO NOTHING;
END;
$$;

SELECT ok(
  to_regclass('public.role_applications') IS NOT NULL,
  'role_applications table exists'
);
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.role_applications'::regclass),
  'role_applications has RLS enabled'
);
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.role_application_evidence'::regclass),
  'role_application_evidence has RLS enabled'
);
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.role_application_games'::regclass),
  'role_application_games has RLS enabled'
);
SELECT ok(
  EXISTS (
    SELECT 1 FROM storage.buckets
    WHERE id = 'role-application-evidence' AND public = false
  ),
  'application evidence bucket is private'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '31000000-0000-4000-8000-000000000001', true);

SELECT lives_ok(
  $$
    INSERT INTO public.role_applications (
      id, user_id, requested_role, skill_level, experience_summary
    ) VALUES (
      '41000000-0000-4000-8000-000000000001',
      '31000000-0000-4000-8000-000000000001',
      'booster', 'intermediate',
      'I have relevant experience and can provide verified game account evidence.'
    )
  $$,
  'applicant can submit their own pending booster application'
);

SELECT is(
  (SELECT count(*)::integer FROM public.role_applications
   WHERE id = '41000000-0000-4000-8000-000000000001'),
  1,
  'applicant can read their own application'
);

SELECT set_config('request.jwt.claim.sub', '31000000-0000-4000-8000-000000000002', true);

SELECT is(
  (SELECT count(*)::integer FROM public.role_applications
   WHERE id = '41000000-0000-4000-8000-000000000001'),
  0,
  'another applicant cannot read the first applicant application'
);

SELECT throws_ok(
  $$
    INSERT INTO public.role_application_evidence (
      application_id, user_id, object_path, file_name, content_type, file_size_bytes
    ) VALUES (
      '41000000-0000-4000-8000-000000000001',
      '31000000-0000-4000-8000-000000000001',
      '31000000-0000-4000-8000-000000000001/41000000-0000-4000-8000-000000000001/forged.jpg',
      'forged.jpg', 'image/jpeg', 1000
    )
  $$,
  'P0001',
  NULL,
  'another applicant cannot attach evidence to someone else application'
);

SELECT set_config('request.jwt.claim.sub', '31000000-0000-4000-8000-000000000001', true);

SELECT throws_ok(
  $$
    UPDATE public.role_applications
    SET status = 'approved',
        reviewed_by = '31000000-0000-4000-8000-000000000003',
        reviewed_at = now()
    WHERE id = '41000000-0000-4000-8000-000000000001'
  $$,
  'P0001',
  NULL,
  'applicant cannot approve their own application'
);

SELECT throws_ok(
  $$
    UPDATE public.role_applications
    SET requested_role = 'employee'
    WHERE id = '41000000-0000-4000-8000-000000000001'
  $$,
  'P0001',
  NULL,
  'applicant cannot change the requested role after submission'
);

SELECT lives_ok(
  $$
    INSERT INTO public.role_application_evidence (
      application_id, user_id, object_path, file_name, content_type, file_size_bytes
    ) VALUES (
      '41000000-0000-4000-8000-000000000001',
      '31000000-0000-4000-8000-000000000001',
      '31000000-0000-4000-8000-000000000001/41000000-0000-4000-8000-000000000001/profile.jpg',
      'profile.jpg', 'image/jpeg', 2048
    )
  $$,
  'applicant can attach metadata for evidence to their own active application'
);

SELECT set_config('request.jwt.claim.sub', '31000000-0000-4000-8000-000000000002', true);

SELECT is(
  (SELECT count(*)::integer FROM public.role_application_evidence
   WHERE application_id = '41000000-0000-4000-8000-000000000001'),
  0,
  'another applicant cannot read the first applicant evidence metadata'
);

SELECT set_config('request.jwt.claim.sub', '31000000-0000-4000-8000-000000000003', true);

SELECT is(
  (SELECT count(*)::integer FROM public.role_application_evidence
   WHERE application_id = '41000000-0000-4000-8000-000000000001'),
  1,
  'administrator can review evidence metadata'
);

SELECT lives_ok(
  $$
    UPDATE public.role_applications
    SET status = 'approved',
        reviewer_note = 'Approved in isolated regression test',
        reviewed_by = '31000000-0000-4000-8000-000000000003',
        reviewed_at = now()
    WHERE id = '41000000-0000-4000-8000-000000000001'
  $$,
  'administrator can approve an application'
);

RESET ROLE;

SELECT is(
  (SELECT count(*)::integer FROM public.user_roles
   WHERE user_id = '31000000-0000-4000-8000-000000000001'
     AND role = 'booster'::public.app_role),
  1,
  'approved application grants the requested role exactly once'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '31000000-0000-4000-8000-000000000002', true);

SELECT lives_ok(
  $$
    INSERT INTO public.role_applications (
      id, user_id, requested_role, skill_level, experience_summary
    ) VALUES (
      '41000000-0000-4000-8000-000000000002',
      '31000000-0000-4000-8000-000000000002',
      'marketer', 'beginner',
      'I am applying for the marketer role and can provide work samples.'
    )
  $$,
  'second applicant can submit a separate marketer application'
);

SELECT lives_ok(
  $$
    INSERT INTO public.role_applications (
      id, user_id, requested_role, skill_level, experience_summary
    ) VALUES (
      '41000000-0000-4000-8000-000000000003',
      '31000000-0000-4000-8000-000000000002',
      'employee', 'intermediate',
      'I am applying for an employee role and can provide relevant references.'
    )
  $$,
  'second applicant can submit a separate employee application'
);

SELECT set_config('request.jwt.claim.sub', '31000000-0000-4000-8000-000000000003', true);

SELECT lives_ok(
  $$
    UPDATE public.role_applications
    SET status = 'rejected',
        reviewer_note = 'Rejected in isolated regression test',
        reviewed_by = '31000000-0000-4000-8000-000000000003',
        reviewed_at = now()
    WHERE id = '41000000-0000-4000-8000-000000000002'
  $$,
  'administrator can reject an application'
);

SELECT lives_ok(
  $$
    UPDATE public.role_applications
    SET status = 'needs_changes',
        reviewer_note = 'Please provide additional information',
        reviewed_by = '31000000-0000-4000-8000-000000000003',
        reviewed_at = now()
    WHERE id = '41000000-0000-4000-8000-000000000003'
  $$,
  'administrator can request changes without approving the application'
);

RESET ROLE;

SELECT is(
  (SELECT count(*)::integer FROM public.user_roles
   WHERE user_id = '31000000-0000-4000-8000-000000000002'
     AND role IN ('marketer'::public.app_role, 'employee'::public.app_role)),
  0,
  'rejected and needs-changes applications grant no privileged role'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_indexes
    WHERE schemaname = 'public'
      AND indexname = 'role_applications_site_verification_code_key'
  ),
  'site verification challenge has a unique index'
);

SELECT * FROM finish();
ROLLBACK;
