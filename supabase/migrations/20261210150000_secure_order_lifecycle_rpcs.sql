-- Centralize order state transitions and remove direct client-side order mutations.
-- All financial and workflow transitions are serialized by row locks in SECURITY DEFINER RPCs.
CREATE OR REPLACE FUNCTION private.user_has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles ur
    WHERE ur.user_id = _user_id
      AND ur.role = _role
  );
$$;

REVOKE ALL ON FUNCTION private.user_has_role(uuid, public.app_role) FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION private.resolve_order_actor(_actor_bot_user_id uuid DEFAULT NULL)
RETURNS TABLE(actor_user_id uuid, actor_bot_user_id uuid)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF auth.role() = 'service_role' THEN
    IF _actor_bot_user_id IS NULL THEN
      RAISE EXCEPTION 'trusted_bot_actor_required' USING ERRCODE = '42501';
    END IF;

    SELECT b.linked_auth_user_id, b.id
    INTO actor_user_id, actor_bot_user_id
    FROM public.bot_users b
    WHERE b.id = _actor_bot_user_id
      AND b.is_blocked = false;
  ELSE
    actor_user_id := auth.uid();
    IF actor_user_id IS NULL THEN
      RAISE EXCEPTION 'authentication_required' USING ERRCODE = '42501';
    END IF;

    SELECT b.id
    INTO actor_bot_user_id
    FROM public.bot_users b
    WHERE b.linked_auth_user_id = actor_user_id
      AND b.is_blocked = false;
  END IF;

  IF actor_user_id IS NULL THEN
    RAISE EXCEPTION 'linked_site_account_required' USING ERRCODE = '42501';
  END IF;

  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION private.resolve_order_actor(uuid) FROM PUBLIC, anon, authenticated, service_role;

-- Admins can inspect the full assigned-order queue while boosters remain scoped to their own work.
CREATE OR REPLACE FUNCTION public.get_booster_assigned_orders()
RETURNS TABLE(
  id uuid,
  status text,
  notes text,
  created_at timestamptz,
  updated_at timestamptz,
  service_id uuid,
  package_id uuid,
  bot_user_id uuid,
  quantity numeric,
  selected_modifiers jsonb,
  estimated_hours integer,
  booster_profit numeric,
  assigned_booster_id uuid,
  package_name text,
  game_id uuid,
  game_name text,
  client_username text,
  client_first_name text,
  client_telegram_id bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT
    o.id, o.status, o.notes, o.created_at, o.updated_at,
    o.service_id, o.package_id, o.bot_user_id, o.quantity, o.selected_modifiers,
    o.estimated_hours, o.booster_profit, o.assigned_booster_id,
    p.name AS package_name, p.game_id, g.name AS game_name,
    bu.username AS client_username, bu.first_name AS client_first_name, bu.telegram_id AS client_telegram_id
  FROM public.orders AS o
  LEFT JOIN public.packages AS p ON p.id = o.package_id
  LEFT JOIN public.games AS g ON g.id = p.game_id
  LEFT JOIN public.bot_users AS bu ON bu.id = o.bot_user_id
  WHERE private.user_has_role(auth.uid(), 'admin'::public.app_role)
     OR (
       private.user_has_role(auth.uid(), 'booster'::public.app_role)
       AND o.assigned_booster_id IN (
         SELECT own.id
         FROM public.bot_users AS own
         WHERE own.linked_auth_user_id = auth.uid()
           AND own.user_type = 'booster'
           AND own.is_blocked = false
       )
     );
$$;

REVOKE ALL ON FUNCTION public.get_booster_assigned_orders() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_booster_assigned_orders() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.confirm_order_payment(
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
  v_order public.orders%ROWTYPE;
BEGIN
  SELECT actor_user_id INTO v_actor_user_id
  FROM private.resolve_order_actor(_actor_bot_user_id);

  IF NOT private.user_has_role(v_actor_user_id, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'admin_required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = _order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'order_not_found';
  END IF;

  IF v_order.status = 'new' AND v_order.payment_proof_url IS NOT NULL THEN
    RETURN jsonb_build_object('order_id', v_order.id, 'status', v_order.status, 'already_processed', true);
  END IF;

  IF v_order.status <> 'pending_payment' THEN
    RAISE EXCEPTION 'order_not_waiting_for_payment';
  END IF;

  IF v_order.payment_proof_url IS NULL THEN
    RAISE EXCEPTION 'payment_proof_required';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM storage.objects so
    WHERE so.bucket_id = 'payment-proofs'
      AND so.name = v_order.payment_proof_url
  ) THEN
    RAISE EXCEPTION 'payment_proof_file_missing';
  END IF;

  UPDATE public.orders
  SET status = 'new',
      updated_at = now()
  WHERE id = _order_id;

  RETURN jsonb_build_object('order_id', _order_id, 'status', 'new', 'already_processed', false);
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_assign_order_booster(
  _order_id uuid,
  _booster_id uuid,
  _actor_bot_user_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor_user_id uuid;
  v_order public.orders%ROWTYPE;
  v_game_id uuid;
BEGIN
  SELECT actor_user_id INTO v_actor_user_id
  FROM private.resolve_order_actor(_actor_bot_user_id);

  IF NOT (
    private.user_has_role(v_actor_user_id, 'admin'::public.app_role)
    OR private.user_has_role(v_actor_user_id, 'employee'::public.app_role)
  ) THEN
    RAISE EXCEPTION 'order_assignment_permission_required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = _order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'order_not_found';
  END IF;

  IF v_order.status <> 'new' THEN
    RAISE EXCEPTION 'order_payment_not_confirmed';
  END IF;

  IF v_order.assigned_booster_id IS NOT NULL THEN
    IF v_order.assigned_booster_id = _booster_id THEN
      RETURN jsonb_build_object('order_id', _order_id, 'assigned_booster_id', _booster_id, 'status', v_order.status, 'already_processed', true);
    END IF;
    RAISE EXCEPTION 'order_already_assigned';
  END IF;

  SELECT p.game_id INTO v_game_id
  FROM public.packages p
  WHERE p.id = v_order.package_id;

  IF v_game_id IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.bot_users b
    JOIN public.user_roles ur
      ON ur.user_id = b.linked_auth_user_id
     AND ur.role = 'booster'::public.app_role
    JOIN public.kyc_verifications k
      ON k.bot_user_id = b.id
     AND k.status = 'approved'
    JOIN public.booster_games bg
      ON bg.bot_user_id = b.id
     AND bg.game_id = v_game_id
    WHERE b.id = _booster_id
      AND b.user_type = 'booster'
      AND b.is_blocked = false
      AND b.linked_auth_user_id IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'booster_not_eligible';
  END IF;

  UPDATE public.orders
  SET assigned_booster_id = _booster_id,
      updated_at = now()
  WHERE id = _order_id;

  RETURN jsonb_build_object('order_id', _order_id, 'assigned_booster_id', _booster_id, 'status', 'new', 'already_processed', false);
END;
$$;

CREATE OR REPLACE FUNCTION public.start_assigned_order(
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

  IF v_order.status = 'in_progress' THEN
    RETURN jsonb_build_object('order_id', _order_id, 'status', 'in_progress', 'already_processed', true);
  END IF;

  IF v_order.status <> 'new' THEN
    RAISE EXCEPTION 'order_not_ready_to_start';
  END IF;

  UPDATE public.orders
  SET status = 'in_progress',
      updated_at = now()
  WHERE id = _order_id;

  RETURN jsonb_build_object('order_id', _order_id, 'status', 'in_progress', 'already_processed', false);
END;
$$;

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

  PERFORM set_config('app.order_lifecycle_rpc', 'on', true);
  UPDATE public.orders
  SET status = 'delivered',
      updated_at = now()
  WHERE id = _order_id;
  PERFORM set_config('app.order_lifecycle_rpc', 'off', true);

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

  -- This owner-checked RPC may complete only orders with no booster payout.
  -- Permit its validated transition through the lifecycle trigger.
  PERFORM set_config('app.order_lifecycle_rpc', 'on', true);
  UPDATE public.orders
  SET status = 'completed',
      updated_at = now()
  WHERE id = _order_id;
  PERFORM set_config('app.order_lifecycle_rpc', 'off', true);

  RETURN jsonb_build_object('order_id', _order_id, 'status', 'completed', 'already_processed', false);
END;
$$;

CREATE OR REPLACE FUNCTION public.cancel_unpaid_order(
  _order_id uuid,
  _reason text DEFAULT NULL,
  _actor_bot_user_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor_user_id uuid;
  v_order public.orders%ROWTYPE;
BEGIN
  SELECT actor_user_id INTO v_actor_user_id
  FROM private.resolve_order_actor(_actor_bot_user_id);

  IF NOT private.user_has_role(v_actor_user_id, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'admin_required' USING ERRCODE = '42501';
  END IF;

  IF _reason IS NULL OR length(btrim(_reason)) < 5 OR length(_reason) > 500 THEN
    RAISE EXCEPTION 'cancellation_reason_required';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = _order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'order_not_found';
  END IF;

  IF v_order.status = 'cancelled' THEN
    RETURN jsonb_build_object('order_id', _order_id, 'status', 'cancelled', 'already_processed', true);
  END IF;

  IF v_order.status <> 'pending_payment' OR v_order.payment_proof_url IS NOT NULL THEN
    RAISE EXCEPTION 'refund_workflow_required';
  END IF;

  UPDATE public.orders
  SET status = 'cancelled',
      notes = NULLIF(
        concat_ws(E'\\n', NULLIF(notes, ''), 'إلغاء إداري: ' || left(btrim(_reason), 500)),
        ''
      ),
      updated_at = now()
  WHERE id = _order_id;

  RETURN jsonb_build_object('order_id', _order_id, 'status', 'cancelled', 'already_processed', false);
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_order_payment_proof(
  _order_id uuid,
  _storage_path text,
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

  IF _storage_path IS NULL
     OR length(_storage_path) > 500
     OR left(_storage_path, length(_order_id::text) + 1) <> (_order_id::text || '/')
     OR position('..' in _storage_path) > 0 THEN
    RAISE EXCEPTION 'invalid_payment_proof_path';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM storage.objects so
    WHERE so.bucket_id = 'payment-proofs'
      AND so.name = _storage_path
  ) THEN
    RAISE EXCEPTION 'payment_proof_file_missing';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = _order_id
    AND bot_user_id = v_actor_bot_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'owned_order_not_found' USING ERRCODE = '42501';
  END IF;

  IF v_order.status <> 'pending_payment' THEN
    RAISE EXCEPTION 'order_not_waiting_for_payment';
  END IF;

  IF v_order.payment_proof_url IS NOT NULL THEN
    IF v_order.payment_proof_url = _storage_path THEN
      RETURN jsonb_build_object('order_id', _order_id, 'status', v_order.status, 'already_processed', true);
    END IF;
    RAISE EXCEPTION 'payment_proof_already_submitted';
  END IF;

  PERFORM set_config('app.order_lifecycle_rpc', 'on', true);
  UPDATE public.orders
  SET payment_proof_url = _storage_path,
      updated_at = now()
  WHERE id = _order_id;
  PERFORM set_config('app.order_lifecycle_rpc', 'off', true);

  RETURN jsonb_build_object('order_id', _order_id, 'status', 'pending_payment', 'already_processed', false);
END;
$$;

CREATE OR REPLACE FUNCTION public.update_order_note(
  _order_id uuid,
  _note text,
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

  IF _note IS NULL OR length(_note) > 500 THEN
    RAISE EXCEPTION 'invalid_order_note';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = _order_id
    AND assigned_booster_id = v_actor_bot_user_id
  FOR UPDATE;

  IF NOT FOUND OR v_order.status NOT IN ('new', 'in_progress') THEN
    RAISE EXCEPTION 'assigned_open_order_not_found' USING ERRCODE = '42501';
  END IF;

  PERFORM set_config('app.order_lifecycle_rpc', 'on', true);
  UPDATE public.orders
  SET notes = NULLIF(btrim(_note), ''),
      updated_at = now()
  WHERE id = _order_id;
  PERFORM set_config('app.order_lifecycle_rpc', 'off', true);

  RETURN jsonb_build_object('order_id', _order_id, 'status', v_order.status, 'already_processed', false);
END;
$$;

-- Notifications are sent by the application after a successful RPC; do not make HTTP calls from row triggers.
DROP TRIGGER IF EXISTS trg_notify_booster_assignment ON public.orders;
DROP FUNCTION IF EXISTS public.notify_booster_on_assignment();

-- Keep SELECT access through explicit read policies; all writes must use the RPCs above.
DROP POLICY IF EXISTS "Admins manage orders" ON public.orders;
DROP POLICY IF EXISTS "Boosters update assigned orders" ON public.orders;

CREATE POLICY "Admins and employees view all orders"
  ON public.orders
  FOR SELECT
  TO authenticated
  USING (
    public.has_role(auth.uid(), 'admin'::public.app_role)
    OR public.has_role(auth.uid(), 'employee'::public.app_role)
  );

REVOKE INSERT, UPDATE, DELETE ON TABLE public.orders FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.orders TO authenticated;

REVOKE ALL ON FUNCTION public.confirm_order_payment(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_assign_order_booster(uuid, uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.start_assigned_order(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.mark_order_delivered(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.confirm_order_receipt(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.cancel_unpaid_order(uuid, text, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.submit_order_payment_proof(uuid, text, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.update_order_note(uuid, text, uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.confirm_order_payment(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.admin_assign_order_booster(uuid, uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.start_assigned_order(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.mark_order_delivered(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.confirm_order_receipt(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.cancel_unpaid_order(uuid, text, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.submit_order_payment_proof(uuid, text, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.update_order_note(uuid, text, uuid) TO authenticated, service_role;

COMMENT ON FUNCTION public.confirm_order_payment(uuid, uuid) IS
  'Admin-only, proof-required, idempotent transition from pending_payment to new.';
COMMENT ON FUNCTION public.cancel_unpaid_order(uuid, text, uuid) IS
  'Allows cancellation only before payment proof submission; paid-order refunds require a separate ledger-backed workflow.';
