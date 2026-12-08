-- Harden checkout RPCs after the initial server-side order migration.
-- All pricing, coupon use, and order writes remain in one database transaction.

ALTER TABLE public.order_request_idempotency
  ADD COLUMN IF NOT EXISTS guest_contact_hash text;

CREATE TABLE IF NOT EXISTS public.order_creation_rate_limits (
  actor_hash text PRIMARY KEY,
  window_started_at timestamptz NOT NULL DEFAULT now(),
  request_count integer NOT NULL DEFAULT 0 CHECK (request_count >= 0),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.order_creation_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.order_creation_rate_limits FROM PUBLIC, anon, authenticated;

-- Harden the public read-only RPCs used by checkout.
CREATE OR REPLACE FUNCTION public.get_public_payment_methods()
RETURNS TABLE(id uuid, name text, name_ar text, icon text, instructions text, instructions_ar text, details jsonb, type text, sort_order integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT pm.id, pm.name, pm.name_ar, pm.icon, pm.instructions, pm.instructions_ar, pm.details, pm.type, pm.sort_order
  FROM public.payment_methods AS pm
  WHERE pm.is_active = true
  ORDER BY pm.sort_order
$$;

REVOKE ALL ON FUNCTION public.get_public_payment_methods() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_payment_methods() TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.validate_coupon(_code text, _base_amount numeric)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  c record;
  _discount numeric;
  _normalized_code text := NULLIF(pg_catalog.upper(pg_catalog.btrim(COALESCE(_code, ''))), '');
BEGIN
  IF _normalized_code IS NULL OR pg_catalog.length(_normalized_code) > 64
     OR _base_amount IS NULL OR _base_amount < 0 THEN
    RETURN pg_catalog.jsonb_build_object('valid', false, 'reason', 'invalid_input');
  END IF;

  SELECT dc.id, dc.code, dc.discount_type, dc.discount_value, dc.max_uses,
         dc.used_count, dc.min_order_amount, dc.max_discount_amount,
         dc.is_active, dc.expires_at
  INTO c
  FROM public.discount_coupons AS dc
  WHERE pg_catalog.upper(dc.code) = _normalized_code
    AND dc.is_active = true
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN pg_catalog.jsonb_build_object('valid', false, 'reason', 'not_found');
  END IF;
  IF c.expires_at IS NOT NULL AND c.expires_at <= pg_catalog.now() THEN
    RETURN pg_catalog.jsonb_build_object('valid', false, 'reason', 'expired');
  END IF;
  IF c.max_uses IS NOT NULL AND c.used_count >= c.max_uses THEN
    RETURN pg_catalog.jsonb_build_object('valid', false, 'reason', 'used_up');
  END IF;
  IF _base_amount < COALESCE(c.min_order_amount, 0) THEN
    RETURN pg_catalog.jsonb_build_object('valid', false, 'reason', 'min_order', 'min_order_amount', c.min_order_amount);
  END IF;
  IF c.discount_value < 0 OR COALESCE(c.max_discount_amount, 0) < 0 THEN
    RETURN pg_catalog.jsonb_build_object('valid', false, 'reason', 'invalid_value');
  END IF;

  IF c.discount_type = 'percentage' THEN
    IF c.discount_value > 100 THEN
      RETURN pg_catalog.jsonb_build_object('valid', false, 'reason', 'invalid_value');
    END IF;
    _discount := _base_amount * (c.discount_value / 100.0);
    IF c.max_discount_amount IS NOT NULL THEN
      _discount := LEAST(_discount, c.max_discount_amount);
    END IF;
  ELSIF c.discount_type = 'fixed' THEN
    IF c.discount_value > 1000000 THEN
      RETURN pg_catalog.jsonb_build_object('valid', false, 'reason', 'invalid_value');
    END IF;
    _discount := LEAST(c.discount_value, _base_amount);
  ELSE
    RETURN pg_catalog.jsonb_build_object('valid', false, 'reason', 'invalid_type');
  END IF;

  RETURN pg_catalog.jsonb_build_object(
    'valid', true,
    'code', c.code,
    'discount_type', c.discount_type,
    'discount_value', c.discount_value,
    'discount_amount', pg_catalog.round(_discount, 2)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.validate_coupon(text, numeric) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.validate_coupon(text, numeric) TO anon, authenticated;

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
  _raw_base_amount numeric := 0;
  _stored_coupon_code text := NULL;
  _guest_contact_hash text := CASE WHEN auth.uid() IS NULL THEN pg_catalog.md5(pg_catalog.lower(pg_catalog.btrim(COALESCE(_guest_contact, '')))) ELSE NULL END;
  _actor_hash text;
  _rate_count integer := 0;
  _is_blocked boolean := false;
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
    _guest_contact IS NULL OR pg_catalog.length(pg_catalog.btrim(_guest_contact)) < 3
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
  SELECT i.auth_user_id, i.guest_contact_hash, i.order_id, o.final_price INTO _existing
  FROM public.order_request_idempotency AS i
  JOIN public.orders AS o ON o.id = i.order_id
  WHERE i.request_id = _request;
  IF FOUND THEN
    IF _existing.auth_user_id IS DISTINCT FROM _auth_uid
       OR (_auth_uid IS NULL AND _existing.guest_contact_hash IS NOT NULL AND _existing.guest_contact_hash IS DISTINCT FROM _guest_contact_hash) THEN
      RAISE EXCEPTION 'idempotency_key_conflict';
    END IF;
    RETURN pg_catalog.jsonb_build_object('order_id', _existing.order_id, 'final_price', _existing.final_price, 'replayed', true);
  END IF;

  _actor_hash := CASE WHEN _auth_uid IS NOT NULL
    THEN pg_catalog.md5('user:' || _auth_uid::text)
    ELSE pg_catalog.md5('guest:' || _guest_contact_hash)
  END;
  INSERT INTO public.order_creation_rate_limits AS rl (actor_hash, window_started_at, request_count, updated_at)
  VALUES (_actor_hash, pg_catalog.now(), 1, pg_catalog.now())
  ON CONFLICT (actor_hash) DO UPDATE
  SET window_started_at = CASE WHEN rl.window_started_at <= pg_catalog.now() - interval '10 minutes' THEN pg_catalog.now() ELSE rl.window_started_at END,
      request_count = CASE WHEN rl.window_started_at <= pg_catalog.now() - interval '10 minutes' THEN 1 ELSE rl.request_count + 1 END,
      updated_at = pg_catalog.now()
  RETURNING request_count INTO _rate_count;
  IF _rate_count > 10 THEN
    RAISE EXCEPTION 'order_rate_limited';
  END IF;

  SELECT s.id, s.game_id, s.name, s.pricing_type, s.base_price, s.min_price, s.max_price,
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
     OR COALESCE(_service.min_price, 0) < 0
     OR (_service.max_price IS NOT NULL AND _service.max_price < COALESCE(_service.min_price, 0))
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

  _raw_base_amount := _service.base_price;
  IF _service.pricing_type IN ('perUnit', 'range') THEN
    IF _quantity <> pg_catalog.trunc(_quantity) THEN
      RAISE EXCEPTION 'quantity_must_be_integer';
    END IF;
    IF _service.max_price IS NULL AND _quantity > 100 THEN
      RAISE EXCEPTION 'quantity_limit_exceeded';
    END IF;
    _raw_base_amount := _raw_base_amount * _quantity;
  ELSIF _service.pricing_type = 'fixed' THEN
    IF _quantity <> 1 THEN
      RAISE EXCEPTION 'fixed_service_quantity_must_be_one';
    END IF;
  ELSE
    RAISE EXCEPTION 'unsupported_pricing_type';
  END IF;
  IF _raw_base_amount < COALESCE(_service.min_price, 0) THEN
    RAISE EXCEPTION 'service_min_price_not_met';
  END IF;
  IF _service.max_price IS NOT NULL AND _raw_base_amount > _service.max_price THEN
    RAISE EXCEPTION 'service_max_price_exceeded';
  END IF;
  _base_amount := _raw_base_amount * COALESCE(_service.difficulty_multiplier, 1);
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

  _final_price := GREATEST(pg_catalog.round(_subtotal - _coupon_discount, 2), 0);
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

  SELECT b.is_blocked INTO _is_blocked
  FROM public.bot_users AS b
  WHERE b.id = _bot_user_id;
  IF COALESCE(_is_blocked, false) THEN
    RAISE EXCEPTION 'account_blocked';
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

  INSERT INTO public.order_request_idempotency (request_id, auth_user_id, order_id, guest_contact_hash)
  VALUES (_request, _auth_uid, _order_id, _guest_contact_hash);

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
