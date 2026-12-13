-- Discord checkout bridge authorization and identity-resolution regression tests.
-- Runs only against the disposable local Supabase database.
BEGIN;
SELECT plan(9);

DO $$
BEGIN
  INSERT INTO auth.users (
    id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) VALUES (
    '52000000-0000-4000-8000-000000000001',
    'authenticated', 'authenticated',
    'discord-checkout@example.invalid', '', now(),
    '{}'::jsonb, '{}'::jsonb, now(), now()
  );

  INSERT INTO public.bot_users (
    telegram_id, discord_id, first_name, user_type, linked_auth_user_id
  ) VALUES (
    NULL, '920000000000000001', 'Discord Checkout Test',
    'client', '52000000-0000-4000-8000-000000000001'
  );
END;
$$;

SELECT ok(
  to_regprocedure('public.create_order_from_discord(text,uuid,numeric,jsonb,text,uuid,text,uuid)') IS NOT NULL,
  'Discord order bridge RPC exists with the expected signature'
);
SELECT ok(
  (SELECT p.prosecdef FROM pg_catalog.pg_proc AS p
   WHERE p.oid = 'public.create_order_from_discord(text,uuid,numeric,jsonb,text,uuid,text,uuid)'::regprocedure),
  'Discord order bridge runs as a controlled SECURITY DEFINER function'
);
SELECT ok(
  has_function_privilege('service_role', 'public.create_order_from_discord(text,uuid,numeric,jsonb,text,uuid,text,uuid)', 'EXECUTE'),
  'service role can invoke the Discord order bridge'
);
SELECT ok(
  NOT has_function_privilege('anon', 'public.create_order_from_discord(text,uuid,numeric,jsonb,text,uuid,text,uuid)', 'EXECUTE'),
  'anonymous clients cannot invoke the Discord order bridge'
);
SELECT ok(
  NOT has_function_privilege('authenticated', 'public.create_order_from_discord(text,uuid,numeric,jsonb,text,uuid,text,uuid)', 'EXECUTE'),
  'browser-authenticated clients cannot impersonate Discord interactions'
);

SET LOCAL ROLE service_role;
SELECT set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-000000000099', true);

SELECT throws_ok(
  $$SELECT public.create_order_from_discord(
    'not-a-discord-id',
    '53000000-0000-4000-8000-000000000001',
    1, '[]'::jsonb, NULL, NULL, NULL,
    '54000000-0000-4000-8000-000000000001'
  )$$,
  '22023',
  'invalid_discord_id',
  'malformed Discord snowflakes are rejected'
);

SELECT throws_ok(
  $$SELECT public.create_order_from_discord(
    '920000000000000099',
    '53000000-0000-4000-8000-000000000001',
    1, '[]'::jsonb, NULL, NULL, NULL,
    '54000000-0000-4000-8000-000000000002'
  )$$,
  '42501',
  'discord_account_not_linked',
  'unlinked Discord identities cannot create orders'
);

SELECT throws_ok(
  $$SELECT public.create_order_from_discord(
    '920000000000000001',
    '53000000-0000-4000-8000-000000000099',
    1, '[]'::jsonb, NULL, NULL, NULL,
    '54000000-0000-4000-8000-000000000003'
  )$$,
  'P0001',
  'service_unavailable',
  'a linked Discord identity reaches the existing trusted create_order pricing engine'
);

SELECT is(
  current_setting('request.jwt.claim.sub', true),
  '00000000-0000-4000-8000-000000000099',
  'the transaction-local auth subject is restored after RPC execution'
);

RESET ROLE;
SELECT * FROM finish();
ROLLBACK;
