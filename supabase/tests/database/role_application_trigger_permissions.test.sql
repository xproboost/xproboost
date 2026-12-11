BEGIN;
SELECT plan(4);

SELECT ok(
  to_regprocedure('public.grant_approved_role_application()') IS NOT NULL,
  'role application approval trigger function exists'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_proc p
    WHERE p.oid = to_regprocedure('public.grant_approved_role_application()')
      AND p.prosecdef
      AND p.proconfig @> ARRAY['search_path=""']
  ),
  'role application trigger function is SECURITY DEFINER with an empty search_path'
);

SELECT ok(
  NOT has_function_privilege('anon', 'public.grant_approved_role_application()', 'EXECUTE'),
  'anonymous clients cannot invoke the role application trigger function'
);

SELECT ok(
  NOT has_function_privilege('authenticated', 'public.grant_approved_role_application()', 'EXECUTE'),
  'authenticated clients cannot invoke the role application trigger function directly'
);

SELECT * FROM finish();
ROLLBACK;
