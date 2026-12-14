-- Enforce central administrator scopes at sensitive backend entry points.
-- Authorization-only change; no financial records or production data are modified.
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
  IF v_user_id IS NULL OR NOT public.has_admin_permission('dashboard', v_user_id) THEN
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

CREATE OR REPLACE FUNCTION public.process_withdrawal(
  _withdrawal_id uuid,
  _decision text,
  _admin_note text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_request public.withdraw_requests%ROWTYPE;
  v_wallet public.wallets%ROWTYPE;
  v_balance_after numeric;
  v_reserved_after numeric;
  v_event_type text;
  v_balance_delta numeric;
  v_decision_status text;
  v_idempotency_key text;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000';
  END IF;

  IF NOT public.has_admin_permission('withdrawals', v_user_id) THEN
    RAISE EXCEPTION 'Administrator role required' USING ERRCODE = '42501';
  END IF;

  IF _withdrawal_id IS NULL OR _decision IS NULL OR _decision NOT IN ('approve', 'reject') THEN
    RAISE EXCEPTION 'Invalid withdrawal decision' USING ERRCODE = '22023';
  END IF;

  IF _admin_note IS NOT NULL AND length(_admin_note) > 1000 THEN
    RAISE EXCEPTION 'Admin note is too long' USING ERRCODE = '22023';
  END IF;

  SELECT *
    INTO v_request
  FROM public.withdraw_requests AS wr
  WHERE wr.id = _withdrawal_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Withdrawal request not found' USING ERRCODE = 'P0002';
  END IF;

  v_decision_status := CASE WHEN _decision = 'approve' THEN 'approved' ELSE 'rejected' END;

  IF v_request.amount IS NULL OR v_request.amount <= 0
     OR v_request.amount >= 1000000000
     OR v_request.amount <> round(v_request.amount, 2) THEN
    RAISE EXCEPTION 'Invalid stored withdrawal amount' USING ERRCODE = '22023';
  END IF;

  IF v_request.status <> 'pending' THEN
    IF v_request.status = v_decision_status THEN
      RETURN jsonb_build_object(
        'withdrawal_id', v_request.id,
        'status', v_request.status,
        'already_processed', true
      );
    END IF;
    RAISE EXCEPTION 'Withdrawal request already processed' USING ERRCODE = '55000';
  END IF;

  -- Legacy requests were created by code that deducted balance up front and did not
  -- write a reservation ledger event. Their reject/approve accounting differs, so
  -- require manual reconciliation rather than risk silently losing or duplicating funds.
  IF NOT EXISTS (
    SELECT 1
    FROM private.wallet_ledger_entries AS le
    WHERE le.reference_type = 'withdrawal'
      AND le.reference_id = v_request.id
      AND le.event_type = 'withdrawal_reserved'
  ) THEN
    RAISE EXCEPTION 'Legacy withdrawal requires manual reconciliation'
      USING ERRCODE = '55000';
  END IF;

  SELECT *
    INTO v_wallet
  FROM public.wallets AS w
  WHERE w.id = v_request.wallet_id
    AND w.bot_user_id = v_request.bot_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Withdrawal wallet not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_wallet.balance < 0 OR v_wallet.pending_withdrawal < 0
     OR v_wallet.pending_withdrawal > v_wallet.balance THEN
    RAISE EXCEPTION 'Wallet balance invariant violated' USING ERRCODE = '23514';
  END IF;

  IF v_wallet.pending_withdrawal < v_request.amount THEN
    RAISE EXCEPTION 'Reserved balance invariant violated' USING ERRCODE = '23514';
  END IF;

  IF _decision = 'approve' THEN
    IF v_wallet.balance < v_request.amount THEN
      RAISE EXCEPTION 'Wallet balance invariant violated' USING ERRCODE = '23514';
    END IF;

    UPDATE public.wallets
    SET balance = balance - v_request.amount,
        pending_withdrawal = pending_withdrawal - v_request.amount,
        total_withdrawn = total_withdrawn + v_request.amount
    WHERE id = v_wallet.id
    RETURNING balance, pending_withdrawal
      INTO v_balance_after, v_reserved_after;

    v_event_type := 'withdrawal_paid';
    v_balance_delta := -v_request.amount;
  ELSE
    UPDATE public.wallets
    SET pending_withdrawal = pending_withdrawal - v_request.amount
    WHERE id = v_wallet.id
    RETURNING balance, pending_withdrawal
      INTO v_balance_after, v_reserved_after;

    v_event_type := 'withdrawal_released';
    v_balance_delta := 0;
  END IF;

  UPDATE public.withdraw_requests
  SET status = v_decision_status,
      admin_note = _admin_note,
      processed_at = now()
  WHERE id = v_request.id;

  v_idempotency_key := 'withdrawal:' ||
    coalesce(v_request.request_id::text, v_request.id::text) || ':processed';

  INSERT INTO private.wallet_ledger_entries (
    wallet_id, bot_user_id, event_type, amount, reserved_delta,
    balance_after, reserved_after, reference_type, reference_id,
    idempotency_key, created_by
  )
  VALUES (
    v_wallet.id, v_wallet.bot_user_id, v_event_type, v_balance_delta,
    -v_request.amount, v_balance_after, v_reserved_after,
    'withdrawal', v_request.id, v_idempotency_key, v_user_id
  );

  RETURN jsonb_build_object(
    'withdrawal_id', v_request.id,
    'status', v_decision_status,
    'already_processed', false
  );
END;
$function$;

CREATE OR REPLACE FUNCTION private.guard_order_status_transition()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
BEGIN
  IF to_jsonb(NEW) = to_jsonb(OLD) THEN
    RETURN NEW;
  END IF;

  -- Only the validated settlement RPC may bypass this trigger. A custom GUC is
  -- set transaction-locally inside that SECURITY DEFINER function, never by the client.
  IF current_user = 'postgres'
     AND current_setting('app.order_completion_rpc', true) = 'on' THEN
    RETURN NEW;
  END IF;

  -- Telegram's trusted Edge Function runs with the service-role JWT.
  IF coalesce(current_setting('request.jwt.claim.role', true), '') = 'service_role' THEN
    RETURN NEW;
  END IF;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authenticated order transition required'
      USING ERRCODE = '42501';
  END IF;

  IF public.is_super_admin(v_user_id)
     OR public.has_admin_permission('orders', v_user_id)
     OR public.has_role(v_user_id, 'employee'::public.app_role) THEN
    IF NEW.status IN ('delivered', 'completed') THEN
      RAISE EXCEPTION 'Delivery and completion must use their verified workflows'
        USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  -- Boosters may only start their own assigned new order. They cannot alter
  -- price, profit, ownership, notes, assignment, or jump to delivered/completed.
  IF OLD.status = 'new'
     AND NEW.status = 'in_progress'
     AND NEW.assigned_booster_id IS NOT NULL
     AND (
       NEW.assigned_booster_id IS NOT DISTINCT FROM OLD.assigned_booster_id
       OR OLD.assigned_booster_id IS NULL
     )
     AND (to_jsonb(NEW) - ARRAY['status', 'assigned_booster_id'])
         = (to_jsonb(OLD) - ARRAY['status', 'assigned_booster_id'])
     AND EXISTS (
       SELECT 1
       FROM public.bot_users AS bu
       WHERE bu.id = NEW.assigned_booster_id
         AND bu.linked_auth_user_id = v_user_id
         AND bu.user_type = 'booster'
         AND bu.is_blocked = false
     ) THEN
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Order transition is not permitted for this user'
    USING ERRCODE = '42501';
END;
$function$;
