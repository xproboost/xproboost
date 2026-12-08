-- Atomic client confirmation and booster earnings settlement.
-- Every order completion, wallet credit, gamification update, and earning ledger row
-- commits or rolls back as one database transaction.

CREATE TABLE IF NOT EXISTS private.booster_earning_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL UNIQUE REFERENCES public.orders(id),
  wallet_id uuid NOT NULL REFERENCES public.wallets(id),
  bot_user_id uuid NOT NULL REFERENCES public.bot_users(id),
  amount numeric NOT NULL CHECK (amount >= 0 AND amount < 1000000000),
  request_id uuid NOT NULL UNIQUE,
  balance_after numeric NOT NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE private.booster_earning_entries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.booster_earning_entries FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.reject_booster_earning_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  RAISE EXCEPTION 'booster earning entries are append-only'
    USING ERRCODE = '55000';
END;
$function$;

DROP TRIGGER IF EXISTS booster_earning_entries_immutable
  ON private.booster_earning_entries;

CREATE TRIGGER booster_earning_entries_immutable
BEFORE UPDATE OR DELETE ON private.booster_earning_entries
FOR EACH ROW EXECUTE FUNCTION private.reject_booster_earning_mutation();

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
  v_existing private.booster_earning_entries%ROWTYPE;
  v_balance_after numeric;
  v_linked_count integer;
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
  ELSIF auth.role() <> 'service_role' OR v_order.bot_user_id <> _actor_bot_user_id THEN
    RAISE EXCEPTION 'Service role and matching order owner required'
      USING ERRCODE = '42501';
  END IF;

  -- A retry after a successful commit must never credit the wallet again.
  SELECT *
    INTO v_existing
  FROM private.booster_earning_entries AS e
  WHERE e.order_id = _order_id;

  IF FOUND THEN
    IF v_existing.bot_user_id <> v_order.assigned_booster_id THEN
      RAISE EXCEPTION 'Existing earning record does not match assigned booster'
        USING ERRCODE = '55000';
    END IF;

    RETURN jsonb_build_object(
      'order_id', _order_id,
      'status', 'completed',
      'earning_id', v_existing.id,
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

  INSERT INTO private.booster_earning_entries (
    order_id, wallet_id, bot_user_id, amount, request_id, balance_after, created_by
  )
  VALUES (
    _order_id, v_wallet.id, v_order.assigned_booster_id,
    v_order.booster_profit, _request_id, v_balance_after, v_auth_uid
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

  UPDATE public.orders
  SET status = 'completed'
  WHERE id = _order_id AND status = 'delivered';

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
