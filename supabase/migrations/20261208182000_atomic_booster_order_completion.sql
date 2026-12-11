-- Atomic client confirmation and booster earnings settlement.
-- Extend the existing append-only wallet ledger so order earnings and withdrawals
-- share one financial source of truth.

ALTER TABLE private.wallet_ledger_entries
  ADD COLUMN IF NOT EXISTS order_id uuid REFERENCES public.orders(id) ON DELETE RESTRICT;

ALTER TABLE private.wallet_ledger_entries
  ALTER COLUMN reference_id DROP NOT NULL;

ALTER TABLE private.wallet_ledger_entries
  DROP CONSTRAINT IF EXISTS wallet_ledger_entries_event_type_check;

ALTER TABLE private.wallet_ledger_entries
  ADD CONSTRAINT wallet_ledger_entries_event_type_check
  CHECK (event_type IN (
    'withdrawal_reserved',
    'withdrawal_paid',
    'withdrawal_released',
    'booster_earning'
  ));

ALTER TABLE private.wallet_ledger_entries
  DROP CONSTRAINT IF EXISTS wallet_ledger_entries_reference_target_check;

ALTER TABLE private.wallet_ledger_entries
  ADD CONSTRAINT wallet_ledger_entries_reference_target_check
  CHECK (
    (
      event_type = 'booster_earning'
      AND reference_type = 'order'
      AND reference_id IS NULL
      AND order_id IS NOT NULL
    )
    OR
    (
      event_type IN ('withdrawal_reserved', 'withdrawal_paid', 'withdrawal_released')
      AND reference_type = 'withdrawal'
      AND reference_id IS NOT NULL
      AND order_id IS NULL
    )
  );

CREATE OR REPLACE FUNCTION public.confirm_order_completion(
  _order_id uuid,
  _request_id uuid,
  _actor_bot_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_auth_uid uuid := auth.uid();
  v_order public.orders%ROWTYPE;
  v_wallet public.wallets%ROWTYPE;
  v_existing private.wallet_ledger_entries%ROWTYPE;
  v_balance_after numeric;
  v_linked_count integer;
  v_ledger_key text;
BEGIN
  IF _order_id IS NULL OR _request_id IS NULL OR _actor_bot_user_id IS NULL THEN
    RAISE EXCEPTION 'Order, request, and actor ids are required'
      USING ERRCODE = '22023';
  END IF;

  SELECT *
    INTO v_order
  FROM public.orders AS o
  WHERE o.id = _order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found' USING ERRCODE = 'P0002';
  END IF;

  -- A signed-in client may confirm only their own Telegram-linked order.
  -- The Telegram edge function uses the service role and supplies the Telegram
  -- bot_user id; it is still constrained to the order's actual client.
  IF v_auth_uid IS NOT NULL THEN
    SELECT count(*)
      INTO v_linked_count
    FROM public.bot_users AS bu
    WHERE bu.id = _actor_bot_user_id
      AND bu.linked_auth_user_id = v_auth_uid
      AND bu.user_type = 'client'
      AND bu.is_blocked = false;

    IF v_linked_count <> 1 OR v_order.bot_user_id <> _actor_bot_user_id THEN
      RAISE EXCEPTION 'Only the order owner can confirm completion'
        USING ERRCODE = '42501';
    END IF;
  ELSIF coalesce(current_setting('request.jwt.claim.role', true), '') <> 'service_role' OR v_order.bot_user_id <> _actor_bot_user_id THEN
    RAISE EXCEPTION 'Service role and matching order owner required'
      USING ERRCODE = '42501';
  END IF;

  v_ledger_key := 'order:' || _order_id::text || ':booster_earning';

  -- A retry after a successful commit must never credit the wallet again.
  SELECT *
    INTO v_existing
  FROM private.wallet_ledger_entries AS le
  WHERE le.idempotency_key = v_ledger_key;

  IF FOUND THEN
    IF v_existing.bot_user_id <> v_order.assigned_booster_id
       OR v_existing.order_id <> _order_id
       OR v_existing.amount <> v_order.booster_profit THEN
      RAISE EXCEPTION 'Existing earning ledger entry does not match order'
        USING ERRCODE = '55000';
    END IF;

    RETURN jsonb_build_object(
      'order_id', _order_id,
      'status', 'completed',
      'ledger_entry_id', v_existing.id,
      'amount', v_existing.amount,
      'already_processed', true
    );
  END IF;

  IF v_order.status <> 'delivered' THEN
    IF v_order.status = 'completed' THEN
      RAISE EXCEPTION 'Completed order is missing its earning ledger; manual reconciliation required'
        USING ERRCODE = '55000';
    END IF;
    RAISE EXCEPTION 'Order must be delivered before client confirmation'
      USING ERRCODE = '55000';
  END IF;

  IF v_order.assigned_booster_id IS NULL THEN
    RAISE EXCEPTION 'Order has no assigned booster' USING ERRCODE = '23514';
  END IF;

  IF v_order.booster_profit IS NULL
     OR v_order.booster_profit < 0
     OR v_order.booster_profit >= 1000000000
     OR v_order.booster_profit <> round(v_order.booster_profit, 2) THEN
    RAISE EXCEPTION 'Invalid stored booster profit' USING ERRCODE = '23514';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.bot_users AS booster
    WHERE booster.id = v_order.assigned_booster_id
      AND booster.user_type = 'booster'
      AND booster.is_blocked = false
  ) THEN
    RAISE EXCEPTION 'Assigned booster is not eligible for settlement'
      USING ERRCODE = '23514';
  END IF;

  INSERT INTO public.wallets (bot_user_id)
  VALUES (v_order.assigned_booster_id)
  ON CONFLICT (bot_user_id) DO NOTHING;

  SELECT *
    INTO v_wallet
  FROM public.wallets AS w
  WHERE w.bot_user_id = v_order.assigned_booster_id
  FOR UPDATE;

  IF NOT FOUND OR v_wallet.balance < 0 OR v_wallet.pending_withdrawal < 0
     OR v_wallet.pending_withdrawal > v_wallet.balance THEN
    RAISE EXCEPTION 'Booster wallet invariant violated' USING ERRCODE = '23514';
  END IF;

  UPDATE public.wallets
  SET balance = balance + v_order.booster_profit,
      total_earned = total_earned + v_order.booster_profit
  WHERE id = v_wallet.id
  RETURNING balance INTO v_balance_after;

  INSERT INTO private.wallet_ledger_entries (
    wallet_id, bot_user_id, event_type, amount, reserved_delta,
    balance_after, reserved_after, reference_type, reference_id, order_id,
    idempotency_key, created_by
  )
  VALUES (
    v_wallet.id, v_order.assigned_booster_id, 'booster_earning',
    v_order.booster_profit, 0, v_balance_after, v_wallet.pending_withdrawal,
    'order', NULL, _order_id, v_ledger_key, v_auth_uid
  );

  INSERT INTO public.booster_gamification (
    bot_user_id, xp, monthly_xp, level, badge,
    total_orders_completed, total_earnings, streak_days
  )
  VALUES (
    v_order.assigned_booster_id, 100, 100, 1, 'bronze',
    1, v_order.booster_profit, 1
  )
  ON CONFLICT (bot_user_id) DO UPDATE
  SET xp = public.booster_gamification.xp + 100,
      monthly_xp = public.booster_gamification.monthly_xp + 100,
      level = floor((public.booster_gamification.xp + 100)::numeric / 500)::integer + 1,
      badge = CASE
        WHEN floor((public.booster_gamification.xp + 100)::numeric / 500) >= 15 THEN 'diamond'
        WHEN floor((public.booster_gamification.xp + 100)::numeric / 500) >= 10 THEN 'gold'
        WHEN floor((public.booster_gamification.xp + 100)::numeric / 500) >= 5 THEN 'silver'
        ELSE 'bronze'
      END,
      total_orders_completed = public.booster_gamification.total_orders_completed + 1,
      total_earnings = public.booster_gamification.total_earnings + EXCLUDED.total_earnings,
      streak_days = public.booster_gamification.streak_days + 1;

  PERFORM set_config('app.order_completion_rpc', 'on', true);
  UPDATE public.orders
  SET status = 'completed'
  WHERE id = _order_id AND status = 'delivered';
  PERFORM set_config('app.order_completion_rpc', 'off', true);

  RETURN jsonb_build_object(
    'order_id', _order_id,
    'status', 'completed',
    'amount', v_order.booster_profit,
    'balance_after', v_balance_after,
    'already_processed', false
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.confirm_order_completion(uuid, uuid, uuid)
  FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.confirm_order_completion(uuid, uuid, uuid)
  TO authenticated, service_role;


-- Prevent authenticated clients/boosters from bypassing the order lifecycle
-- through direct PostgREST UPDATE calls. Trusted RPCs and service-role edge
-- functions remain the only paths for delivery and financial completion.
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

  IF public.has_role(v_user_id, 'admin'::public.app_role)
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

REVOKE ALL ON FUNCTION private.guard_order_status_transition()
  FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS guard_order_status_transition ON public.orders;
CREATE TRIGGER guard_order_status_transition
BEFORE UPDATE ON public.orders
FOR EACH ROW EXECUTE FUNCTION private.guard_order_status_transition();
