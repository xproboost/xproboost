-- Admin dashboard aggregate authorization and accuracy regression tests.
-- Runs only against the disposable local Supabase database.
BEGIN;
SELECT plan(18);

DO $$
DECLARE
  v_admin uuid := '61000000-0000-4000-8000-000000000001';
  v_client uuid := '61000000-0000-4000-8000-000000000002';
  v_booster uuid := '61000000-0000-4000-8000-000000000003';
  v_client_bot uuid := '61100000-0000-4000-8000-000000000001';
  v_booster_bot uuid := '61100000-0000-4000-8000-000000000002';
  v_game uuid := '61200000-0000-4000-8000-000000000001';
  v_package uuid := '61300000-0000-4000-8000-000000000001';
BEGIN
  INSERT INTO auth.users (
    id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) VALUES (
    v_admin, 'authenticated', 'authenticated', 'dashboard-admin@example.invalid', '',
    now(), '{}'::jsonb, '{}'::jsonb, now(), now()
  );

  INSERT INTO auth.users (
    id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) VALUES (
    v_client, 'authenticated', 'authenticated', 'dashboard-client@example.invalid', '',
    now(), '{}'::jsonb, '{}'::jsonb, now(), now()
  );

  INSERT INTO auth.users (
    id, aud, role, email, encrypted_password, email_confirmed_at,
    raw_app_meta_data, raw_user_meta_data, created_at, updated_at
  ) VALUES (
    v_booster, 'authenticated', 'authenticated', 'dashboard-booster@example.invalid', '',
    now(), '{}'::jsonb, '{}'::jsonb, now(), now()
  );

  INSERT INTO public.user_roles (user_id, role)
  VALUES (v_admin, 'admin'::public.app_role)
  ON CONFLICT (user_id, role) DO NOTHING;
  INSERT INTO public.admin_access (user_id, access_level, permissions, is_active)
  VALUES (v_admin, 'limited_admin', '{"dashboard":true}'::jsonb, true),
         (v_client, 'limited_admin', '{"users":true}'::jsonb, true);

  INSERT INTO public.bot_users (id, telegram_id, username, first_name, user_type, linked_auth_user_id)
  VALUES
    (v_client_bot, 961000001, 'dashboard_client', 'Dashboard Client', 'client', v_client),
    (v_booster_bot, 961000002, 'dashboard_booster', 'Dashboard Booster', 'booster', v_booster);

  INSERT INTO public.games (id, name, is_active)
  VALUES (v_game, 'Dashboard Test Game', true);

  INSERT INTO public.packages (id, game_id, name, price, is_active)
  VALUES (v_package, v_game, 'Dashboard Test Package', 100, true);

  INSERT INTO public.orders (
    id, bot_user_id, package_id, status, final_price, commission_amount,
    booster_profit, created_at
  ) VALUES
    ('61400000-0000-4000-8000-000000000001', v_client_bot, v_package, 'new', 10, 1, 5, now()),
    ('61400000-0000-4000-8000-000000000002', v_client_bot, v_package, 'completed', 20, 2, 10, now()),
    ('61400000-0000-4000-8000-000000000003', v_client_bot, v_package, 'in_progress', 30, 3, 15, now() - interval '1 day');
END;
$$;

SELECT ok(
  has_function_privilege('authenticated', 'public.get_admin_dashboard_metrics()', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.get_admin_dashboard_metrics()', 'EXECUTE'),
  'dashboard metrics RPC is executable only by signed-in users'
);

SELECT throws_ok(
  $$SELECT public.get_admin_dashboard_metrics()$$,
  '42501',
  'Administrator access required',
  'anonymous database context cannot read admin dashboard metrics'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '61000000-0000-4000-8000-000000000002', true);
SELECT throws_ok(
  $$SELECT public.get_admin_dashboard_metrics()$$,
  '42501',
  'Administrator access required',
  'limited admin without dashboard scope cannot read dashboard metrics'
);

SELECT set_config('request.jwt.claim.sub', '61000000-0000-4000-8000-000000000001', true);
SELECT is((public.get_admin_dashboard_metrics()->>'users')::integer, 2, 'total bot users are counted');
SELECT is((public.get_admin_dashboard_metrics()->>'boosters')::integer, 1, 'boosters are counted');
SELECT is((public.get_admin_dashboard_metrics()->>'clients')::integer, 1, 'clients are counted');
SELECT is((public.get_admin_dashboard_metrics()->>'total_orders')::integer, 3, 'all orders are counted without client-side row limits');
SELECT is((public.get_admin_dashboard_metrics()->>'new_orders')::integer, 1, 'new orders are counted');
SELECT is((public.get_admin_dashboard_metrics()->>'completed_orders')::integer, 1, 'completed orders are counted');
SELECT is((public.get_admin_dashboard_metrics()->>'in_progress_orders')::integer, 1, 'in-progress orders are counted');
SELECT is((public.get_admin_dashboard_metrics()->>'today_orders')::integer, 2, 'today order count uses Cairo business-day boundaries');
SELECT is((public.get_admin_dashboard_metrics()->>'today_revenue')::numeric, 30::numeric, 'today revenue is aggregated in the database');
SELECT is((public.get_admin_dashboard_metrics()->>'month_revenue')::numeric, 60::numeric, 'month revenue includes all current-month orders');
SELECT is((public.get_admin_dashboard_metrics()->>'month_commission')::numeric, 6::numeric, 'month commission is aggregated in the database');
SELECT is((public.get_admin_dashboard_metrics()->>'month_booster_payout')::numeric, 30::numeric, 'month booster payout is aggregated in the database');
SELECT is(jsonb_array_length(public.get_admin_dashboard_metrics()->'daily'), 7, 'daily chart always returns seven Cairo-local day buckets');
SELECT is(jsonb_array_length(public.get_admin_dashboard_metrics()->'recent_orders'), 3, 'recent order summaries are returned with joined labels');
RESET ROLE;

SELECT is((public.get_admin_dashboard_metrics()->>'pending_withdrawals')::integer, 0, 'pending withdrawal count defaults to zero');
ROLLBACK;
