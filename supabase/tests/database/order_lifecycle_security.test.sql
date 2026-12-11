-- Order lifecycle authorization and transition regression tests.
BEGIN;
SELECT plan(29);

DO $$
BEGIN
  INSERT INTO auth.users (
    id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) VALUES
    ('42000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'order-admin@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    ('42000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'order-client@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    ('42000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'order-booster@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    ('42000000-0000-4000-8000-000000000004', 'authenticated', 'authenticated', 'order-unverified@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    ('42000000-0000-4000-8000-000000000005', 'authenticated', 'authenticated', 'order-other-client@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

  INSERT INTO public.user_roles (user_id, role) VALUES
    ('42000000-0000-4000-8000-000000000001', 'admin'::public.app_role),
    ('42000000-0000-4000-8000-000000000002', 'client'::public.app_role),
    ('42000000-0000-4000-8000-000000000003', 'booster'::public.app_role),
    ('42000000-0000-4000-8000-000000000004', 'booster'::public.app_role),
    ('42000000-0000-4000-8000-000000000005', 'client'::public.app_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.bot_users (id, telegram_id, first_name, user_type, linked_auth_user_id) VALUES
    ('42100000-0000-4000-8000-000000000001', 920000001, 'Order Admin', 'client', '42000000-0000-4000-8000-000000000001'),
    ('42100000-0000-4000-8000-000000000002', 920000002, 'Order Client', 'client', '42000000-0000-4000-8000-000000000002'),
    ('42100000-0000-4000-8000-000000000003', 920000003, 'Order Booster', 'booster', '42000000-0000-4000-8000-000000000003'),
    ('42100000-0000-4000-8000-000000000004', 920000004, 'Unverified Booster', 'booster', '42000000-0000-4000-8000-000000000004'),
    ('42100000-0000-4000-8000-000000000005', 920000005, 'Other Client', 'client', '42000000-0000-4000-8000-000000000005');

  INSERT INTO public.games (id, name, is_active)
  VALUES ('42200000-0000-4000-8000-000000000001', 'Order Test Game', true);

  INSERT INTO public.packages (id, game_id, name, price, is_active)
  VALUES ('42300000-0000-4000-8000-000000000001', '42200000-0000-4000-8000-000000000001', 'Order Test Package', 100, true);

  INSERT INTO public.kyc_verifications (bot_user_id, full_name, status)
  VALUES ('42100000-0000-4000-8000-000000000003', 'Verified Booster', 'approved');

  INSERT INTO public.booster_games (bot_user_id, game_id) VALUES
    ('42100000-0000-4000-8000-000000000003', '42200000-0000-4000-8000-000000000001'),
    ('42100000-0000-4000-8000-000000000004', '42200000-0000-4000-8000-000000000001');

  INSERT INTO public.orders (
    id, bot_user_id, package_id, status, final_price, booster_profit, payment_proof_url
  ) VALUES
    ('42400000-0000-4000-8000-000000000001', '42100000-0000-4000-8000-000000000002', '42300000-0000-4000-8000-000000000001', 'pending_payment', 100, 80, NULL),
    ('42400000-0000-4000-8000-000000000002', '42100000-0000-4000-8000-000000000002', '42300000-0000-4000-8000-000000000001', 'pending_payment', 100, 80, '42400000-0000-4000-8000-000000000002/proof.jpg'),
    ('42400000-0000-4000-8000-000000000003', '42100000-0000-4000-8000-000000000002', '42300000-0000-4000-8000-000000000001', 'new', 100, 80, '42400000-0000-4000-8000-000000000003/proof.jpg'),
    ('42400000-0000-4000-8000-000000000004', '42100000-0000-4000-8000-000000000002', '42300000-0000-4000-8000-000000000001', 'new', 100, 80, '42400000-0000-4000-8000-000000000004/proof.jpg'),
    ('42400000-0000-4000-8000-000000000005', '42100000-0000-4000-8000-000000000002', '42300000-0000-4000-8000-000000000001', 'pending_payment', 100, 80, NULL),
    ('42400000-0000-4000-8000-000000000006', '42100000-0000-4000-8000-000000000002', '42300000-0000-4000-8000-000000000001', 'delivered', 100, 80, '42400000-0000-4000-8000-000000000006/proof.jpg'),
    ('42400000-0000-4000-8000-000000000007', '42100000-0000-4000-8000-000000000005', '42300000-0000-4000-8000-000000000001', 'pending_payment', 100, 80, NULL),
    ('42400000-0000-4000-8000-000000000008', '42100000-0000-4000-8000-000000000002', '42300000-0000-4000-8000-000000000001', 'new', 100, 80, NULL);

  -- Trusted fixture setup: these direct assignments are not application workflows.
  PERFORM set_config('app.order_completion_rpc', 'on', true);
  UPDATE public.orders
  SET assigned_booster_id = '42100000-0000-4000-8000-000000000003'
  WHERE id = '42400000-0000-4000-8000-000000000006';

  -- Simulate a legacy/misassigned row: a client profile must not read booster work.
  UPDATE public.orders
  SET assigned_booster_id = '42100000-0000-4000-8000-000000000002'
  WHERE id = '42400000-0000-4000-8000-000000000008';
  PERFORM set_config('app.order_completion_rpc', 'off', true);
END;
$$;

INSERT INTO storage.objects (bucket_id, name, owner, owner_id, metadata)
VALUES
  ('payment-proofs', '42400000-0000-4000-8000-000000000002/proof.jpg', '42000000-0000-4000-8000-000000000002', '42000000-0000-4000-8000-000000000002', '{"mimetype":"image/jpeg","size":1024}'::jsonb),
  ('payment-proofs', '42400000-0000-4000-8000-000000000003/proof.jpg', '42000000-0000-4000-8000-000000000002', '42000000-0000-4000-8000-000000000002', '{"mimetype":"image/jpeg","size":1024}'::jsonb),
  ('payment-proofs', '42400000-0000-4000-8000-000000000004/proof.jpg', '42000000-0000-4000-8000-000000000002', '42000000-0000-4000-8000-000000000002', '{"mimetype":"image/jpeg","size":1024}'::jsonb),
  ('payment-proofs', '42400000-0000-4000-8000-000000000006/proof.jpg', '42000000-0000-4000-8000-000000000002', '42000000-0000-4000-8000-000000000002', '{"mimetype":"image/jpeg","size":1024}'::jsonb);

SELECT ok(NOT has_table_privilege('authenticated', 'public.orders', 'INSERT'), 'authenticated users cannot insert orders directly');
SELECT ok(NOT has_table_privilege('authenticated', 'public.orders', 'UPDATE'), 'authenticated users cannot update order rows directly');
SELECT ok(NOT has_table_privilege('authenticated', 'public.orders', 'DELETE'), 'authenticated users cannot delete orders directly');
SELECT ok(NOT has_table_privilege('anon', 'public.orders', 'INSERT'), 'anonymous users cannot insert orders directly');
SELECT ok(has_function_privilege('authenticated', 'public.confirm_order_payment(uuid,uuid)', 'EXECUTE'), 'authenticated admin can call payment confirmation RPC');
SELECT ok(NOT has_function_privilege('anon', 'public.confirm_order_payment(uuid,uuid)', 'EXECUTE'), 'anonymous users cannot call payment confirmation RPC');

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '42000000-0000-4000-8000-000000000002', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
SELECT is(
  (SELECT count(*)::integer FROM public.get_booster_assigned_orders() WHERE id = '42400000-0000-4000-8000-000000000008'),
  0,
  'client role cannot read orders assigned to a client profile'
);
SELECT lives_ok(
  'INSERT INTO storage.objects (bucket_id, name, owner, owner_id, metadata)
    VALUES (''payment-proofs'', ''42400000-0000-4000-8000-000000000005/proof.png'',
      ''42000000-0000-4000-8000-000000000002'', ''42000000-0000-4000-8000-000000000002'',
      ''{"mimetype":"image/png","size":1024}''::jsonb)',
  'client can upload proof only into their own pending order folder'
);
SELECT throws_ok(
  'INSERT INTO storage.objects (bucket_id, name, owner, owner_id, metadata)
    VALUES (''payment-proofs'', ''42400000-0000-4000-8000-000000000007/proof.png'',
      ''42000000-0000-4000-8000-000000000002'', ''42000000-0000-4000-8000-000000000002'',
      ''{"mimetype":"image/png","size":1024}''::jsonb)',
  '42501',
  NULL,
  'client cannot upload proof into another customers order folder'
);
SELECT lives_ok(
  $$SELECT public.submit_order_payment_proof('42400000-0000-4000-8000-000000000005', '42400000-0000-4000-8000-000000000005/proof.png')$$,
  'client can attach the uploaded proof through the ownership-checked RPC'
);
SELECT is(
  (SELECT status FROM public.orders WHERE id = '42400000-0000-4000-8000-000000000005'),
  'pending_payment',
  'proof submission does not publish the order to boosters'
);
SELECT throws_ok(
  $$SELECT public.confirm_order_payment('42400000-0000-4000-8000-000000000002')$$,
  '42501',
  NULL,
  'client cannot confirm their own payment'
);
SELECT throws_ok(
  $$SELECT public.cancel_unpaid_order('42400000-0000-4000-8000-000000000002', 'cancel after proof')$$,
  '42501',
  NULL,
  'client cannot cancel orders directly'
);
SELECT throws_ok(
  $$SELECT public.cancel_unpaid_order('42400000-0000-4000-8000-000000000001', 'customer cancelled before payment')$$,
  '42501',
  NULL,
  'client cancellation requires an admin-reviewed workflow'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '42000000-0000-4000-8000-000000000001', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
SELECT throws_ok(
  $$SELECT public.cancel_unpaid_order('42400000-0000-4000-8000-000000000002', 'proof already submitted')$$,
  'P0001',
  NULL,
  'admin cannot cancel an order after payment proof is submitted'
);
SELECT lives_ok(
  $$SELECT public.cancel_unpaid_order('42400000-0000-4000-8000-000000000001', 'verified no payment was received')$$,
  'admin can cancel only an unpaid order after review'
);
SELECT lives_ok(
  $$SELECT public.confirm_order_payment('42400000-0000-4000-8000-000000000002')$$,
  'admin can confirm payment after proof is submitted'
);
SELECT is(
  (SELECT status FROM public.orders WHERE id = '42400000-0000-4000-8000-000000000002'),
  'new',
  'only admin payment confirmation publishes an order'
);
SELECT is(
  (public.confirm_order_payment('42400000-0000-4000-8000-000000000002')->>'already_processed')::boolean,
  true,
  'payment confirmation is idempotent'
);
SELECT lives_ok(
  $$SELECT public.admin_assign_order_booster('42400000-0000-4000-8000-000000000003', '42100000-0000-4000-8000-000000000003')$$,
  'admin can assign an eligible verified booster'
);
SELECT is(
  (SELECT status FROM public.orders WHERE id = '42400000-0000-4000-8000-000000000003'),
  'new',
  'assignment does not start work automatically'
);
SELECT throws_ok(
  $$SELECT public.admin_assign_order_booster('42400000-0000-4000-8000-000000000004', '42100000-0000-4000-8000-000000000004')$$,
  'P0001',
  NULL,
  'unverified booster cannot be assigned'
);
RESET ROLE;

SET LOCAL ROLE service_role;
SELECT set_config('request.jwt.claim.role', 'service_role', true);
SELECT lives_ok(
  $$SELECT public.confirm_order_payment('42400000-0000-4000-8000-000000000005', '42100000-0000-4000-8000-000000000001')$$,
  'Telegram service role can confirm payment using the linked admin bot identity'
);
SELECT is(
  (SELECT status FROM public.orders WHERE id = '42400000-0000-4000-8000-000000000005'),
  'new',
  'Telegram admin confirmation uses the same canonical payment transition'
);
RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '42000000-0000-4000-8000-000000000003', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
SELECT lives_ok(
  $$SELECT public.start_assigned_order('42400000-0000-4000-8000-000000000003')$$,
  'assigned booster can start the order'
);
SELECT is(
  (SELECT status FROM public.get_booster_assigned_orders() WHERE id = '42400000-0000-4000-8000-000000000003'),
  'in_progress',
  'start action transitions the assigned order to in_progress'
);
SELECT lives_ok(
  $$SELECT public.update_order_note('42400000-0000-4000-8000-000000000003', 'Work started and checkpoint recorded')$$,
  'assigned booster can update the order note through RPC'
);
SELECT lives_ok(
  $$SELECT public.mark_order_delivered('42400000-0000-4000-8000-000000000003')$$,
  'assigned booster can mark the order delivered'
);
SELECT set_config('request.jwt.claim.sub', '42000000-0000-4000-8000-000000000002', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
SELECT throws_ok(
  'SELECT public.confirm_order_receipt(''42400000-0000-4000-8000-000000000006'')',
  'P0001',
  NULL,
  'client cannot complete an order with unsettled booster earnings'
);
RESET ROLE;

SELECT * FROM finish();
ROLLBACK;
