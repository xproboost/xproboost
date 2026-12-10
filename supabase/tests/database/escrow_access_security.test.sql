-- Escrow browser write access remains disabled until atomic settlement exists.
-- Run only on a disposable local Supabase database.

BEGIN;
SELECT plan(8);

SELECT ok(
  has_table_privilege('authenticated', 'public.escrow_transactions', 'SELECT'),
  'authenticated users retain escrow read access'
);

SELECT ok(
  NOT has_table_privilege('authenticated', 'public.escrow_transactions', 'INSERT'),
  'authenticated users cannot insert escrow rows directly'
);

SELECT ok(
  NOT has_table_privilege('authenticated', 'public.escrow_transactions', 'UPDATE'),
  'authenticated users cannot update escrow rows directly'
);

SELECT ok(
  NOT has_table_privilege('authenticated', 'public.escrow_transactions', 'DELETE'),
  'authenticated users cannot delete escrow rows directly'
);

SELECT ok(
  EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'escrow_transactions'
      AND policyname = 'Admins view all escrow'
      AND cmd = 'SELECT'
  )
  AND NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'escrow_transactions'
      AND policyname = 'Admins manage escrow'
  ),
  'admins retain read-only escrow visibility without a broad write policy'
);


SELECT ok(
  NOT has_table_privilege('authenticated', 'public.escrow_transactions', 'TRUNCATE'),
  'authenticated users cannot truncate escrow rows'
);

SELECT ok(
  NOT has_table_privilege('authenticated', 'public.escrow_transactions', 'REFERENCES'),
  'authenticated users cannot create foreign-key references to escrow rows'
);

SELECT ok(
  NOT has_table_privilege('authenticated', 'public.escrow_transactions', 'TRIGGER'),
  'authenticated users cannot create escrow triggers'
);

SELECT * FROM finish();
ROLLBACK;
