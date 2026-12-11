-- Route verified delivery and no-earning receipt transitions through the trusted lifecycle guard.
-- The trigger checks both the function owner and this transaction-local flag, so browser roles cannot spoof it.
CREATE OR REPLACE FUNCTION public.mark_order_delivered(
  _order_id uuid,
  _actor_bot_user_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor_user_id uuid;
  v_actor_bot_user_id uuid;
  v_order public.orders%ROWTYPE;
BEGIN
  SELECT actor_user_id, actor_bot_user_id
  INTO v_actor_user_id, v_actor_bot_user_id
  FROM private.resolve_order_actor(_actor_bot_user_id);

  IF NOT private.user_has_role(v_actor_user_id, 'booster'::public.app_role) THEN
    RAISE EXCEPTION 'booster_role_required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = _order_id
    AND assigned_booster_id = v_actor_bot_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'assigned_order_not_found';
  END IF;

  IF v_order.status = 'delivered' THEN
    RETURN jsonb_build_object('order_id', _order_id, 'status', 'delivered', 'already_processed', true);
  END IF;

  IF v_order.status <> 'in_progress' THEN
    RAISE EXCEPTION 'order_not_in_progress';
  END IF;

  PERFORM set_config('app.order_completion_rpc', 'on', true);
  UPDATE public.orders
  SET status = 'delivered',
      updated_at = now()
  WHERE id = _order_id;
  PERFORM set_config('app.order_completion_rpc', 'off', true);

  RETURN jsonb_build_object('order_id', _order_id, 'status', 'delivered', 'already_processed', false);
END;
$$;

CREATE OR REPLACE FUNCTION public.confirm_order_receipt(
  _order_id uuid,
  _actor_bot_user_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor_user_id uuid;
  v_actor_bot_user_id uuid;
  v_order public.orders%ROWTYPE;
BEGIN
  SELECT actor_user_id, actor_bot_user_id
  INTO v_actor_user_id, v_actor_bot_user_id
  FROM private.resolve_order_actor(_actor_bot_user_id);

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = _order_id
    AND bot_user_id = v_actor_bot_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'owned_order_not_found' USING ERRCODE = '42501';
  END IF;

  IF v_order.status = 'completed' THEN
    RETURN jsonb_build_object('order_id', _order_id, 'status', 'completed', 'already_processed', true);
  END IF;

  IF v_order.status <> 'delivered' THEN
    RAISE EXCEPTION 'order_not_delivered';
  END IF;

  IF v_order.assigned_booster_id IS NOT NULL AND v_order.booster_profit > 0 THEN
    RAISE EXCEPTION 'atomic_booster_settlement_required';
  END IF;

  PERFORM set_config('app.order_completion_rpc', 'on', true);
  UPDATE public.orders
  SET status = 'completed',
      updated_at = now()
  WHERE id = _order_id;
  PERFORM set_config('app.order_completion_rpc', 'off', true);

  RETURN jsonb_build_object('order_id', _order_id, 'status', 'completed', 'already_processed', false);
END;
$$;
