-- Atomic order completion and booster earning regression tests.
-- Run only on a disposable local Supabase database.

BEGIN;
SELECT plan(13);

DO $$
DECLARE
  v_client uuid := '30000000-0000-4000-8000-000000000001';
  v_other_client uuid := '30000000-0000-4000-8000-000000000002';
  v_booster uuid := '30000000-0000-4000-8000-000000000003';
  v_game uuid;
  v_package uuid;
  v_order uuid := '40000000-0000-4000-8000-000000000001';
BEGIN
  INSERT INTO auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    (v_client, 'authenticated', 'authenticated', 'completion-client@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_other_client, 'authenticated', 'authenticated', 'completion-other@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

  INSERT INTO public.bot_users (telegram_id, username, first_name, user_type, linked_auth_user_id)
  VALUES
    (930000001, 'completion_client', 'Completion Client', 'client', v_client),
    (930000002, 'completion_other', 'Other Client', 'client', v_other_client);

  INSERT INTO public.bot_users (telegram_id, username, first_name, user_type)
  VALUES (930000003, 'completion_booster', 'Completion Booster', 'booster')
  RETURNING id INTO v_booster;

  INSERT INTO public.games (name) VALUES ('Completion Test Game') RETURNING id INTO v_game;
  INSERT INTO public.packages (game_id, name, price) VALUES (v_game, 'Completion Test Package', 50) RETURNING id INTO v_package;

  INSERT INTO public.orders (
    id, bot_user_id, package_id, assigned_booster_id, status, booster_profit
  )
  SELECT v_order, id, v_package, v_booster, 'delivered', 12.50
  FROM public.bot_users WHERE linked_auth_user_id = v_client;
END;
$$;

SELECT ok(
  has_function_privilege('authenticated', 'public.confirm_order_completion(uuid,uuid,uuid)', 'EXECUTE')
  AND has_function_privilege('service_role', 'public.confirm_order_completion(uuid,uuid,uuid)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.confirm_order_completion(uuid,uuid,uuid)', 'EXECUTE'),
  'completion RPC is limited to authenticated and service roles'
);

SELECT ok(
  NOT has_table_privilege('authenticated', 'private.wallet_ledger_entries', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'private.wallet_ledger_entries', 'INSERT'),
  'financial ledger is inaccessible to browser roles'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '30000000-0000-4000-8000-000000000002', true);
SELECT throws_ok(
  $$SELECT public.confirm_order_completion(
    '40000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000001',
    (SELECT id FROM public.bot_users WHERE username='completion_client')
  )$$,
  '42501',
  NULL,
  'a different client cannot confirm another client order'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '30000000-0000-4000-8000-000000000001', true);
SELECT is(
  public.confirm_order_completion(
    '40000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000001',
    (SELECT id FROM public.bot_users WHERE username='completion_client')
  )->>'status',
  'completed',
  'order owner confirms delivered order'
);
RESET ROLE;

SELECT is((SELECT status FROM public.orders WHERE id='40000000-0000-4000-8000-000000000001'), 'completed', 'order status changes in the same transaction');
SELECT is((SELECT balance FROM public.wallets WHERE bot_user_id=(SELECT id FROM public.bot_users WHERE username='completion_booster')), 12.50::numeric, 'booster wallet receives stored profit exactly');
SELECT is((SELECT total_earned FROM public.wallets WHERE bot_user_id=(SELECT id FROM public.bot_users WHERE username='completion_booster')), 12.50::numeric, 'wallet total earned increases with settlement');
SELECT is((SELECT count(*)::integer FROM private.wallet_ledger_entries WHERE event_type='booster_earning' AND reference_id='40000000-0000-4000-8000-000000000001'), 1, 'one unified ledger entry is written per order');
SELECT is((SELECT total_orders_completed FROM public.booster_gamification WHERE bot_user_id=(SELECT id FROM public.bot_users WHERE username='completion_booster')), 1, 'gamification completion count increments');
SELECT is((SELECT total_earnings FROM public.booster_gamification WHERE bot_user_id=(SELECT id FROM public.bot_users WHERE username='completion_booster')), 12.50::numeric, 'gamification earnings match wallet settlement');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '30000000-0000-4000-8000-000000000001', true);
SELECT is(
  public.confirm_order_completion(
    '40000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000002',
    (SELECT id FROM public.bot_users WHERE username='completion_client')
  )->>'already_processed',
  'true',
  'retry with a new request id does not credit twice'
);
RESET ROLE;

SELECT is((SELECT balance FROM public.wallets WHERE bot_user_id=(SELECT id FROM public.bot_users WHERE username='completion_booster')), 12.50::numeric, 'retry leaves wallet balance unchanged');
SELECT is((SELECT count(*)::integer FROM private.wallet_ledger_entries WHERE event_type='booster_earning' AND reference_id='40000000-0000-4000-8000-000000000001'), 1, 'retry leaves one earning ledger entry');

SELECT throws_ok(
  $$UPDATE private.wallet_ledger_entries SET amount=99 WHERE id=(SELECT id FROM private.wallet_ledger_entries WHERE event_type='booster_earning' AND reference_id='40000000-0000-4000-8000-000000000001')$$,
  '55000',
  'wallet ledger entries are append-only',
  'financial ledger cannot be updated'
);

SELECT * FROM finish();
ROLLBACK;
