-- Shared order creation pricing, package identity, referral snapshots and Telegram idempotency.
BEGIN;
SELECT plan(29);

DO $$
BEGIN
  INSERT INTO auth.users (
    id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) VALUES
    ('43000000-0000-4000-8000-000000000001', 'authenticated', 'authenticated', 'order-create-client@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    ('43000000-0000-4000-8000-000000000002', 'authenticated', 'authenticated', 'order-create-referrer@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    ('43000000-0000-4000-8000-000000000003', 'authenticated', 'authenticated', 'order-create-booster@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

  INSERT INTO public.user_roles (user_id, role)
  VALUES ('43000000-0000-4000-8000-000000000002', 'marketer'::public.app_role)
  ON CONFLICT (user_id, role) DO NOTHING;
  DELETE FROM public.user_roles
  WHERE user_id = '43000000-0000-4000-8000-000000000003'
    AND role = 'client'::public.app_role;
  INSERT INTO public.user_roles (user_id, role)
  VALUES ('43000000-0000-4000-8000-000000000003', 'booster'::public.app_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.bot_users (id, telegram_id, first_name, user_type, linked_auth_user_id) VALUES
    ('43100000-0000-4000-8000-000000000001', 930000001, 'Order Creator', 'client', '43000000-0000-4000-8000-000000000001'),
    ('43100000-0000-4000-8000-000000000002', 930000002, 'Order Referrer', 'marketer', '43000000-0000-4000-8000-000000000002'),
    ('43100000-0000-4000-8000-000000000003', 930000003, 'Unlinked Telegram', 'client', NULL);

  INSERT INTO public.games (id, name, is_active)
  VALUES ('43200000-0000-4000-8000-000000000001', 'Unified Order Game', true);

  INSERT INTO public.payment_methods (id, name, name_ar, details, is_active)
  VALUES ('43600000-0000-4000-8000-000000000001', 'Test Transfer', 'تحويل تجريبي', '{"account_number":"TEST-ACCOUNT"}'::jsonb, true);

  INSERT INTO public.services (
    id, game_id, name, pricing_type, base_price, min_price,
    commission_rate, difficulty_multiplier, is_active
  ) VALUES (
    '43300000-0000-4000-8000-000000000001',
    '43200000-0000-4000-8000-000000000001',
    'Unified Per-Unit Service',
    'perUnit',
    100,
    0,
    20,
    1,
    true
  );

  INSERT INTO public.discount_tiers (id, name, min_quantity, max_quantity, discount_percentage, is_active, sort_order)
  VALUES ('43400000-0000-4000-8000-000000000001', 'Order quantity 5', 5, 5, 10, true, 999999);

  INSERT INTO public.referral_codes (bot_user_id, code, commission_rate, is_active)
  VALUES ('43100000-0000-4000-8000-000000000002', 'ORDERREF5', 5, true);

  INSERT INTO public.referrals (referrer_bot_user_id, referred_bot_user_id)
  VALUES ('43100000-0000-4000-8000-000000000002', '43100000-0000-4000-8000-000000000001');
END;
$$;

SELECT throws_ok(
  $$INSERT INTO public.referral_codes (bot_user_id, code, commission_rate, is_active)
    VALUES ('43100000-0000-4000-8000-000000000003', 'UNAPPROVED1', 5, true)$$,
  'P0001',
  NULL,
  'unlinked or unapproved Telegram user cannot activate a referral code'
);
SELECT ok(
  has_function_privilege('service_role', 'public.create_order_from_bot(uuid,uuid,numeric,jsonb,text,uuid,text,uuid)', 'EXECUTE'),
  'trusted Telegram service role can call the canonical order creation wrapper'
);
SELECT ok(
  NOT has_function_privilege('authenticated', 'public.create_order_from_bot(uuid,uuid,numeric,jsonb,text,uuid,text,uuid)', 'EXECUTE'),
  'browser-authenticated users cannot impersonate Telegram order creation'
);
SELECT ok(
  NOT has_function_privilege('anon', 'public.create_order_from_bot(uuid,uuid,numeric,jsonb,text,uuid,text,uuid)', 'EXECUTE'),
  'anonymous users cannot call the Telegram order creation wrapper'
);
SELECT ok(
  NOT has_function_privilege('anon', 'public.create_order(uuid,numeric,jsonb,text,uuid,text,text,text,uuid)', 'EXECUTE'),
  'anonymous users cannot create disconnected guest orders'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '43000000-0000-4000-8000-000000000003', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
SELECT throws_ok(
  $$SELECT public.create_order(
    '43300000-0000-4000-8000-000000000001',
    5,
    '[]'::jsonb,
    NULL,
    '43600000-0000-4000-8000-000000000001',
    NULL,
    NULL,
    NULL,
    '43500000-0000-4000-8000-000000000004'
  )$$,
  'P0001',
  NULL,
  'booster-only accounts cannot create client orders without the client role'
);
RESET ROLE;

SET LOCAL ROLE service_role;
SELECT set_config('request.jwt.claim.role', 'service_role', true);
SELECT throws_ok(
  $$SELECT public.create_order_from_bot(
    '43100000-0000-4000-8000-000000000003',
    '43300000-0000-4000-8000-000000000001',
    5,
    '[]'::jsonb,
    NULL,
    NULL,
    NULL,
    '43500000-0000-4000-8000-000000000003'
  )$$,
  'P0001',
  NULL,
  'unlinked Telegram-only user cannot create a website order'
);
SELECT throws_ok(
  $$SELECT public.create_order_from_bot(
    '43100000-0000-4000-8000-000000000001',
    '43300000-0000-4000-8000-000000000001',
    5,
    '[]'::jsonb,
    NULL,
    NULL,
    NULL,
    '43500000-0000-4000-8000-000000000002'
  )$$,
  'P0001',
  NULL,
  'linked Telegram user cannot create an order without a payment method'
);
SELECT lives_ok(
  $$SELECT public.create_order_from_bot(
    '43100000-0000-4000-8000-000000000001',
    '43300000-0000-4000-8000-000000000001',
    5,
    '[]'::jsonb,
    NULL,
    '43600000-0000-4000-8000-000000000001',
    NULL,
    '43500000-0000-4000-8000-000000000001'
  )$$,
  'Telegram order is created through the shared server-side order function'
);
SELECT is(
  (SELECT o.status FROM public.orders o JOIN public.order_request_idempotency i ON i.order_id = o.id WHERE i.request_id = '43500000-0000-4000-8000-000000000001'),
  'pending_payment',
  'Telegram-created order remains hidden in pending_payment'
);
SELECT is(
  (SELECT o.payment_method_id FROM public.orders o JOIN public.order_request_idempotency i ON i.order_id = o.id WHERE i.request_id = '43500000-0000-4000-8000-000000000001'),
  '43600000-0000-4000-8000-000000000001'::uuid,
  'the selected payment method is snapshotted on the shared order'
);
SELECT is(
  (SELECT o.quantity_discount_percentage FROM public.orders o JOIN public.order_request_idempotency i ON i.order_id = o.id WHERE i.request_id = '43500000-0000-4000-8000-000000000001'),
  10::numeric,
  'quantity discount percentage is calculated by the database'
);
SELECT is(
  (SELECT o.quantity_discount_amount FROM public.orders o JOIN public.order_request_idempotency i ON i.order_id = o.id WHERE i.request_id = '43500000-0000-4000-8000-000000000001'),
  50::numeric,
  'quantity discount amount is snapshotted'
);
SELECT is(
  (SELECT o.final_price FROM public.orders o JOIN public.order_request_idempotency i ON i.order_id = o.id WHERE i.request_id = '43500000-0000-4000-8000-000000000001'),
  450::numeric,
  'server-side price includes quantity discount before coupon discount'
);
SELECT is(
  (SELECT o.commission_amount FROM public.orders o JOIN public.order_request_idempotency i ON i.order_id = o.id WHERE i.request_id = '43500000-0000-4000-8000-000000000001'),
  90::numeric,
  'platform commission is calculated from final customer price'
);
SELECT is(
  (SELECT o.booster_profit FROM public.orders o JOIN public.order_request_idempotency i ON i.order_id = o.id WHERE i.request_id = '43500000-0000-4000-8000-000000000001'),
  360::numeric,
  'booster profit is snapshotted without being reduced by marketer commission'
);
SELECT is(
  (SELECT o.referral_commission_rate FROM public.orders o JOIN public.order_request_idempotency i ON i.order_id = o.id WHERE i.request_id = '43500000-0000-4000-8000-000000000001'),
  5::numeric,
  'referral commission rate is snapshotted at order creation'
);
SELECT is(
  (SELECT o.referral_commission_amount FROM public.orders o JOIN public.order_request_idempotency i ON i.order_id = o.id WHERE i.request_id = '43500000-0000-4000-8000-000000000001'),
  22.5::numeric,
  'referral commission is capped by the platform commission and snapshotted'
);
SELECT is(
  (SELECT p.service_id FROM public.packages p JOIN public.orders o ON o.package_id = p.id JOIN public.order_request_idempotency i ON i.order_id = o.id WHERE i.request_id = '43500000-0000-4000-8000-000000000001'),
  '43300000-0000-4000-8000-000000000001'::uuid,
  'order package is mapped to the exact service rather than the first package in the game'
);
SELECT is(
  (public.create_order_from_bot(
    '43100000-0000-4000-8000-000000000001',
    '43300000-0000-4000-8000-000000000001',
    5,
    '[]'::jsonb,
    NULL,
    '43600000-0000-4000-8000-000000000001',
    NULL,
    '43500000-0000-4000-8000-000000000001'
  )->>'replayed')::boolean,
  true,
  'retry with the same request id returns the original order'
);
SELECT is(
  (SELECT count(*)::integer FROM public.orders o JOIN public.order_request_idempotency i ON i.order_id = o.id WHERE i.request_id = '43500000-0000-4000-8000-000000000001'),
  1,
  'idempotent retry does not create a duplicate order'
);
SELECT is(
  (SELECT count(*)::integer FROM public.referral_earnings WHERE order_id = (SELECT order_id FROM public.order_request_idempotency WHERE request_id = '43500000-0000-4000-8000-000000000001')),
  0,
  'referral earnings are not made payable before order completion'
);
RESET ROLE;

SELECT set_config(
  'test.order_id',
  (SELECT order_id::text FROM public.order_request_idempotency WHERE request_id = '43500000-0000-4000-8000-000000000001'),
  true
);

UPDATE public.orders
SET status = 'delivered'
WHERE id = (
  SELECT order_id FROM public.order_request_idempotency
  WHERE request_id = '43500000-0000-4000-8000-000000000001'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '43000000-0000-4000-8000-000000000001', true);
SELECT set_config('request.jwt.claim.role', 'authenticated', true);
SELECT lives_ok(
  'SELECT public.confirm_order_receipt(current_setting(''test.order_id'')::uuid)',
  'client completion records the order as completed'
);
RESET ROLE;

SELECT is(
  (SELECT amount FROM public.referral_earnings WHERE order_id = (SELECT order_id FROM public.order_request_idempotency WHERE request_id = '43500000-0000-4000-8000-000000000001')),
  22.5::numeric,
  'referral earnings are recorded from the snapshotted amount only after completion'
);
SELECT is(
  (SELECT count(*)::integer FROM public.referral_earnings WHERE order_id = (SELECT order_id FROM public.order_request_idempotency WHERE request_id = '43500000-0000-4000-8000-000000000001')),
  1,
  'one completed order creates exactly one referral earning'
);

UPDATE public.bot_users
SET is_blocked = true
WHERE id = '43100000-0000-4000-8000-000000000002';
SELECT is(
  (SELECT is_active FROM public.referral_codes WHERE bot_user_id = '43100000-0000-4000-8000-000000000002'),
  false,
  'blocking a marketer automatically deactivates the referral code'
);
SELECT throws_ok(
  $q$UPDATE public.referral_codes
    SET is_active = true
    WHERE bot_user_id = '43100000-0000-4000-8000-000000000002'$q$,
  'P0001',
  'approved_linked_marketer_required',
  'a blocked marketer cannot reactivate a referral code'
);
UPDATE public.bot_users
SET is_blocked = false
WHERE id = '43100000-0000-4000-8000-000000000002';
SELECT is(
  (SELECT is_active FROM public.referral_codes WHERE bot_user_id = '43100000-0000-4000-8000-000000000002'),
  false,
  'unblocking a marketer does not silently reactivate their referral code'
);

DELETE FROM public.user_roles
WHERE user_id = '43000000-0000-4000-8000-000000000002'
  AND role = 'marketer'::public.app_role;
SELECT is(
  (SELECT is_active FROM public.referral_codes WHERE bot_user_id = '43100000-0000-4000-8000-000000000002'),
  false,
  'revoking marketer role automatically deactivates referral code'
);

SELECT * FROM finish();
ROLLBACK;
