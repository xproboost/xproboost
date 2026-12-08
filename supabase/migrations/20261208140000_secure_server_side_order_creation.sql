-- Secure, atomic order creation. Prices and commissions are derived from trusted database rows.
-- Client input is limited to service selection, quantity, active modifier IDs, coupon code,
-- optional payment method, notes, guest contact details, and an idempotency key.

ALTER TABLE public.bot_users
  ALTER COLUMN telegram_id DROP NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS bot_users_linked_auth_user_id_uidx
  ON public.bot_users (linked_auth_user_id)
  WHERE linked_auth_user_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.order_request_idempotency (
  request_id uuid PRIMARY KEY,
  auth_user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.order_request_idempotency ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.order_request_idempotency FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.create_order(
  _service_id uuid,
  _quantity numeric DEFAULT 1,
  _selected_modifiers jsonb DEFAULT '[]'::jsonb,
  _coupon_code text DEFAULT NULL,
  _payment_method_id uuid DEFAULT NULL,
  _notes text DEFAULT NULL,
  _guest_name text DEFAULT NULL,
  _guest_contact text DEFAULT NULL,
  _request_id uuid DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  _auth_uid uuid := auth.uid();
  _request uuid := _request_id;
  _existing record;
  _service record;
  _coupon record;
  _bot_user_id uuid;
  _package_id uuid;
  _order_id uuid;
  _requested_modifier_count integer := 0;
  _modifier_count integer := 0;
  _matched_modifier_count integer := 0;
  _modifier_percent numeric := 0;
  _base_amount numeric := 0;
  _modifier_amount numeric := 0;
  _subtotal numeric := 0;
  _coupon_discount numeric := 0;
  _final_price numeric := 0;
  _commission_amount numeric := 0;
  _booster_profit numeric := 0;
  _commission_rate numeric := 0;
  _stored_coupon_code text := NULL;
  _normalized_coupon text := NULLIF(upper(trim(COALESCE(_coupon_code, ''))), '');
BEGIN
  IF _request IS NULL THEN
    RAISE EXCEPTION 'request_id_required';
  END IF;
  IF _service_id IS NULL THEN
    RAISE EXCEPTION 'service_required';
  END IF;
  IF _quantity IS NULL OR _quantity <= 0 OR _quantity > 100000 THEN
    RAISE EXCEPTION 'invalid_quantity';
  END IF;
  IF _selected_modifiers IS NULL OR pg_catalog.jsonb_typeof(_selected_modifiers) <> 'array' THEN
    RAISE EXCEPTION 'invalid_modifiers';
  END IF;
  SELECT pg_catalog.jsonb_array_length(_selected_modifiers) INTO _requested_modifier_count;
  IF _requested_modifier_count > 10 THEN
    RAISE EXCEPTION 'too_many_modifiers';
  END IF;
  IF _notes IS NOT NULL AND pg_catalog.length(_notes) > 2000 THEN
    RAISE EXCEPTION 'notes_too_long';
  END IF;
  IF _auth_uid IS NULL AND (
    _guest_contact IS NULL OR pg_catalog.length(pg_catalog.trim(_guest_contact)) < 3
  ) THEN
    RAISE EXCEPTION 'guest_contact_required';
  END IF;
  IF _guest_name IS NOT NULL AND pg_catalog.length(_guest_name) > 120 THEN
    RAISE EXCEPTION 'guest_name_too_long';
  END IF;
  IF _guest_contact IS NOT NULL AND pg_catalog.length(_guest_contact) > 200 THEN
    RAISE EXCEPTION 'guest_contact_too_long';
  END IF;

  -- Serialize retries with the same request key. A retry returns the original order.
  PERFORM pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(_request::text, 0));
  SELECT i.auth_user_id, i.order_id, o.final_price INTO _existing
  FROM public.order_request_idempotency AS i
  JOIN public.orders AS o ON o.id = i.order_id
  WHERE i.request_id = _request;
  IF FOUND THEN
    IF _existing.auth_user_id IS DISTINCT FROM _auth_uid THEN
      RAISE EXCEPTION 'idempotency_key_conflict';
    END IF;
    RETURN pg_catalog.jsonb_build_object('order_id', _existing.order_id, 'final_price', _existing.final_price, 'replayed', true);
  END IF;

  SELECT s.id, s.game_id, s.name, s.pricing_type, s.base_price,
         s.commission_rate, s.difficulty_multiplier, s.is_active
  INTO _service
  FROM public.services AS s
  JOIN public.games AS g ON g.id = s.game_id AND g.is_active = true
  WHERE s.id = _service_id AND s.is_active = true
  FOR SHARE OF s, g;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'service_unavailable';
  END IF;

  IF _service.base_price < 0
     OR COALESCE(_service.difficulty_multiplier, 1) < 0
     OR COALESCE(_service.commission_rate, 15) < 0
     OR COALESCE(_service.commission_rate, 15) > 100 THEN
    RAISE EXCEPTION 'invalid_service_pricing';
  END IF;

  SELECT pg_catalog.count(*)::integer,
         COALESCE(pg_catalog.sum(dm.percentage_increase), 0),
         pg_catalog.count(DISTINCT dm.id)::integer
  INTO _modifier_count, _modifier_percent, _matched_modifier_count
  FROM pg_catalog.jsonb_array_elements_text(_selected_modifiers) AS requested(value)
  JOIN public.dynamic_modifiers AS dm
    ON dm.id = requested.value::uuid AND dm.is_active = true;
  IF _requested_modifier_count <> _matched_modifier_count OR _modifier_count <> _matched_modifier_count THEN
    RAISE EXCEPTION 'modifier_unavailable';
  END IF;
  IF _modifier_percent < 0 OR _modifier_percent > 500 THEN
    RAISE EXCEPTION 'invalid_modifier_total';
  END IF;

  _base_amount := _service.base_price;
  IF _service.pricing_type IN ('perUnit', 'range') THEN
    _base_amount := _base_amount * _quantity;
  ELSIF _service.pricing_type <> 'fixed' THEN
    RAISE EXCEPTION 'unsupported_pricing_type';
  END IF;
  _base_amount := _base_amount * COALESCE(_service.difficulty_multiplier, 1);
  _modifier_amount := _base_amount * (_modifier_percent / 100.0);
  _subtotal := pg_catalog.round(_base_amount + _modifier_amount, 2);

  IF _normalized_coupon IS NOT NULL THEN
    SELECT c.id, c.code, c.discount_type, c.discount_value, c.max_uses,
           c.used_count, c.min_order_amount, c.max_discount_amount,
           c.is_active, c.expires_at
    INTO _coupon
    FROM public.discount_coupons AS c
    WHERE pg_catalog.upper(c.code) = _normalized_coupon
    FOR UPDATE;
    IF NOT FOUND THEN
      RAISE EXCEPTION 'coupon_invalid';
    END IF;
    IF NOT _coupon.is_active THEN
      RAISE EXCEPTION 'coupon_invalid';
    END IF;
    _stored_coupon_code := _coupon.code;
    IF _coupon.expires_at IS NOT NULL AND _coupon.expires_at <= pg_catalog.now() THEN
      RAISE EXCEPTION 'coupon_expired';
    END IF;
    IF _coupon.max_uses IS NOT NULL AND _coupon.used_count >= _coupon.max_uses THEN
      RAISE EXCEPTION 'coupon_exhausted';
    END IF;
    IF _subtotal < COALESCE(_coupon.min_order_amount, 0) THEN
      RAISE EXCEPTION 'coupon_min_order_not_met';
    END IF;
    IF _coupon.discount_value < 0 OR _coupon.max_discount_amount < 0 THEN
      RAISE EXCEPTION 'coupon_invalid_value';
    END IF;
    IF _coupon.discount_type = 'percentage' THEN
      IF _coupon.discount_value > 100 THEN
        RAISE EXCEPTION 'coupon_invalid_value';
      END IF;
      _coupon_discount := _subtotal * (_coupon.discount_value / 100.0);
      IF _coupon.max_discount_amount IS NOT NULL THEN
        _coupon_discount := LEAST(_coupon_discount, _coupon.max_discount_amount);
      END IF;
    ELSIF _coupon.discount_type = 'fixed' THEN
      _coupon_discount := LEAST(_coupon.discount_value, _subtotal);
    ELSE
      RAISE EXCEPTION 'coupon_invalid_type';
    END IF;
    IF _coupon.discount_type = 'fixed' AND _coupon.discount_value > 1000000 THEN
      RAISE EXCEPTION 'coupon_invalid_value';
    END IF;
  END IF;

  _final_price := GREATEST(pg_catalog.round(_subtotal - _coupon_discount, 2), 5);
  _commission_rate := COALESCE(_service.commission_rate, 15);
  _commission_amount := pg_catalog.round(_final_price * (_commission_rate / 100.0), 2);
  _booster_profit := pg_catalog.round(_final_price - _commission_amount, 2);

  IF _payment_method_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.payment_methods AS pm
    WHERE pm.id = _payment_method_id AND pm.is_active = true
  ) THEN
    RAISE EXCEPTION 'payment_method_unavailable';
  END IF;

  IF _auth_uid IS NOT NULL THEN
    INSERT INTO public.bot_users (telegram_id, username, first_name, user_type, linked_auth_user_id)
    VALUES (
      NULL,
      NULL,
      COALESCE(NULLIF(_guest_name, ''), 'Web Client'),
      'client',
      _auth_uid
    )
    ON CONFLICT (linked_auth_user_id) WHERE linked_auth_user_id IS NOT NULL
    DO UPDATE SET updated_at = pg_catalog.now()
    RETURNING id INTO _bot_user_id;
  ELSE
    INSERT INTO public.bot_users (telegram_id, username, first_name, user_type)
    VALUES (
      NULL,
      'guest_' || _request::text,
      COALESCE(NULLIF(_guest_name, ''), 'ضيف'),
      'client'
    )
    RETURNING id INTO _bot_user_id;
  END IF;

  SELECT p.id INTO _package_id
  FROM public.packages AS p
  WHERE p.game_id = _service.game_id AND p.is_active = true
  ORDER BY p.created_at, p.id
  LIMIT 1;
  IF _package_id IS NULL THEN
    INSERT INTO public.packages (game_id, name, price)
    VALUES (_service.game_id, 'خدمة: ' || _service.name, _final_price)
    RETURNING id INTO _package_id;
  END IF;

  INSERT INTO public.orders (
    bot_user_id, package_id, service_id, quantity, selected_modifiers,
    base_amount, final_price, commission_rate, commission_amount, booster_profit,
    notes, status, coupon_code, coupon_discount, payment_method_id,
    guest_name, guest_contact
  ) VALUES (
    _bot_user_id, _package_id, _service.id, _quantity, _selected_modifiers,
    pg_catalog.round(_base_amount + _modifier_amount, 2), _final_price,
    _commission_rate, _commission_amount, _booster_profit,
    NULLIF(_notes, ''), 'pending_payment', _stored_coupon_code, _coupon_discount,
    _payment_method_id, NULLIF(_guest_name, ''), NULLIF(_guest_contact, '')
  )
  RETURNING id INTO _order_id;

  IF _normalized_coupon IS NOT NULL THEN
    UPDATE public.discount_coupons
    SET used_count = used_count + 1
    WHERE id = _coupon.id;
  END IF;

  INSERT INTO public.order_request_idempotency (request_id, auth_user_id, order_id)
  VALUES (_request, _auth_uid, _order_id);

  RETURN pg_catalog.jsonb_build_object(
    'order_id', _order_id,
    'bot_user_id', _bot_user_id,
    'base_amount', pg_catalog.round(_base_amount + _modifier_amount, 2),
    'final_price', _final_price,
    'commission_amount', _commission_amount,
    'booster_profit', _booster_profit,
    'coupon_discount', _coupon_discount,
    'replayed', false
  );
END;
$$;

REVOKE ALL ON FUNCTION public.create_order(uuid, numeric, jsonb, text, uuid, text, text, text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.create_order(uuid, numeric, jsonb, text, uuid, text, text, text, uuid) TO anon, authenticated;

-- Disable the old RPC that trusted client-submitted monetary values.
REVOKE EXECUTE ON FUNCTION public.guest_create_order(jsonb) FROM PUBLIC, anon, authenticated;
