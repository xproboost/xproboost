-- One-time Telegram account linking security regression tests.
-- Runs only against the disposable local Supabase database.
BEGIN;
SELECT plan(13);

DO $$
BEGIN
  INSERT INTO auth.users (
    id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) VALUES
    ('32000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated',
     'telegram-link-a@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    ('32000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated',
     'telegram-link-b@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

  INSERT INTO public.bot_users (telegram_id, username, first_name, user_type)
  VALUES
    (910000101, 'telegram_link_a', 'Telegram Link A', 'client'),
    (910000102, 'telegram_link_b', 'Telegram Link B', 'client'),
    (910000103, 'telegram_link_c', 'Telegram Link C', 'client');

  -- Simulate a website-created canonical identity before the Telegram account is linked.
  INSERT INTO public.bot_users (id, linked_auth_user_id, first_name, user_type)
  VALUES (
    '33000000-0000-4000-8000-000000000001',
    '32000000-0000-4000-8000-000000000001',
    'Site Account A',
    'client'
  );
END;
$$;

SELECT ok(
  to_regclass('public.telegram_link_challenges_one_active_per_user') IS NOT NULL,
  'database enforces at most one active challenge per account'
);
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.telegram_link_challenges'::regclass),
  'link challenge table has RLS enabled'
);
SELECT ok(
  NOT has_table_privilege('anon', 'public.telegram_link_challenges', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'public.telegram_link_challenges', 'SELECT'),
  'browser roles cannot read raw challenge records'
);
SELECT ok(
  has_function_privilege('authenticated', 'public.create_telegram_link_challenge()', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.create_telegram_link_challenge()', 'EXECUTE'),
  'only authenticated users can create a challenge'
);
SELECT ok(
  has_function_privilege('service_role', 'public.consume_telegram_link_challenge(text,bigint)', 'EXECUTE')
  AND NOT has_function_privilege('authenticated', 'public.consume_telegram_link_challenge(text,bigint)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.consume_telegram_link_challenge(text,bigint)', 'EXECUTE'),
  'only the trusted Edge Function role can consume a challenge'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '32000000-0000-4000-8000-000000000001', true);
SELECT set_config('xpro.telegram_token_a', public.create_telegram_link_challenge(), true);
SELECT ok(
  length(current_setting('xpro.telegram_token_a')) = 56,
  'challenge returns a high-entropy one-time token'
);
RESET ROLE;

SET LOCAL ROLE service_role;
SELECT is(
  public.consume_telegram_link_challenge(current_setting('xpro.telegram_token_a'), 910000101),
  '32000000-0000-4000-8000-000000000001'::uuid,
  'valid challenge links the Telegram account to the authenticated user'
);
SELECT is(
  (SELECT linked_auth_user_id FROM public.bot_users WHERE telegram_id = 910000101),
  '32000000-0000-4000-8000-000000000001'::uuid,
  'linked account is persisted on the central bot user record'
);
SELECT is(
  (SELECT id FROM public.bot_users WHERE telegram_id = 910000101),
  '33000000-0000-4000-8000-000000000001'::uuid,
  'Telegram profile reuses the existing website identity instead of creating a duplicate'
);
SELECT is(
  public.consume_telegram_link_challenge(current_setting('xpro.telegram_token_a'), 910000101),
  NULL::uuid,
  'consumed challenge cannot be replayed'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '32000000-0000-4000-8000-000000000002', true);
SELECT set_config('xpro.telegram_token_b', public.create_telegram_link_challenge(), true);
RESET ROLE;

SET LOCAL ROLE service_role;
SELECT is(
  public.consume_telegram_link_challenge(current_setting('xpro.telegram_token_b'), 910000101),
  NULL::uuid,
  'a Telegram identity already linked to another account cannot be stolen'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '32000000-0000-4000-8000-000000000001', true);
SELECT set_config('xpro.telegram_token_d', public.create_telegram_link_challenge(), true);
RESET ROLE;

SET LOCAL ROLE service_role;
SELECT is(
  public.consume_telegram_link_challenge(current_setting('xpro.telegram_token_d'), 910000103),
  NULL::uuid,
  'one site account cannot be linked to a second Telegram identity'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '32000000-0000-4000-8000-000000000001', true);
SELECT set_config('xpro.telegram_token_c', public.create_telegram_link_challenge(), true);
RESET ROLE;

UPDATE public.telegram_link_challenges
SET expires_at = now() - interval '1 second'
WHERE token_hash = encode(sha256(convert_to(current_setting('xpro.telegram_token_c'), 'UTF8')), 'hex');

SET LOCAL ROLE service_role;
SELECT is(
  public.consume_telegram_link_challenge(current_setting('xpro.telegram_token_c'), 910000102),
  NULL::uuid,
  'expired challenge cannot link a Telegram account'
);
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
