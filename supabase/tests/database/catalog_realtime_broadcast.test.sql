BEGIN;
SELECT plan(22);

SELECT ok(
  to_regclass('public.catalog_revision') IS NOT NULL,
  'catalog revision table exists'
);

SELECT ok(
  (SELECT count(*) = 1 FROM public.catalog_revision WHERE id = 1),
  'catalog revision has exactly one singleton row'
);

SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.catalog_revision'::regclass),
  'catalog revision row-level security is enabled'
);

SELECT ok(
  has_table_privilege('anon', 'public.catalog_revision', 'SELECT'),
  'anonymous clients can read the revision row'
);

SELECT ok(
  has_table_privilege('authenticated', 'public.catalog_revision', 'SELECT'),
  'authenticated clients can read the revision row'
);

SELECT ok(
  NOT has_table_privilege('anon', 'public.catalog_revision', 'INSERT')
  AND NOT has_table_privilege('anon', 'public.catalog_revision', 'UPDATE')
  AND NOT has_table_privilege('anon', 'public.catalog_revision', 'DELETE'),
  'anonymous clients cannot mutate the revision row'
);

SELECT ok(
  NOT has_table_privilege('authenticated', 'public.catalog_revision', 'INSERT')
  AND NOT has_table_privilege('authenticated', 'public.catalog_revision', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'public.catalog_revision', 'DELETE'),
  'authenticated clients cannot mutate the revision row'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'catalog_revision'
  ),
  'catalog revision table is in the Supabase Realtime publication'
);

SELECT ok(
  to_regprocedure('private.bump_catalog_revision()') IS NOT NULL,
  'private catalog revision trigger function exists'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_proc p
    WHERE p.oid = to_regprocedure('private.bump_catalog_revision()')
      AND p.prosecdef
      AND p.proconfig @> ARRAY['search_path=""']
  ),
  'revision trigger function is SECURITY DEFINER with an empty search_path'
);

SELECT ok(
  NOT has_function_privilege('anon', to_regprocedure('private.bump_catalog_revision()'), 'EXECUTE')
  AND NOT has_function_privilege('authenticated', to_regprocedure('private.bump_catalog_revision()'), 'EXECUTE'),
  'client roles cannot invoke the revision trigger function directly'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_proc p
    WHERE p.oid = to_regprocedure('private.bump_catalog_revision()')
      AND p.prosrc LIKE '%UPDATE public.catalog_revision%'
      AND p.prosrc LIKE '%TG_TABLE_NAME%'
      AND p.prosrc LIKE '%TG_OP%'
      AND p.prosrc !~ '\\m(NEW|OLD)\\M'
  ),
  'revision function changes only the metadata counter and never reads row contents'
);

SELECT ok(EXISTS (
  SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
  JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relname='games' AND t.tgname='catalog_revision_bump'
    AND t.tgfoid=to_regprocedure('private.bump_catalog_revision()')
    AND NOT t.tgisinternal AND (t.tgtype & 1) = 0
), 'games changes bump the catalog revision once per statement');

SELECT ok(EXISTS (
  SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
  JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relname='services' AND t.tgname='catalog_revision_bump'
    AND t.tgfoid=to_regprocedure('private.bump_catalog_revision()')
    AND NOT t.tgisinternal AND (t.tgtype & 1) = 0
), 'services changes bump the catalog revision once per statement');

SELECT ok(EXISTS (
  SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
  JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relname='packages' AND t.tgname='catalog_revision_bump'
    AND t.tgfoid=to_regprocedure('private.bump_catalog_revision()')
    AND NOT t.tgisinternal AND (t.tgtype & 1) = 0
), 'package changes bump the catalog revision once per statement');

SELECT ok(EXISTS (
  SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
  JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relname='payment_methods' AND t.tgname='catalog_revision_bump'
    AND t.tgfoid=to_regprocedure('private.bump_catalog_revision()')
    AND NOT t.tgisinternal AND (t.tgtype & 1) = 0
), 'payment method changes bump the catalog revision once per statement');

SELECT ok(EXISTS (
  SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
  JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relname='dynamic_modifiers' AND t.tgname='catalog_revision_bump'
    AND t.tgfoid=to_regprocedure('private.bump_catalog_revision()')
    AND NOT t.tgisinternal AND (t.tgtype & 1) = 0
), 'modifier changes bump the catalog revision once per statement');

SELECT ok(EXISTS (
  SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
  JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relname='discount_tiers' AND t.tgname='catalog_revision_bump'
    AND t.tgfoid=to_regprocedure('private.bump_catalog_revision()')
    AND NOT t.tgisinternal AND (t.tgtype & 1) = 0
), 'quantity discount changes bump the catalog revision once per statement');

SELECT ok(EXISTS (
  SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
  JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relname='discount_coupons' AND t.tgname='catalog_revision_bump'
    AND t.tgfoid=to_regprocedure('private.bump_catalog_revision()')
    AND NOT t.tgisinternal AND (t.tgtype & 1) = 0
), 'coupon changes bump the catalog revision once per statement');

SELECT ok(
  NOT EXISTS (
    SELECT 1 FROM pg_trigger t
    WHERE t.tgname = 'catalog_change_broadcast'
      AND NOT t.tgisinternal
  ),
  'legacy broadcast triggers are removed'
);

SELECT ok(
  to_regprocedure('private.broadcast_catalog_change()') IS NULL,
  'legacy broadcast trigger function is removed'
);

CREATE TEMP TABLE catalog_revision_before AS
SELECT revision FROM public.catalog_revision WHERE id = 1;

UPDATE public.games SET name = name WHERE false;

SELECT ok(
  (SELECT revision FROM public.catalog_revision WHERE id = 1) =
  (SELECT revision + 1 FROM catalog_revision_before),
  'a catalog statement increments the revision exactly once'
);

SELECT * FROM finish();
ROLLBACK;
