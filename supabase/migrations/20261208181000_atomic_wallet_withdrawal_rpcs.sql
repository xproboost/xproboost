-- Atomic wallet withdrawal lifecycle.
-- Browser roles receive read-only table access; all money movement occurs inside SECURITY DEFINER RPCs.

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated;

ALTER TABLE public.withdraw_requests
  ADD COLUMN IF NOT EXISTS request_id uuid;

CREATE UNIQUE INDEX IF NOT EXISTS withdraw_requests_request_id_uidx
  ON public.withdraw_requests (request_id)
  WHERE request_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS private.wallet_ledger_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_id uuid NOT NULL REFERENCES public.wallets(id),
  bot_user_id uuid NOT NULL REFERENCES public.bot_users(id),
  event_type text NOT NULL CHECK (event_type IN (
    'withdrawal_reserved',
    'withdrawal_paid',
    'withdrawal_released'
  )),
  amount numeric NOT NULL DEFAULT 0,
  reserved_delta numeric NOT NULL DEFAULT 0,
  balance_after numeric NOT NULL,
  reserved_after numeric NOT NULL,
  reference_type text NOT NULL,
  reference_id uuid NOT NULL REFERENCES public.withdraw_requests(id),
  idempotency_key text NOT NULL UNIQUE,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE private.wallet_ledger_entries ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.wallet_ledger_entries FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION private.reject_wallet_ledger_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $function$
BEGIN
  RAISE EXCEPTION 'wallet ledger entries are append-only'
    USING ERRCODE = '55000';
END;
$function$;

DROP TRIGGER IF EXISTS wallet_ledger_entries_immutable
  ON private.wallet_ledger_entries;

CREATE TRIGGER wallet_ledger_entries_immutable
BEFORE UPDATE OR DELETE ON private.wallet_ledger_entries
FOR EACH ROW EXECUTE FUNCTION private.reject_wallet_ledger_mutation();

CREATE OR REPLACE FUNCTION public.request_withdrawal(
  _request_id uuid,
  _amount numeric,
  _payment_method text,
  _payment_details text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_user_id uuid := auth.uid();
  v_bot_user_id uuid;
  v_linked_count integer;
  v_wallet public.wallets%ROWTYPE;
  v_existing public.withdraw_requests%ROWTYPE;
  v_withdrawal_id uuid;
  v_reserved_after numeric;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '28000';
  END IF;

  IF NOT public.has_role(v_user_id, 'booster'::public.app_role) THEN
    RAISE EXCEPTION 'Booster role required' USING ERRCODE = '42501';
  END IF;

  IF _request_id IS NULL THEN
    RAISE EXCEPTION 'A request id is required' USING ERRCODE = '22023';
  END IF;

  IF _amount IS NULL OR _amount <= 0 OR _amount >= 1000000000
     OR _amount <> round(_amount, 2) THEN
    RAISE EXCEPTION 'Invalid withdrawal amount' USING ERRCODE = '22023';
  END IF;

  IF _payment_method IS NULL OR length(btrim(_payment_method)) NOT BETWEEN 1 AND 50
     OR _payment_details IS NULL OR length(btrim(_payment_details)) NOT BETWEEN 3 AND 500 THEN
    RAISE EXCEPTION 'Invalid payout details' USING ERRCODE = '22023';
  END IF;

  SELECT count(*), (array_agg(bu.id ORDER BY bu.created_at DESC))[1]
    INTO v_linked_count, v_bot_user_id
  FROM public.bot_users AS bu
  WHERE bu.linked_auth_user_id = v_user_id;

  IF v_linked_count <> 1 THEN
    RAISE EXCEPTION 'A single linked account is required' USING ERRCODE = '42501';
  END IF;

  SELECT *
    INTO v_wallet
  FROM public.wallets AS w
  WHERE w.bot_user_id = v_bot_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Wallet not found' USING ERRCODE = 'P0002';
  END IF;

  -- The wallet row lock serializes duplicate request ids for the same owner.
  SELECT *
    INTO v_existing
  FROM public.withdraw_requests AS wr
  WHERE wr.request_id = _request_id;

  IF FOUND THEN
    IF v_existing.bot_user_id = v_bot_user_id
       AND v_existing.amount = _amount
       AND v_existing.payment_method IS NOT DISTINCT FROM btrim(_payment_method)
       AND v_existing.payment_details IS NOT DISTINCT FROM btrim(_payment_details) THEN
      RETURN jsonb_build_object(
        'withdrawal_id', v_existing.id,
        'request_id', v_existing.request_id,
        'amount', v_existing.amount,
        'status', v_existing.status,
        'already_processed', true
      );
    END IF;

    RAISE EXCEPTION 'Request id has already been used' USING ERRCODE = '23505';
  END IF;

  IF v_wallet.balance < 0 OR v_wallet.pending_withdrawal < 0
     OR v_wallet.pending_withdrawal > v_wallet.balance THEN
    RAISE EXCEPTION 'Wallet balance invariant violated' USING ERRCODE = '23514';
  END IF;

  IF v_wallet.balance - v_wallet.pending_withdrawal < _amount THEN
    RAISE EXCEPTION 'Insufficient available balance' USING ERRCODE = '22023';
  END IF;

  INSERT INTO public.withdraw_requests (
    request_id, bot_user_id, wallet_id, amount, status, payment_method, payment_details
  )
  VALUES (
    _request_id, v_bot_user_id, v_wallet.id, _amount, 'pending',
    btrim(_payment_method), btrim(_payment_details)
  )
  RETURNING id INTO v_withdrawal_id;

  UPDATE public.wallets
  SET pending_withdrawal = pending_withdrawal + _amount
  WHERE id = v_wallet.id
  RETURNING pending_withdrawal INTO v_reserved_after;

  INSERT INTO private.wallet_ledger_entries (
    wallet_id, bot_user_id, event_type, amount, reserved_delta,
    balance_after, reserved_after, reference_type, reference_id,
    idempotency_key, created_by
  )
  VALUES (
    v_wallet.id, v_bot_user_id, 'withdrawal_reserved', 0, _amount,
    v_wallet.balance, v_reserved_after, 'withdrawal', v_withdrawal_id,
    'withdrawal:' || _request_id::text || ':reserved', v_user_id
  );

  RETURN jsonb_build_object(
    'withdrawal_id', v_withdrawal_id,
    'request_id', _request_id,
    'amount', _amount,
    'status', 'pending',
    'already_processed', false
  );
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

  IF NOT public.has_role(v_user_id, 'admin'::public.app_role) THEN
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

REVOKE ALL ON FUNCTION public.request_withdrawal(uuid, numeric, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.request_withdrawal(uuid, numeric, text, text)
  TO authenticated;

REVOKE ALL ON FUNCTION public.process_withdrawal(uuid, text, text)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.process_withdrawal(uuid, text, text)
  TO authenticated;

REVOKE ALL ON TABLE public.wallets, public.withdraw_requests
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.wallets, public.withdraw_requests
  TO authenticated;
