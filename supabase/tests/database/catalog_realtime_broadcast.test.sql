BEGIN;
SELECT plan(11);

SELECT ok(
  to_regprocedure('private.broadcast_catalog_change()') IS NOT NULL,
  'catalog broadcast trigger function exists'
);

SELECT ok(
  EXISTS (
    SELECT 1
    FROM pg_proc p
    WHERE p.oid = to_regprocedure('private.broadcast_catalog_change()')
      AND p.prosecdef
      AND p.proconfig @> ARRAY['search_path=""']
  ),
  'catalog broadcast function is SECURITY DEFINER with an empty search_path'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_proc p
    WHERE p.oid = to_regprocedure('private.broadcast_catalog_change()')
      AND p.prosrc LIKE '%public:catalog%'
      AND p.prosrc LIKE '%catalog_changed%'
      AND p.prosrc LIKE '%TG_TABLE_NAME%'
      AND p.prosrc LIKE '%TG_OP%'
      AND p.prosrc !~ '\\m(NEW|OLD)\\M'
  ),
  'broadcast contains only table and operation metadata, never row contents'
);

SELECT ok(
  NOT has_function_privilege('anon', to_regprocedure('private.broadcast_catalog_change()'), 'EXECUTE')
  AND NOT has_function_privilege('authenticated', to_regprocedure('private.broadcast_catalog_change()'), 'EXECUTE'),
  'client roles cannot invoke the trigger function directly'
);

SELECT ok(EXISTS (
  SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
  JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relname='games' AND t.tgname='catalog_change_broadcast'
    AND t.tgfoid=to_regprocedure('private.broadcast_catalog_change()') AND NOT t.tgisinternal
), 'games changes broadcast catalog invalidation');

SELECT ok(EXISTS (
  SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
  JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relname='services' AND t.tgname='catalog_change_broadcast'
    AND t.tgfoid=to_regprocedure('private.broadcast_catalog_change()') AND NOT t.tgisinternal
), 'services changes broadcast catalog invalidation');

SELECT ok(EXISTS (
  SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
  JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relname='packages' AND t.tgname='catalog_change_broadcast'
    AND t.tgfoid=to_regprocedure('private.broadcast_catalog_change()') AND NOT t.tgisinternal
), 'packages changes broadcast catalog invalidation');

SELECT ok(EXISTS (
  SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
  JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relname='payment_methods' AND t.tgname='catalog_change_broadcast'
    AND t.tgfoid=to_regprocedure('private.broadcast_catalog_change()') AND NOT t.tgisinternal
), 'payment method changes broadcast catalog invalidation');

SELECT ok(EXISTS (
  SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
  JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relname='dynamic_modifiers' AND t.tgname='catalog_change_broadcast'
    AND t.tgfoid=to_regprocedure('private.broadcast_catalog_change()') AND NOT t.tgisinternal
), 'modifier changes broadcast catalog invalidation');

SELECT ok(EXISTS (
  SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
  JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relname='discount_tiers' AND t.tgname='catalog_change_broadcast'
    AND t.tgfoid=to_regprocedure('private.broadcast_catalog_change()') AND NOT t.tgisinternal
), 'quantity discount changes broadcast catalog invalidation');

SELECT ok(EXISTS (
  SELECT 1 FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
  JOIN pg_namespace n ON n.oid=c.relnamespace
  WHERE n.nspname='public' AND c.relname='discount_coupons' AND t.tgname='catalog_change_broadcast'
    AND t.tgfoid=to_regprocedure('private.broadcast_catalog_change()') AND NOT t.tgisinternal
), 'coupon changes broadcast catalog invalidation');

SELECT * FROM finish();
ROLLBACK;
