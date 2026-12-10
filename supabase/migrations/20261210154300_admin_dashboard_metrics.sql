-- Admin-only dashboard aggregates. Keep the browser from downloading the full orders table.
-- Dates and daily buckets use the business timezone (Africa/Cairo).
CREATE OR REPLACE FUNCTION public.get_admin_dashboard_metrics()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_now_local timestamp without time zone := now() AT TIME ZONE 'Africa/Cairo';
  v_today_local timestamp without time zone;
  v_today_start timestamptz;
  v_week_start timestamptz;
  v_month_start timestamptz;
  v_result jsonb;
BEGIN
  IF v_user_id IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.user_roles AS ur
    WHERE ur.user_id = v_user_id
      AND ur.role = 'admin'::public.app_role
  ) THEN
    RAISE EXCEPTION 'Administrator access required'
      USING ERRCODE = '42501';
  END IF;

  v_today_local := date_trunc('day', v_now_local);
  v_today_start := v_today_local AT TIME ZONE 'Africa/Cairo';
  v_week_start := (v_today_local - interval '6 days') AT TIME ZONE 'Africa/Cairo';
  v_month_start := date_trunc('month', v_now_local) AT TIME ZONE 'Africa/Cairo';

  WITH order_stats AS (
    SELECT
      count(*)::integer AS total_orders,
      (count(*) FILTER (WHERE status = 'new'))::integer AS new_orders,
      (count(*) FILTER (WHERE status = 'completed'))::integer AS completed_orders,
      (count(*) FILTER (WHERE status = 'in_progress'))::integer AS in_progress_orders,
      (count(*) FILTER (WHERE status = 'cancelled'))::integer AS cancelled_orders
    FROM public.orders
  ),
  today_stats AS (
    SELECT
      count(*)::integer AS today_orders,
      coalesce(sum(final_price), 0)::numeric AS today_revenue,
      coalesce(sum(commission_amount), 0)::numeric AS today_commission
    FROM public.orders
    WHERE created_at >= v_today_start
      AND created_at < (v_today_local + interval '1 day') AT TIME ZONE 'Africa/Cairo'
  ),
  month_stats AS (
    SELECT
      coalesce(sum(final_price), 0)::numeric AS month_revenue,
      coalesce(sum(commission_amount), 0)::numeric AS month_commission,
      coalesce(sum(booster_profit), 0)::numeric AS month_booster_payout
    FROM public.orders
    WHERE created_at >= v_month_start
      AND created_at < (date_trunc('month', v_now_local) + interval '1 month') AT TIME ZONE 'Africa/Cairo'
  ),
  day_series AS (
    SELECT generate_series(
      v_today_local::date - 6,
      v_today_local::date,
      interval '1 day'
    )::date AS day_date
  ),
  day_totals AS (
    SELECT
      (o.created_at AT TIME ZONE 'Africa/Cairo')::date AS day_date,
      count(*)::integer AS order_count,
      coalesce(sum(o.final_price), 0)::numeric AS revenue
    FROM public.orders AS o
    WHERE o.created_at >= v_week_start
      AND o.created_at < (v_today_local + interval '1 day') AT TIME ZONE 'Africa/Cairo'
    GROUP BY (o.created_at AT TIME ZONE 'Africa/Cairo')::date
  ),
  daily_json AS (
    SELECT coalesce(
      jsonb_agg(
        jsonb_build_object(
          'day', to_char(ds.day_date, 'YYYY-MM-DD'),
          'orders', coalesce(dt.order_count, 0),
          'revenue', coalesce(dt.revenue, 0)
        )
        ORDER BY ds.day_date
      ),
      '[]'::jsonb
    ) AS data
    FROM day_series AS ds
    LEFT JOIN day_totals AS dt ON dt.day_date = ds.day_date
  ),
  recent_json AS (
    SELECT coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', recent.id,
          'status', recent.status,
          'final_price', recent.final_price,
          'created_at', recent.created_at,
          'client_name', coalesce(recent.first_name, recent.username, 'مستخدم'),
          'package_name', recent.package_name,
          'game_name', recent.game_name
        )
        ORDER BY recent.created_at DESC
      ),
      '[]'::jsonb
    ) AS data
    FROM (
      SELECT
        o.id,
        o.status,
        o.final_price,
        o.created_at,
        bu.first_name,
        bu.username,
        p.name AS package_name,
        g.name AS game_name
      FROM public.orders AS o
      LEFT JOIN public.bot_users AS bu ON bu.id = o.bot_user_id
      LEFT JOIN public.packages AS p ON p.id = o.package_id
      LEFT JOIN public.games AS g ON g.id = p.game_id
      ORDER BY o.created_at DESC
      LIMIT 6
    ) AS recent
  )
  SELECT jsonb_build_object(
    'users', (SELECT count(*)::integer FROM public.bot_users),
    'boosters', (SELECT count(*)::integer FROM public.bot_users WHERE user_type = 'booster'),
    'clients', (SELECT count(*)::integer FROM public.bot_users WHERE user_type = 'client'),
    'total_orders', order_stats.total_orders,
    'new_orders', order_stats.new_orders,
    'completed_orders', order_stats.completed_orders,
    'in_progress_orders', order_stats.in_progress_orders,
    'cancelled_orders', order_stats.cancelled_orders,
    'today_orders', today_stats.today_orders,
    'today_revenue', today_stats.today_revenue,
    'today_commission', today_stats.today_commission,
    'month_revenue', month_stats.month_revenue,
    'month_commission', month_stats.month_commission,
    'month_booster_payout', month_stats.month_booster_payout,
    'pending_withdrawals', (SELECT count(*)::integer FROM public.withdraw_requests WHERE status = 'pending'),
    'pending_kyc', (SELECT count(*)::integer FROM public.kyc_verifications WHERE status = 'pending'),
    'active_auctions', (SELECT count(*)::integer FROM public.auctions WHERE status = 'active'),
    'open_disputes', (SELECT count(*)::integer FROM public.disputes WHERE status = 'open'),
    'marketplace_listings', (SELECT count(*)::integer FROM public.marketplace_accounts WHERE status = 'approved'),
    'daily', daily_json.data,
    'recent_orders', recent_json.data
  )
  INTO v_result
  FROM order_stats
  CROSS JOIN today_stats
  CROSS JOIN month_stats
  CROSS JOIN daily_json
  CROSS JOIN recent_json;

  RETURN v_result;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_admin_dashboard_metrics() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_dashboard_metrics() TO authenticated;
