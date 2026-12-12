-- One-time Discord account-linking security regression tests.
-- Runs only against the disposable local Supabase database.
BEGIN;
SELECT plan(19);

DO $$
BEGIN
  INSERT INTO auth.users (
    id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) VALUES
    ('42000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated',
     'discord-link-a@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    ('42000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated',
     'discord-link-b@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    ('42000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated',
     'discord-link-c@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

  INSERT INTO public.bot_users (telegram_id, discord_id, first_name, user_type, linked_auth_user_id)
  VALUES
    (NULL, '910000000000000002', 'Discord Link B', 'client', '42000000-0000-4000-8000-000000000002');

  -- Existing website identity for A must be reused by the Discord link.
  INSERT INTO public.bot_users (id, telegram_id, first_name, user_type, linked_auth_user_id)
  VALUES (
    '43000000-0000-4000-8000-000000000001',
    NULL,
    'Website Account A',
    'client',
    '42000000-0000-4000-8000-000000000001'
  );
END;
$$;

SELECT ok(
  to_regclass('public.bot_users_discord_id_uidx') IS NOT NULL,
  'database enforces unique Discord identity per central bot user'
);
SELECT ok(
  to_regclass('public.discord_link_challenges_one_active_per_user') IS NOT NULL,
  'database enforces at most one active challenge per account'
);
SELECT ok(
  (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.discord_link_challenges'::regclass),
  'link challenge table has RLS enabled'
);
SELECT ok(
  NOT has_table_privilege('anon', 'public.discord_link_challenges', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'public.discord_link_challenges', 'SELECT'),
  'browser roles cannot read challenge records'
);
SELECT ok(
  has_function_privilege('authenticated', 'public.create_discord_link_challenge()', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.create_discord_link_challenge()', 'EXECUTE'),
  'only authenticated users can create a Discord challenge'
);
SELECT ok(
  has_function_privilege('service_role', 'public.consume_discord_link_challenge(text,text)', 'EXECUTE'),
  'service role can execute the challenge-consumption RPC'
);
SELECT ok(
  NOT has_function_privilege('anon', 'public.consume_discord_link_challenge(text,text)', 'EXECUTE'),
  'anonymous role cannot execute the challenge-consumption RPC'
);
SELECT ok(
  NOT has_function_privilege('authenticated', 'public.consume_discord_link_challenge(text,text)', 'EXECUTE'),
  'authenticated browser role cannot execute the challenge-consumption RPC'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '42000000-0000-4000-8000-000000000001', true);
SELECT set_config('xpro.discord_token_a', public.create_discord_link_challenge(), true);
SELECT ok(
  length(current_setting('xpro.discord_token_a')) = 56,
  'challenge returns a high-entropy one-time token'
);
RESET ROLE;

SET LOCAL ROLE service_role;
SELECT is(
  public.consume_discord_link_challenge(current_setting('xpro.discord_token_a'), '910000000000000001'),
  '42000000-0000-4000-8000-000000000001'::uuid,
  'valid challenge links the Discord identity to the authenticated account'
);
RESET ROLE;

SELECT is(
  (SELECT id FROM public.bot_users WHERE linked_auth_user_id = '42000000-0000-4000-8000-000000000001'),
  '43000000-0000-4000-8000-000000000001'::uuid,
  'linking reuses the existing website bot-user identity'
);
SELECT is(
  (SELECT discord_id FROM public.bot_users WHERE linked_auth_user_id = '42000000-0000-4000-8000-000000000001'),
  '910000000000000001',
  'Discord ID is persisted on the canonical identity'
);

SET LOCAL ROLE service_role;
SELECT is(
  public.consume_discord_link_challenge(current_setting('xpro.discord_token_a'), '910000000000000001'),
  NULL::uuid,
  'consumed challenge cannot be replayed'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '42000000-0000-4000-8000-000000000001', true);
SELECT set_config('xpro.discord_token_b', public.create_discord_link_challenge(), true);
RESET ROLE;

SET LOCAL ROLE service_role;
SELECT is(
  public.consume_discord_link_challenge(current_setting('xpro.discord_token_b'), '910000000000000002'),
  NULL::uuid,
  'a Discord identity already linked to another account cannot be stolen'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '42000000-0000-4000-8000-000000000001', true);
SELECT set_config('xpro.discord_token_c', public.create_discord_link_challenge(), true);
RESET ROLE;

SET LOCAL ROLE service_role;
SELECT is(
  public.consume_discord_link_challenge(current_setting('xpro.discord_token_c'), '910000000000000003'),
  NULL::uuid,
  'one site account cannot be linked to a second Discord identity'
);
SELECT is(
  public.consume_discord_link_challenge(current_setting('xpro.discord_token_c'), 'not-a-snowflake'),
  NULL::uuid,
  'invalid Discord identifiers are rejected'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '42000000-0000-4000-8000-000000000001', true);
SELECT set_config('xpro.discord_token_expired', public.create_discord_link_challenge(), true);
RESET ROLE;

UPDATE public.discord_link_challenges
SET expires_at = now() - interval '1 second'
WHERE token_hash = encode(sha256(convert_to(current_setting('xpro.discord_token_expired'), 'UTF8')), 'hex');

SET LOCAL ROLE service_role;
SELECT is(
  public.consume_discord_link_challenge(current_setting('xpro.discord_token_expired'), '910000000000000004'),
  NULL::uuid,
  'expired challenge cannot link a Discord account'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '42000000-0000-4000-8000-000000000003', true);
SELECT set_config('xpro.discord_token_new', public.create_discord_link_challenge(), true);
RESET ROLE;

SET LOCAL ROLE service_role;
SELECT is(
  public.consume_discord_link_challenge(current_setting('xpro.discord_token_new'), '910000000000000005'),
  '42000000-0000-4000-8000-000000000003'::uuid,
  'a new Discord-only account can be created from a valid challenge'
);
RESET ROLE;

SELECT is(
  (SELECT user_type FROM public.bot_users WHERE linked_auth_user_id = '42000000-0000-4000-8000-000000000003'),
  'client',
  'new Discord-only identity receives the safe client account type'
);

SELECT * FROM finish();
ROLLBACK;
