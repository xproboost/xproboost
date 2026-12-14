-- Employee access must be limited to explicitly assigned orders and support rooms.
-- Run only against the disposable local Supabase database.
BEGIN;
SELECT plan(26);

DO $$
DECLARE
  v_super uuid := '62420000-0000-4000-8000-000000000001';
  v_orders_admin uuid := '62420000-0000-4000-8000-000000000002';
  v_dashboard_admin uuid := '62420000-0000-4000-8000-000000000003';
  v_employee_a uuid := '62420000-0000-4000-8000-000000000004';
  v_employee_b uuid := '62420000-0000-4000-8000-000000000005';
  v_client uuid := '62420000-0000-4000-8000-000000000006';
  v_game uuid := '62421000-0000-4000-8000-000000000001';
  v_package uuid := '62422000-0000-4000-8000-000000000001';
  v_bot_user uuid := '62423000-0000-4000-8000-000000000001';
  v_booster_bot_user uuid := '62423000-0000-4000-8000-000000000002';
  v_order_a uuid := '62424000-0000-4000-8000-000000000001';
  v_order_b uuid := '62424000-0000-4000-8000-000000000002';
  v_room_a uuid := '62425000-0000-4000-8000-000000000001';
  v_room_b uuid := '62425000-0000-4000-8000-000000000002';
BEGIN
  INSERT INTO auth.users (
    id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) VALUES
    (v_super, 'authenticated', 'authenticated', 'employee-test-super@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_orders_admin, 'authenticated', 'authenticated', 'employee-test-orders@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_dashboard_admin, 'authenticated', 'authenticated', 'employee-test-dashboard@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_employee_a, 'authenticated', 'authenticated', 'employee-test-a@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_employee_b, 'authenticated', 'authenticated', 'employee-test-b@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now()),
    (v_client, 'authenticated', 'authenticated', 'employee-test-client@example.invalid', '', now(), '{}'::jsonb, '{}'::jsonb, now(), now());

  INSERT INTO public.admin_access(user_id, access_level, permissions, is_active)
  VALUES
    (v_super, 'super_admin', '{}'::jsonb, true),
    (v_orders_admin, 'limited_admin', '{"orders":true}'::jsonb, true),
    (v_dashboard_admin, 'limited_admin', '{"dashboard":true}'::jsonb, true);

  -- Auth triggers create default client roles. Replace them with the exact fixture roles.
  DELETE FROM public.user_roles
  WHERE user_id IN (v_super, v_orders_admin, v_dashboard_admin, v_employee_a, v_employee_b, v_client);

  INSERT INTO public.user_roles(id, user_id, role)
  VALUES
    ('62426000-0000-4000-8000-000000000001', v_super, 'admin'),
    ('62426000-0000-4000-8000-000000000002', v_orders_admin, 'admin'),
    ('62426000-0000-4000-8000-000000000003', v_dashboard_admin, 'admin'),
    ('62426000-0000-4000-8000-000000000004', v_employee_a, 'employee'),
    ('62426000-0000-4000-8000-000000000005', v_employee_b, 'employee'),
    ('62426000-0000-4000-8000-000000000006', v_client, 'client');

  INSERT INTO public.bot_users(id, linked_auth_user_id, user_type, username)
  VALUES
    (v_bot_user, v_client, 'client', 'employee-isolation-client'),
    (v_booster_bot_user, NULL, 'booster', 'employee-isolation-booster');

  INSERT INTO public.games(id, name)
  VALUES (v_game, 'Employee Isolation Test Game');

  INSERT INTO public.packages(id, game_id, name, price)
  VALUES (v_package, v_game, 'Employee Isolation Test Package', 10);

  INSERT INTO public.orders(id, bot_user_id, package_id, assigned_employee_id)
  VALUES
    (v_order_a, v_bot_user, v_package, v_employee_a),
    (v_order_b, v_bot_user, v_package, v_employee_b);

  INSERT INTO public.chat_rooms(id, title, order_id, client_user_id, assigned_user_id)
  VALUES
    (v_room_a, 'Employee A assigned room', v_order_a, v_client, v_employee_a),
    (v_room_b, 'Employee B assigned room', v_order_b, v_client, v_employee_b);

  INSERT INTO public.chat_messages(id, room_id, sender_user_id, message)
  VALUES
    ('62427000-0000-4000-8000-000000000001', v_room_a, v_client, 'Message for employee A'),
    ('62427000-0000-4000-8000-000000000002', v_room_b, v_client, 'Message for employee B');
END;
$$;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '62420000-0000-4000-8000-000000000004', true);

SELECT is((SELECT count(*)::integer FROM public.orders), 1, 'Employee sees only the order assigned to them');
SELECT is((SELECT count(*)::integer FROM public.chat_rooms), 1, 'Employee sees only their assigned support room');
SELECT is((SELECT count(*)::integer FROM public.chat_messages), 1, 'Employee sees messages only in their assigned room');
SELECT lives_ok(
  $q$INSERT INTO public.chat_messages(room_id, sender_user_id, message)
    VALUES ('62425000-0000-4000-8000-000000000001', '62420000-0000-4000-8000-000000000004', 'Assigned-room reply')$q$,
  'Employee can reply in an assigned room'
);
SELECT throws_ok(
  $q$INSERT INTO public.chat_messages(room_id, sender_user_id, message)
    VALUES ('62425000-0000-4000-8000-000000000002', '62420000-0000-4000-8000-000000000004', 'Cross-room reply')$q$,
  '42501',
  NULL,
  'Employee cannot send messages to another employee room'
);
SELECT throws_ok(
  $q$UPDATE public.orders SET assigned_employee_id = '62420000-0000-4000-8000-000000000005'
    WHERE id = '62424000-0000-4000-8000-000000000001'$q$,
  '42501',
  NULL,
  'Employee cannot reassign an order through direct table updates'
);
SELECT lives_ok(
  $q$UPDATE public.orders SET status = 'in_progress'
    WHERE id = '62424000-0000-4000-8000-000000000001'$q$,
  'Employee status update attempt is safely filtered by RLS'
);

SELECT set_config('request.jwt.claim.sub', '62420000-0000-4000-8000-000000000003', true);
SELECT is((SELECT count(*)::integer FROM public.orders), 0, 'Dashboard-only Limited Admin cannot read orders');
SELECT throws_ok(
  $q$SELECT * FROM public.list_assignable_employees()$q$,
  '42501',
  NULL,
  'Dashboard-only Limited Admin cannot list employees for order assignment'
);

SELECT set_config('request.jwt.claim.sub', '62420000-0000-4000-8000-000000000002', true);
SELECT is((SELECT count(*)::integer FROM public.orders), 2, 'Orders-scope Limited Admin can manage order rows');
SELECT is(
  (SELECT status FROM public.orders WHERE id = '62424000-0000-4000-8000-000000000001'),
  'new',
  'Employee status update attempt did not change the assigned order'
);
SELECT is((SELECT count(*)::integer FROM public.list_assignable_employees()), 2, 'Orders-scope Limited Admin can list active employee-role users');
SELECT is(
  public.assign_employee_to_order(
    '62424000-0000-4000-8000-000000000001',
    '62420000-0000-4000-8000-000000000005'
  ),
  '62424000-0000-4000-8000-000000000001'::uuid,
  'Orders-scope Limited Admin can assign an employee through the audited RPC'
);
SELECT is((SELECT count(*)::integer FROM public.order_assignment_audit), 1, 'Employee assignment is written to the audit table');
SELECT lives_ok(
  $q$UPDATE public.orders SET status = 'in_progress'
    WHERE id = '62424000-0000-4000-8000-000000000001'$q$,
  'Orders-scope Limited Admin can update an operational order status'
);
SELECT throws_ok(
  $q$UPDATE public.orders SET final_price = 999
    WHERE id = '62424000-0000-4000-8000-000000000001'$q$,
  '42501',
  NULL,
  'Orders-scope Limited Admin cannot change financial columns directly'
);
SELECT is((SELECT count(*)::integer FROM public.list_assignable_boosters()), 1, 'Orders-scope Limited Admin can list active boosters through a scoped RPC');
SELECT throws_ok(
  $q$UPDATE public.orders SET assigned_booster_id = '62423000-0000-4000-8000-000000000001'
    WHERE id = '62424000-0000-4000-8000-000000000001'$q$,
  '22023',
  NULL,
  'Order admin cannot assign a client account as a booster'
);
SELECT lives_ok(
  $q$UPDATE public.orders SET assigned_booster_id = '62423000-0000-4000-8000-000000000002'
    WHERE id = '62424000-0000-4000-8000-000000000001'$q$,
  'Order admin can assign an active booster'
);
SELECT is(
  (SELECT assigned_booster_id FROM public.orders WHERE id = '62424000-0000-4000-8000-000000000001'),
  '62423000-0000-4000-8000-000000000002'::uuid,
  'Booster assignment stores the validated booster account'
);
SELECT is((SELECT count(*)::integer FROM public.order_assignment_audit), 2, 'Booster assignment is also recorded in the assignment audit');

SELECT set_config('request.jwt.claim.sub', '62420000-0000-4000-8000-000000000006', true);
SELECT is((SELECT count(*)::integer FROM public.orders), 2, 'Client retains access to their own orders');
SELECT is((SELECT count(*)::integer FROM public.chat_rooms), 2, 'Client retains access to their own support rooms');

SELECT set_config('request.jwt.claim.sub', '62420000-0000-4000-8000-000000000001', true);
SELECT is((SELECT count(*)::integer FROM public.orders), 2, 'Super Admin retains platform-wide order visibility');
SELECT lives_ok(
  $q$SELECT public.assign_employee_to_order(
    '62424000-0000-4000-8000-000000000001', NULL
  )$q$,
  'Super Admin can unassign an employee through the audited RPC'
);
SELECT is((SELECT count(*)::integer FROM public.order_assignment_audit), 3, 'Employee unassignment is also audited');

RESET ROLE;
ROLLBACK;
