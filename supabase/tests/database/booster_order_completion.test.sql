-- Atomic order completion and booster earning regression tests.
-- Run only on a disposable local Supabase database.

BEGIN;
SELECT plan(24);

DO $$
DECLARE
  v_client uuid := '30000000-0000-4000-8000-000000000001';
  v_other_client uuid := '30000000-0000-4000-8000-000000000002';
  v_client_bot uuid := '31000000-0000-4000-8000-000000000001';
  v_other_client_bot uuid := '31000000-0000-4000-8000-000000000002';
  v_booster_auth uuid := '30000000-0000-4000-8000-000000000003';
  v_admin uuid := '30000000-0000-4000-8000-000000000004';
  v_booster uuid := '30000000-0000-4000-8000-000000000005';
  v_game uuid;
  v_package uuid;
  v_order uuid := '40000000-0000-4000-8000-000000000001';
  v_unstarted_order uuid := '40000000-0000-4000-8000-000000000002';
  v_service_order uuid := '40000000-0000-4000-8000-000000000003';
BEGIN
  INSERT INTO auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    (v_client, 'authenticated', 'authenticated', 'completion-client@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_other_client, 'authenticated', 'authenticated', 'completion-other@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_booster_auth, 'authenticated', 'authenticated', 'completion-booster@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_admin, 'authenticated', 'authenticated', 'completion-admin@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

  INSERT INTO public.user_roles (user_id, role)
  VALUES (v_admin, 'admin'::public.app_role)
  ON CONFLICT (user_id, role) DO NOTHING;
  INSERT INTO public.admin_access (user_id, access_level, permissions, is_active)
  VALUES (v_admin, 'limited_admin', '{"orders":true}'::jsonb, true);

  INSERT INTO public.bot_users (id, telegram_id, username, first_name, user_type, linked_auth_user_id)
  VALUES
    (v_client_bot, 930000001, 'completion_client', 'Completion Client', 'client', v_client),
    (v_other_client_bot, 930000002, 'completion_other', 'Other Client', 'client', v_other_client);

  INSERT INTO public.bot_users (telegram_id, username, first_name, user_type, linked_auth_user_id)
  VALUES (930000003, 'completion_booster', 'Completion Booster', 'booster', v_booster_auth)
  RETURNING id INTO v_booster;

  INSERT INTO public.games (name) VALUES ('Completion Test Game') RETURNING id INTO v_game;
  INSERT INTO public.packages (game_id, name, price) VALUES (v_game, 'Completion Test Package', 50) RETURNING id INTO v_package;

  INSERT INTO public.orders (
    id, bot_user_id, package_id, assigned_booster_id, status, booster_profit
  )
  SELECT v_order, id, v_package, v_booster, 'delivered', 12.50
  FROM public.bot_users WHERE linked_auth_user_id = v_client;

  INSERT INTO public.orders (
    id, bot_user_id, package_id, assigned_booster_id, status, booster_profit
  )
  SELECT v_unstarted_order, id, v_package, NULL, 'new', 5
  FROM public.bot_users WHERE linked_auth_user_id = v_client;

  INSERT INTO public.orders (
    id, bot_user_id, package_id, assigned_booster_id, status, booster_profit
  )
  SELECT v_service_order, id, v_package, v_booster, 'delivered', 7.25
  FROM public.bot_users WHERE linked_auth_user_id = v_other_client;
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
SELECT set_config('request.jwt.claim.sub', '30000000-0000-4000-8000-000000000003', true);
SELECT set_config('app.order_completion_rpc', 'on', true);
SELECT lives_ok(
  'UPDATE public.orders SET status=''completed'' WHERE id=''40000000-0000-4000-8000-000000000001''',
  'authenticated role cannot use the internal completion GUC to bypass row security'
);
SELECT set_config('app.order_completion_rpc', 'off', true);
RESET ROLE;
SELECT is(
  (SELECT status FROM public.orders WHERE id='40000000-0000-4000-8000-000000000001'),
  'delivered',
  'spoofed completion setting leaves the order unchanged'
);

SET LOCAL ROLE postgres;
SELECT set_config('request.jwt.claim.sub', '30000000-0000-4000-8000-000000000003', true);
SELECT throws_ok(
  $$UPDATE public.orders SET status='delivered' WHERE id='40000000-0000-4000-8000-000000000002'$$,
  '42501',
  'Order transition is not permitted for this user',
  'booster cannot bypass delivery verification'
);
SELECT throws_ok(
  $$UPDATE public.orders SET booster_profit=999 WHERE id='40000000-0000-4000-8000-000000000002'$$,
  '42501',
  'Order transition is not permitted for this user',
  'booster cannot alter financial fields on an order'
);
SELECT throws_ok(
  $$UPDATE public.orders SET status='completed' WHERE id='40000000-0000-4000-8000-000000000002'$$,
  '42501',
  'Order transition is not permitted for this user',
  'booster cannot complete an order directly'
);
SELECT lives_ok(
  $$UPDATE public.orders
    SET assigned_booster_id=(SELECT id FROM public.bot_users WHERE username='completion_booster'),
        status='in_progress'
    WHERE id='40000000-0000-4000-8000-000000000002'$$,
  'booster can atomically claim an unassigned new order and start it'
);
RESET ROLE;

SET LOCAL ROLE postgres;
SELECT set_config('request.jwt.claim.sub', '30000000-0000-4000-8000-000000000001', true);
SELECT throws_ok(
  $$UPDATE public.orders SET status='completed' WHERE id='40000000-0000-4000-8000-000000000001'$$,
  '42501',
  'Order transition is not permitted for this user',
  'client cannot mark their own order completed without settlement'
);
RESET ROLE;

SET LOCAL ROLE postgres;
SELECT set_config('request.jwt.claim.sub', '30000000-0000-4000-8000-000000000004', true);
SELECT throws_ok(
  $$UPDATE public.orders SET status='completed' WHERE id='40000000-0000-4000-8000-000000000001'$$,
  '42501',
  'Delivery and completion must use their verified workflows',
  'admin cannot bypass atomic completion'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '30000000-0000-4000-8000-000000000002', true);
SELECT throws_ok(
  $$SELECT public.confirm_order_completion(
    '40000000-0000-4000-8000-000000000001',
    '50000000-0000-4000-8000-000000000001',
    '31000000-0000-4000-8000-000000000001'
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
SELECT is((SELECT count(*)::integer FROM private.wallet_ledger_entries WHERE event_type='booster_earning' AND order_id='40000000-0000-4000-8000-000000000001'), 1, 'one unified ledger entry is written per order');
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
SELECT is((SELECT count(*)::integer FROM private.wallet_ledger_entries WHERE event_type='booster_earning' AND order_id='40000000-0000-4000-8000-000000000001'), 1, 'retry leaves one earning ledger entry');

SELECT throws_ok(
  $$UPDATE private.wallet_ledger_entries SET amount=99 WHERE id=(SELECT id FROM private.wallet_ledger_entries WHERE event_type='booster_earning' AND order_id='40000000-0000-4000-8000-000000000001')$$,
  '55000',
  'wallet ledger entries are append-only',
  'financial ledger cannot be updated'
);

SET LOCAL ROLE service_role;
SELECT set_config('request.jwt.claim.role', 'service_role', true);
SELECT set_config('request.jwt.claim.sub', '', true);
SELECT is(
  public.confirm_order_completion(
    '40000000-0000-4000-8000-000000000003',
    '50000000-0000-4000-8000-000000000003',
    '31000000-0000-4000-8000-000000000002'
  )->>'status',
  'completed',
  'trusted Telegram service role can confirm only the matching client order'
);
RESET ROLE;
SELECT is(
  (SELECT balance FROM public.wallets WHERE bot_user_id=(SELECT id FROM public.bot_users WHERE username='completion_booster')),
  19.75::numeric,
  'service-role confirmation settles the second order through the same ledger'
);

SELECT * FROM finish();
ROLLBACK;
