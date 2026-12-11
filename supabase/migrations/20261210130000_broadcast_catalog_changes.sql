-- Broadcast a metadata-only invalidation after catalog mutations.
-- Clients refetch through the existing RLS-protected catalog queries.
-- Keep the trigger function in the non-exposed private schema.
CREATE SCHEMA IF NOT EXISTS private;

CREATE OR REPLACE FUNCTION private.broadcast_catalog_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF TG_TABLE_SCHEMA <> 'public'
     OR TG_TABLE_NAME NOT IN (
       'games',
       'services',
       'packages',
       'payment_methods',
       'dynamic_modifiers',
       'discount_tiers',
       'discount_coupons'
     )
     OR TG_OP NOT IN ('INSERT', 'UPDATE', 'DELETE') THEN
    RAISE EXCEPTION 'broadcast_catalog_change invoked outside the catalog trigger contract';
  END IF;

  PERFORM realtime.send(
    jsonb_build_object(
      'table', TG_TABLE_NAME,
      'operation', TG_OP
    ),
    'catalog_changed',
    'public:catalog',
    false
  );

  -- Statement-level AFTER triggers do not need a row return value.
  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION private.broadcast_catalog_change()
  FROM PUBLIC, anon, authenticated, service_role;

DO $$
DECLARE
  v_table text;
BEGIN
  FOREACH v_table IN ARRAY ARRAY[
    'games',
    'services',
    'packages',
    'payment_methods',
    'dynamic_modifiers',
    'discount_tiers',
    'discount_coupons'
  ]
  LOOP
    EXECUTE format(
      'DROP TRIGGER IF EXISTS catalog_change_broadcast ON public.%I',
      v_table
    );
    EXECUTE format(
      'CREATE TRIGGER catalog_change_broadcast
       AFTER INSERT OR UPDATE OR DELETE ON public.%I
       FOR EACH STATEMENT
       EXECUTE FUNCTION private.broadcast_catalog_change()',
      v_table
    );
  END LOOP;
END;
$$;
