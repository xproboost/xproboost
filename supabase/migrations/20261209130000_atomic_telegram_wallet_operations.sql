-- Atomic Telegram wallet operations.
-- This migration is intentionally committed to the test branch only.
-- Do NOT apply to production until reviewed and tested in an isolated database.

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS paid_from_wallet boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS telegram_idempotency_key uuid;

CREATE UNIQUE INDEX IF NOT EXISTS orders_telegram_idempotency_key_uidx
  ON public.orders (telegram_idempotency_key)
  WHERE telegram_idempotency_key IS NOT NULL;

ALTER TABLE public.withdraw_requests
  ADD COLUMN IF NOT EXISTS idempotency_key uuid;

CREATE UNIQUE INDEX IF NOT EXISTS withdraw_requests_idempotency_key_uidx
  ON public.withdraw_requests (idempotency_key)
  WHERE idempotency_key IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS referral_earnings_order_id_uidx
  ON public.referral_earnings (order_id)
  WHERE order_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.wallet_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_id uuid NOT NULL REFERENCES public.wallets(id) ON DELETE RESTRICT,
  bot_user_id uuid NOT NULL REFERENCES public.bot_users(id) ON DELETE RESTRICT,
  transaction_type text NOT NULL CHECK (
    transaction_type IN ('wallet_debit', 'booster_credit', 'withdrawal_hold', 'wallet_refund', 'withdrawal_settled', 'withdrawal_reversal')
  ),
  amount numeric(14,2) NOT NULL CHECK (amount > 0),
  balance_after numeric(14,2) NOT NULL CHECK (balance_after >= 0),
  reference_type text NOT NULL,
  reference_id uuid NOT NULL,
  idempotency_key text NOT NULL UNIQUE,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.wallet_transactions FROM PUBLIC, anon, authenticated, service_role;
GRANT SELECT, INSERT ON TABLE public.wallet_transactions TO service_role;

CREATE OR REPLACE FUNCTION public.telegram_create_wallet_order(
  p_bot_user_id uuid,
  p_idempotency_key uuid,
  p_order_data jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_existing_id uuid;
  v_order_id uuid;
  v_wallet public.wallets%ROWTYPE;
  v_bot_user public.bot_users%ROWTYPE;
  v_price numeric(14,2);
  v_referrer uuid;
  v_referral_rate numeric(8,4);
  v_referral_amount numeric(14,2);
  v_coupon_code text;
  v_coupon_id uuid;
BEGIN
  IF p_bot_user_id IS NULL OR p_idempotency_key IS NULL OR p_order_data IS NULL
     OR pg_catalog.jsonb_typeof(p_order_data) <> 'object' THEN
    RAISE EXCEPTION 'invalid_request';
  END IF;
  IF NULLIF(p_order_data->>'bot_user_id', '')::uuid IS DISTINCT FROM p_bot_user_id THEN
    RAISE EXCEPTION 'order_owner_mismatch';
  END IF;
  v_price := NULLIF(p_order_data->>'final_price', '')::numeric;
  IF v_price IS NULL OR v_price <= 0 OR v_price > 1000000 THEN
    RAISE EXCEPTION 'invalid_order_price';
  END IF;
  IF NULLIF(p_order_data->>'package_id', '') IS NULL THEN
    RAISE EXCEPTION 'package_required';
  END IF;
  IF COALESCE(p_order_data->>'status', '') <> 'new' THEN
    RAISE EXCEPTION 'invalid_wallet_order_status';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_idempotency_key::text, 0));
  SELECT id INTO v_existing_id
  FROM public.orders
  WHERE telegram_idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.orders
      WHERE id = v_existing_id AND bot_user_id = p_bot_user_id AND paid_from_wallet = true
    ) THEN
      RAISE EXCEPTION 'idempotency_key_conflict';
    END IF;
    RETURN pg_catalog.jsonb_build_object('order_id', v_existing_id, 'replayed', true);
  END IF;

  SELECT * INTO v_bot_user
  FROM public.bot_users
  WHERE id = p_bot_user_id
  FOR SHARE;
  IF NOT FOUND OR v_bot_user.is_blocked THEN
    RAISE EXCEPTION 'account_unavailable';
  END IF;

  INSERT INTO public.wallets (bot_user_id)
  VALUES (p_bot_user_id)
  ON CONFLICT (bot_user_id) DO NOTHING;

  SELECT * INTO v_wallet
  FROM public.wallets
  WHERE bot_user_id = p_bot_user_id
  FOR UPDATE;
  IF NOT FOUND OR v_wallet.balance < v_price THEN
    RAISE EXCEPTION 'insufficient_wallet_balance';
  END IF;

  v_coupon_code := NULLIF(p_order_data->>'coupon_code', '');
  IF v_coupon_code IS NOT NULL THEN
    UPDATE public.discount_coupons
    SET used_count = used_count + 1
    WHERE pg_catalog.upper(code) = pg_catalog.upper(v_coupon_code)
      AND is_active = true
      AND (expires_at IS NULL OR expires_at > pg_catalog.now())
      AND (max_uses IS NULL OR used_count < max_uses)
    RETURNING id INTO v_coupon_id;
    IF v_coupon_id IS NULL THEN
      RAISE EXCEPTION 'coupon_no_longer_available';
    END IF;
  END IF;

  INSERT INTO public.orders (
    bot_user_id, package_id, service_id, status, quantity, selected_modifiers,
    base_amount, final_price, commission_rate, commission_amount, booster_profit,
    estimated_hours, notes, coupon_code, coupon_discount, payment_method_id,
    paid_from_wallet, telegram_idempotency_key, referred_by_bot_user_id
  ) VALUES (
    p_bot_user_id,
    (p_order_data->>'package_id')::uuid,
    NULLIF(p_order_data->>'service_id', '')::uuid,
    'new',
    COALESCE(NULLIF(p_order_data->>'quantity', '')::numeric, 1),
    COALESCE(p_order_data->'selected_modifiers', '[]'::jsonb),
    pg_catalog.round(COALESCE(NULLIF(p_order_data->>'base_amount', '')::numeric, 0), 2),
    v_price,
    COALESCE(NULLIF(p_order_data->>'commission_rate', '')::numeric, 15),
    pg_catalog.round(COALESCE(NULLIF(p_order_data->>'commission_amount', '')::numeric, 0), 2),
    pg_catalog.round(COALESCE(NULLIF(p_order_data->>'booster_profit', '')::numeric, 0), 2),
    NULLIF(p_order_data->>'estimated_hours', '')::integer,
    NULLIF(p_order_data->>'notes', ''),
    v_coupon_code,
    pg_catalog.round(COALESCE(NULLIF(p_order_data->>'coupon_discount', '')::numeric, 0), 2),
    NULL,
    true,
    p_idempotency_key,
    NULLIF(p_order_data->>'referred_by_bot_user_id', '')::uuid
  )
  RETURNING id INTO v_order_id;

  UPDATE public.wallets
  SET balance = balance - v_price, updated_at = pg_catalog.now()
  WHERE id = v_wallet.id
  RETURNING balance INTO v_price;

  INSERT INTO public.wallet_transactions (
    wallet_id, bot_user_id, transaction_type, amount, balance_after,
    reference_type, reference_id, idempotency_key, metadata
  ) VALUES (
    v_wallet.id, p_bot_user_id, 'wallet_debit',
    (p_order_data->>'final_price')::numeric, v_price,
    'order', v_order_id, 'order:' || v_order_id::text || ':wallet-debit',
    pg_catalog.jsonb_build_object('source', 'telegram')
  );

  SELECT r.referrer_bot_user_id INTO v_referrer
  FROM public.referrals r
  WHERE r.referred_bot_user_id = p_bot_user_id
    AND r.referrer_bot_user_id IS DISTINCT FROM p_bot_user_id
  LIMIT 1;

  IF v_referrer IS NOT NULL THEN
    SELECT commission_rate INTO v_referral_rate
    FROM public.referral_codes
    WHERE bot_user_id = v_referrer AND is_active = true
    LIMIT 1;
    v_referral_rate := COALESCE(v_referral_rate, 5);
    IF v_referral_rate < 0 OR v_referral_rate > 100 THEN
      RAISE EXCEPTION 'invalid_referral_rate';
    END IF;
    v_referral_amount := pg_catalog.round(
      (p_order_data->>'final_price')::numeric * v_referral_rate / 100.0, 2
    );
    IF v_referral_amount > 0 THEN
      INSERT INTO public.referral_earnings (
        referrer_bot_user_id, order_id, amount, commission_rate, source_type
      ) VALUES (
        v_referrer, v_order_id, v_referral_amount, v_referral_rate, 'order'
      );
    END IF;
  END IF;

  RETURN pg_catalog.jsonb_build_object('order_id', v_order_id, 'final_price', pg_catalog.round((p_order_data->>'final_price')::numeric, 2), 'replayed', false);
END;
$$;

CREATE OR REPLACE FUNCTION public.telegram_complete_order(
  p_order_id uuid,
  p_bot_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_wallet public.wallets%ROWTYPE;
  v_new_xp integer;
  v_new_level integer;
  v_new_badge text;
BEGIN
  IF p_order_id IS NULL OR p_bot_user_id IS NULL THEN
    RAISE EXCEPTION 'invalid_request';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id AND bot_user_id = p_bot_user_id
  FOR UPDATE;
  IF NOT FOUND OR v_order.status <> 'delivered' THEN
    RETURN pg_catalog.jsonb_build_object('completed', false, 'reason', 'not_delivered_or_not_owner');
  END IF;

  UPDATE public.orders
  SET status = 'completed', updated_at = pg_catalog.now()
  WHERE id = p_order_id AND status = 'delivered';

  IF v_order.assigned_booster_id IS NOT NULL AND v_order.booster_profit > 0 THEN
    INSERT INTO public.wallets (bot_user_id, balance, total_earned)
    VALUES (v_order.assigned_booster_id, v_order.booster_profit, v_order.booster_profit)
    ON CONFLICT (bot_user_id) DO UPDATE
    SET balance = public.wallets.balance + EXCLUDED.balance,
        total_earned = public.wallets.total_earned + EXCLUDED.total_earned,
        updated_at = pg_catalog.now()
    RETURNING * INTO v_wallet;

    INSERT INTO public.wallet_transactions (
      wallet_id, bot_user_id, transaction_type, amount, balance_after,
      reference_type, reference_id, idempotency_key, metadata
    ) VALUES (
      v_wallet.id, v_order.assigned_booster_id, 'booster_credit',
      v_order.booster_profit, v_wallet.balance,
      'order', v_order.id, 'order:' || v_order.id::text || ':booster-credit',
      pg_catalog.jsonb_build_object('source', 'telegram')
    );

    INSERT INTO public.booster_gamification (bot_user_id)
    VALUES (v_order.assigned_booster_id)
    ON CONFLICT (bot_user_id) DO NOTHING;

    UPDATE public.booster_gamification
    SET xp = xp + 100,
        monthly_xp = monthly_xp + 100,
        level = pg_catalog.floor((xp + 100)::numeric / 500)::integer + 1,
        badge = CASE
          WHEN pg_catalog.floor((xp + 100)::numeric / 500)::integer + 1 >= 15 THEN 'diamond'
          WHEN pg_catalog.floor((xp + 100)::numeric / 500)::integer + 1 >= 10 THEN 'gold'
          WHEN pg_catalog.floor((xp + 100)::numeric / 500)::integer + 1 >= 5 THEN 'silver'
          ELSE 'bronze'
        END,
        total_orders_completed = total_orders_completed + 1,
        total_earnings = total_earnings + v_order.booster_profit,
        streak_days = streak_days + 1,
        updated_at = pg_catalog.now()
    WHERE bot_user_id = v_order.assigned_booster_id;
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'completed', true,
    'booster_user_id', v_order.assigned_booster_id,
    'booster_profit', v_order.booster_profit
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.telegram_create_withdrawal(
  p_bot_user_id uuid,
  p_wallet_id uuid,
  p_amount numeric,
  p_method text,
  p_details text,
  p_idempotency_key uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_existing_id uuid;
  v_wallet public.wallets%ROWTYPE;
  v_request_id uuid;
BEGIN
  IF p_bot_user_id IS NULL OR p_wallet_id IS NULL OR p_idempotency_key IS NULL
     OR p_amount IS NULL OR p_amount <= 0 OR p_amount > 1000000 OR p_amount <> pg_catalog.round(p_amount, 2)
     OR p_method NOT IN ('vodafone', 'instapay', 'bank', 'usdt')
     OR p_details IS NULL OR pg_catalog.length(pg_catalog.btrim(p_details)) < 3
     OR pg_catalog.length(p_details) > 500 THEN
    RAISE EXCEPTION 'invalid_withdrawal_request';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_idempotency_key::text, 0));
  SELECT id INTO v_existing_id
  FROM public.withdraw_requests
  WHERE idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.withdraw_requests
      WHERE id = v_existing_id AND bot_user_id = p_bot_user_id AND wallet_id = p_wallet_id
    ) THEN
      RAISE EXCEPTION 'idempotency_key_conflict';
    END IF;
    RETURN pg_catalog.jsonb_build_object('withdraw_request_id', v_existing_id, 'replayed', true);
  END IF;

  SELECT * INTO v_wallet
  FROM public.wallets
  WHERE id = p_wallet_id AND bot_user_id = p_bot_user_id
  FOR UPDATE;
  IF NOT FOUND OR v_wallet.balance < p_amount THEN
    RAISE EXCEPTION 'wallet_not_owned_or_insufficient_balance';
  END IF;

  INSERT INTO public.withdraw_requests (
    bot_user_id, wallet_id, amount, payment_method, payment_details, status, idempotency_key
  ) VALUES (
    p_bot_user_id, p_wallet_id, p_amount, p_method, pg_catalog.btrim(p_details), 'pending', p_idempotency_key
  ) RETURNING id INTO v_request_id;

  UPDATE public.wallets
  SET balance = balance - p_amount,
      pending_withdrawal = pending_withdrawal + p_amount,
      updated_at = pg_catalog.now()
  WHERE id = p_wallet_id
  RETURNING balance INTO v_wallet.balance;

  INSERT INTO public.wallet_transactions (
    wallet_id, bot_user_id, transaction_type, amount, balance_after,
    reference_type, reference_id, idempotency_key, metadata
  ) VALUES (
    p_wallet_id, p_bot_user_id, 'withdrawal_hold', p_amount, v_wallet.balance,
    'withdrawal', v_request_id, 'withdrawal:' || v_request_id::text || ':hold',
    pg_catalog.jsonb_build_object('method', p_method)
  );

  RETURN pg_catalog.jsonb_build_object('withdraw_request_id', v_request_id, 'replayed', false);
END;
$$;

CREATE OR REPLACE FUNCTION public.telegram_cancel_order(
  p_order_id uuid,
  p_bot_user_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_order public.orders%ROWTYPE;
  v_wallet public.wallets%ROWTYPE;
BEGIN
  IF p_order_id IS NULL OR p_bot_user_id IS NULL THEN
    RAISE EXCEPTION 'invalid_request';
  END IF;

  SELECT * INTO v_order
  FROM public.orders
  WHERE id = p_order_id AND bot_user_id = p_bot_user_id
  FOR UPDATE;
  IF NOT FOUND OR v_order.status NOT IN ('new', 'pending_payment') THEN
    RETURN pg_catalog.jsonb_build_object('cancelled', false, 'reason', 'not_cancellable_or_not_owner');
  END IF;

  UPDATE public.orders
  SET status = 'cancelled', updated_at = pg_catalog.now()
  WHERE id = p_order_id;

  IF v_order.paid_from_wallet THEN
    SELECT * INTO v_wallet
    FROM public.wallets
    WHERE bot_user_id = p_bot_user_id
    FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'wallet_missing_for_refund';
    END IF;

    UPDATE public.wallets
    SET balance = balance + v_order.final_price,
        updated_at = pg_catalog.now()
    WHERE id = v_wallet.id
    RETURNING * INTO v_wallet;

    INSERT INTO public.wallet_transactions (
      wallet_id, bot_user_id, transaction_type, amount, balance_after,
      reference_type, reference_id, idempotency_key, metadata
    ) VALUES (
      v_wallet.id, p_bot_user_id, 'wallet_refund', v_order.final_price, v_wallet.balance,
      'order', v_order.id, 'order:' || v_order.id::text || ':wallet-refund',
      pg_catalog.jsonb_build_object('source', 'telegram_cancel')
    );
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'cancelled', true,
    'refunded', v_order.paid_from_wallet,
    'refund_amount', CASE WHEN v_order.paid_from_wallet THEN v_order.final_price ELSE 0 END
  );
END;
$$;

REVOKE ALL ON FUNCTION public.telegram_create_wallet_order(uuid, uuid, jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.telegram_complete_order(uuid, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.telegram_create_withdrawal(uuid, uuid, numeric, text, text, uuid) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.telegram_cancel_order(uuid, uuid) FROM PUBLIC, anon, authenticated;

GRANT EXECUTE ON FUNCTION public.telegram_create_wallet_order(uuid, uuid, jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.telegram_complete_order(uuid, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.telegram_create_withdrawal(uuid, uuid, numeric, text, text, uuid) TO service_role;
GRANT EXECUTE ON FUNCTION public.telegram_cancel_order(uuid, uuid) TO service_role;


CREATE OR REPLACE FUNCTION public.telegram_create_manual_order(
  p_bot_user_id uuid,
  p_idempotency_key uuid,
  p_order_data jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_existing_id uuid;
  v_order_id uuid;
  v_bot_user public.bot_users%ROWTYPE;
  v_price numeric(14,2);
  v_referrer uuid;
  v_referral_rate numeric(8,4);
  v_referral_amount numeric(14,2);
  v_coupon_code text;
  v_coupon_id uuid;
BEGIN
  IF p_bot_user_id IS NULL OR p_idempotency_key IS NULL OR p_order_data IS NULL
     OR pg_catalog.jsonb_typeof(p_order_data) <> 'object' THEN
    RAISE EXCEPTION 'invalid_request';
  END IF;
  IF NULLIF(p_order_data->>'bot_user_id', '')::uuid IS DISTINCT FROM p_bot_user_id THEN
    RAISE EXCEPTION 'order_owner_mismatch';
  END IF;
  v_price := NULLIF(p_order_data->>'final_price', '')::numeric;
  IF v_price IS NULL OR v_price <= 0 OR v_price > 1000000 THEN
    RAISE EXCEPTION 'invalid_order_price';
  END IF;
  IF NULLIF(p_order_data->>'package_id', '') IS NULL
     OR COALESCE(p_order_data->>'status', '') <> 'pending_payment' THEN
    RAISE EXCEPTION 'invalid_manual_order';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_idempotency_key::text, 0));
  SELECT id INTO v_existing_id
  FROM public.orders
  WHERE telegram_idempotency_key = p_idempotency_key;
  IF FOUND THEN
    IF NOT EXISTS (
      SELECT 1 FROM public.orders
      WHERE id = v_existing_id AND bot_user_id = p_bot_user_id AND paid_from_wallet = false
    ) THEN
      RAISE EXCEPTION 'idempotency_key_conflict';
    END IF;
    RETURN pg_catalog.jsonb_build_object('order_id', v_existing_id, 'replayed', true);
  END IF;

  SELECT * INTO v_bot_user
  FROM public.bot_users
  WHERE id = p_bot_user_id
  FOR SHARE;
  IF NOT FOUND OR v_bot_user.is_blocked THEN
    RAISE EXCEPTION 'account_unavailable';
  END IF;

  IF NULLIF(p_order_data->>'payment_method_id', '') IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.payment_methods
    WHERE id = (p_order_data->>'payment_method_id')::uuid AND is_active = true
  ) THEN
    RAISE EXCEPTION 'payment_method_unavailable';
  END IF;

  v_coupon_code := NULLIF(p_order_data->>'coupon_code', '');
  IF v_coupon_code IS NOT NULL THEN
    UPDATE public.discount_coupons
    SET used_count = used_count + 1
    WHERE pg_catalog.upper(code) = pg_catalog.upper(v_coupon_code)
      AND is_active = true
      AND (expires_at IS NULL OR expires_at > pg_catalog.now())
      AND (max_uses IS NULL OR used_count < max_uses)
    RETURNING id INTO v_coupon_id;
    IF v_coupon_id IS NULL THEN
      RAISE EXCEPTION 'coupon_no_longer_available';
    END IF;
  END IF;

  INSERT INTO public.orders (
    bot_user_id, package_id, service_id, status, quantity, selected_modifiers,
    base_amount, final_price, commission_rate, commission_amount, booster_profit,
    estimated_hours, notes, coupon_code, coupon_discount, payment_method_id,
    paid_from_wallet, telegram_idempotency_key, referred_by_bot_user_id
  ) VALUES (
    p_bot_user_id,
    (p_order_data->>'package_id')::uuid,
    NULLIF(p_order_data->>'service_id', '')::uuid,
    'pending_payment',
    COALESCE(NULLIF(p_order_data->>'quantity', '')::numeric, 1),
    COALESCE(p_order_data->'selected_modifiers', '[]'::jsonb),
    pg_catalog.round(COALESCE(NULLIF(p_order_data->>'base_amount', '')::numeric, 0), 2),
    v_price,
    COALESCE(NULLIF(p_order_data->>'commission_rate', '')::numeric, 15),
    pg_catalog.round(COALESCE(NULLIF(p_order_data->>'commission_amount', '')::numeric, 0), 2),
    pg_catalog.round(COALESCE(NULLIF(p_order_data->>'booster_profit', '')::numeric, 0), 2),
    NULLIF(p_order_data->>'estimated_hours', '')::integer,
    NULLIF(p_order_data->>'notes', ''),
    v_coupon_code,
    pg_catalog.round(COALESCE(NULLIF(p_order_data->>'coupon_discount', '')::numeric, 0), 2),
    NULLIF(p_order_data->>'payment_method_id', '')::uuid,
    false,
    p_idempotency_key,
    NULLIF(p_order_data->>'referred_by_bot_user_id', '')::uuid
  )
  RETURNING id INTO v_order_id;

  SELECT r.referrer_bot_user_id INTO v_referrer
  FROM public.referrals r
  WHERE r.referred_bot_user_id = p_bot_user_id
    AND r.referrer_bot_user_id IS DISTINCT FROM p_bot_user_id
  LIMIT 1;

  IF v_referrer IS NOT NULL THEN
    SELECT commission_rate INTO v_referral_rate
    FROM public.referral_codes
    WHERE bot_user_id = v_referrer AND is_active = true
    LIMIT 1;
    v_referral_rate := COALESCE(v_referral_rate, 5);
    IF v_referral_rate < 0 OR v_referral_rate > 100 THEN
      RAISE EXCEPTION 'invalid_referral_rate';
    END IF;
    v_referral_amount := pg_catalog.round(v_price * v_referral_rate / 100.0, 2);
    IF v_referral_amount > 0 THEN
      INSERT INTO public.referral_earnings (
        referrer_bot_user_id, order_id, amount, commission_rate, source_type
      ) VALUES (v_referrer, v_order_id, v_referral_amount, v_referral_rate, 'order');
    END IF;
  END IF;

  RETURN pg_catalog.jsonb_build_object('order_id', v_order_id, 'final_price', v_price, 'replayed', false);
END;
$$;

REVOKE ALL ON FUNCTION public.telegram_create_manual_order(uuid, uuid, jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.telegram_create_manual_order(uuid, uuid, jsonb) TO service_role;


CREATE OR REPLACE FUNCTION public.telegram_process_withdrawal(
  p_request_id uuid,
  p_approve boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_request public.withdraw_requests%ROWTYPE;
  v_wallet public.wallets%ROWTYPE;
  v_new_status text;
BEGIN
  IF p_request_id IS NULL OR p_approve IS NULL THEN
    RAISE EXCEPTION 'invalid_request';
  END IF;

  SELECT * INTO v_request
  FROM public.withdraw_requests
  WHERE id = p_request_id
  FOR UPDATE;
  IF NOT FOUND OR v_request.status <> 'pending' THEN
    RETURN pg_catalog.jsonb_build_object('processed', false, 'reason', 'not_pending');
  END IF;

  SELECT * INTO v_wallet
  FROM public.wallets
  WHERE id = v_request.wallet_id AND bot_user_id = v_request.bot_user_id
  FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'withdrawal_wallet_mismatch';
  END IF;

  IF p_approve THEN
    UPDATE public.wallets
    SET pending_withdrawal = GREATEST(0, pending_withdrawal - v_request.amount),
        total_withdrawn = total_withdrawn + v_request.amount,
        updated_at = pg_catalog.now()
    WHERE id = v_wallet.id
    RETURNING * INTO v_wallet;
    v_new_status := 'approved';

    INSERT INTO public.wallet_transactions (
      wallet_id, bot_user_id, transaction_type, amount, balance_after,
      reference_type, reference_id, idempotency_key, metadata
    ) VALUES (
      v_wallet.id, v_request.bot_user_id, 'withdrawal_settled',
      v_request.amount, v_wallet.balance,
      'withdrawal', v_request.id, 'withdrawal:' || v_request.id::text || ':settled',
      pg_catalog.jsonb_build_object('source', 'telegram_admin')
    );
  ELSE
    UPDATE public.wallets
    SET balance = balance + v_request.amount,
        pending_withdrawal = GREATEST(0, pending_withdrawal - v_request.amount),
        updated_at = pg_catalog.now()
    WHERE id = v_wallet.id
    RETURNING * INTO v_wallet;
    v_new_status := 'rejected';

    INSERT INTO public.wallet_transactions (
      wallet_id, bot_user_id, transaction_type, amount, balance_after,
      reference_type, reference_id, idempotency_key, metadata
    ) VALUES (
      v_wallet.id, v_request.bot_user_id, 'withdrawal_reversal',
      v_request.amount, v_wallet.balance,
      'withdrawal', v_request.id, 'withdrawal:' || v_request.id::text || ':reversal',
      pg_catalog.jsonb_build_object('source', 'telegram_admin')
    );
  END IF;

  UPDATE public.withdraw_requests
  SET status = v_new_status,
      processed_at = pg_catalog.now(),
      updated_at = pg_catalog.now()
  WHERE id = v_request.id;

  RETURN pg_catalog.jsonb_build_object(
    'processed', true,
    'status', v_new_status,
    'bot_user_id', v_request.bot_user_id,
    'amount', v_request.amount
  );
END;
$$;

REVOKE ALL ON FUNCTION public.telegram_process_withdrawal(uuid, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.telegram_process_withdrawal(uuid, boolean) TO service_role;

-- CI-only validation: keep this migration tested against a disposable local Supabase database.
