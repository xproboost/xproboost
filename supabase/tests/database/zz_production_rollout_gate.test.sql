-- Additional production rollout invariants for the unified order lifecycle.
BEGIN;
SELECT plan(5);

SELECT ok(
  (SELECT c.relrowsecurity
   FROM pg_class c
   JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND c.relname = 'orders'),
  'orders table has row-level security enabled'
);

SELECT ok(
  NOT has_function_privilege(
    'anon',
    'public.create_order(uuid,numeric,jsonb,text,uuid,text,text,text,uuid)',
    'EXECUTE'
  ),
  'anonymous callers cannot invoke the canonical order creator'
);

SELECT ok(
  NOT has_function_privilege(
    'authenticated',
    'public.create_order_from_bot(uuid,uuid,numeric,jsonb,text,uuid,text,uuid)',
    'EXECUTE'
  ),
  'browser sessions cannot impersonate the trusted bot order channel'
);

SELECT ok(
  private.payment_method_details_are_public(
    '{"account_number":"PUBLIC-TRANSFER-ACCOUNT","bank_name":"Example Bank"}'::jsonb
  ),
  'public bank transfer instructions pass the payment details allowlist'
);

SELECT ok(
  NOT private.payment_method_details_are_public(
    '{"service_role_key":"must-never-be-public","webhook_secret":"must-never-be-public"}'::jsonb
  ),
  'server credentials and webhook secrets fail the payment details allowlist'
);

SELECT * FROM finish();
ROLLBACK;
