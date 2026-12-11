-- Use a public revision row for Postgres Changes.
-- This avoids depending on Realtime's internal broadcast-message partitions.
CREATE SCHEMA IF NOT EXISTS private;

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
  END LOOP;
END;
$$;

DROP FUNCTION IF EXISTS private.broadcast_catalog_change();

CREATE TABLE IF NOT EXISTS public.catalog_revision (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  revision bigint NOT NULL DEFAULT 0 CHECK (revision >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.catalog_revision (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.catalog_revision ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS catalog_revision_public_read ON public.catalog_revision;
CREATE POLICY catalog_revision_public_read
  ON public.catalog_revision
  FOR SELECT
  TO anon, authenticated
  USING (true);

REVOKE ALL ON TABLE public.catalog_revision
  FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT ON TABLE public.catalog_revision TO anon, authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'catalog_revision'
  ) THEN
    IF NOT EXISTS (
      SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime'
    ) THEN
      RAISE EXCEPTION 'supabase_realtime publication is missing';
    END IF;
    EXECUTE 'ALTER PUBLICATION supabase_realtime ADD TABLE public.catalog_revision';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION private.bump_catalog_revision()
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
    RAISE EXCEPTION 'bump_catalog_revision invoked outside the catalog trigger contract';
  END IF;

  UPDATE public.catalog_revision
  SET revision = revision + 1,
      updated_at = now()
  WHERE id = 1;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'catalog_revision singleton row is missing';
  END IF;

  RETURN NULL;
END;
$$;

REVOKE ALL ON FUNCTION private.bump_catalog_revision()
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
      'DROP TRIGGER IF EXISTS catalog_revision_bump ON public.%I',
      v_table
    );
    EXECUTE format(
      'CREATE TRIGGER catalog_revision_bump
       AFTER INSERT OR UPDATE OR DELETE ON public.%I
       FOR EACH STATEMENT
       EXECUTE FUNCTION private.bump_catalog_revision()',
      v_table
    );
  END LOOP;
END;
$$;
