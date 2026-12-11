-- Broadcast a metadata-only invalidation after catalog mutations.
-- Clients refetch through the existing RLS-protected catalog queries.
CREATE OR REPLACE FUNCTION public.broadcast_catalog_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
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

REVOKE ALL ON FUNCTION public.broadcast_catalog_change()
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
       EXECUTE FUNCTION public.broadcast_catalog_change()',
      v_table
    );
  END LOOP;
END;
$$;
