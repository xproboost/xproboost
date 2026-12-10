-- Unify website and Telegram order creation through the same pricing and idempotency engine.
ALTER TABLE public.packages
  ADD COLUMN IF NOT EXISTS service_id uuid REFERENCES public.services(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS packages_service_id_unique
  ON public.packages(service_id)
  WHERE service_id IS NOT NULL;

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS quantity_discount_percentage numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS quantity_discount_amount numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS referred_by_bot_user_id uuid REFERENCES public.bot_users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS referral_commission_rate numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS referral_commission_amount numeric NOT NULL DEFAULT 0;

CREATE OR REPLACE FUNCTION public.create_order(_service_id uuid, _quantity numeric DEFAULT 1, _selected_modifiers jsonb DEFAULT '[]'::jsonb, _coupon_code text DEFAULT NULL::text, _payment_method_id uuid DEFAULT NULL::uuid, _notes text DEFAULT NULL::text, _guest_name text DEFAULT NULL::text, _guest_contact text DEFAULT NULL::text, _request_id uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  _quantity_discount_percentage numeric := 0;
  _quantity_discount_amount numeric := 0;
  _coupon_discount numeric := 0;
  _referrer_bot_user_id uuid;
  _referral_rate numeric := 0;
  _referral_commission_amount numeric := 0;
  _package_is_active boolean;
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
  IF _auth_uid IS NULL THEN
    RAISE EXCEPTION 'authentication_required';
  END IF;
  IF NOT private.user_has_role(_auth_uid, 'client'::public.app_role)
     AND NOT private.user_has_role(_auth_uid, 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'client_role_required';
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

  SELECT COALESCE(dt.discount_percentage, 0)
  INTO _quantity_discount_percentage
  FROM public.discount_tiers AS dt
  WHERE dt.is_active = true
    AND _quantity >= dt.min_quantity
    AND (dt.max_quantity IS NULL OR _quantity <= dt.max_quantity)
  ORDER BY dt.min_quantity DESC, dt.sort_order DESC, dt.created_at DESC
  LIMIT 1
  FOR SHARE;

  _quantity_discount_percentage := COALESCE(_quantity_discount_percentage, 0);
  IF _quantity_discount_percentage < 0 OR _quantity_discount_percentage > 100 THEN
    RAISE EXCEPTION 'invalid_quantity_discount';
  END IF;
  _quantity_discount_amount := pg_catalog.round(_subtotal * (_quantity_discount_percentage / 100.0), 2);
  _subtotal := GREATEST(pg_catalog.round(_subtotal - _quantity_discount_amount, 2), 0);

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

  -- Preserve the same minimum order value used by the Telegram and website price previews.
  _coupon_discount := LEAST(_coupon_discount, GREATEST(_subtotal - 5, 0));
  _final_price := GREATEST(pg_catalog.round(_subtotal - _coupon_discount, 2), 5);
  _commission_rate := COALESCE(_service.commission_rate, 15);
  _commission_amount := pg_catalog.round(_final_price * (_commission_rate / 100.0), 2);
  _booster_profit := pg_catalog.round(_final_price - _commission_amount, 2);

  IF _payment_method_id IS NULL THEN
    RAISE EXCEPTION 'payment_method_required';
  END IF;

  IF NOT EXISTS (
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

  SELECT r.referrer_bot_user_id, rc.commission_rate
  INTO _referrer_bot_user_id, _referral_rate
  FROM public.referrals AS r
  JOIN public.referral_codes AS rc
    ON rc.bot_user_id = r.referrer_bot_user_id
   AND rc.is_active = true
  JOIN public.bot_users AS referrer
    ON referrer.id = r.referrer_bot_user_id
   AND referrer.linked_auth_user_id IS NOT NULL
  JOIN public.user_roles AS marketer_role
    ON marketer_role.user_id = referrer.linked_auth_user_id
   AND marketer_role.role = 'marketer'::public.app_role
  WHERE r.referred_bot_user_id = _bot_user_id
  ORDER BY r.created_at DESC
  LIMIT 1;

  -- Resolve the referral only after the customer's canonical bot profile exists.
  -- Snapshot the capped rate and amount before inserting the order.
  IF _referrer_bot_user_id IS NOT NULL THEN
    IF COALESCE(_referral_rate, 0) < 0 THEN
      RAISE EXCEPTION 'invalid_referral_commission_rate';
    END IF;
    _referral_rate := LEAST(COALESCE(_referral_rate, 0), _commission_rate);
    _referral_commission_amount := pg_catalog.round(_final_price * (_referral_rate / 100.0), 2);
  ELSE
    _referral_rate := 0;
    _referral_commission_amount := 0;
  END IF;

  SELECT p.id, p.is_active
  INTO _package_id, _package_is_active
  FROM public.packages AS p
  WHERE p.service_id = _service.id
  FOR UPDATE;

  IF FOUND AND NOT _package_is_active THEN
    RAISE EXCEPTION 'service_package_inactive';
  END IF;

  IF _package_id IS NULL THEN
    INSERT INTO public.packages (game_id, service_id, name, price)
    VALUES (_service.game_id, _service.id, 'خدمة: ' || _service.name, _service.base_price)
    RETURNING id INTO _package_id;
  END IF;

  INSERT INTO public.orders (
    bot_user_id, package_id, service_id, quantity, selected_modifiers,
    base_amount, quantity_discount_percentage, quantity_discount_amount,
    final_price, commission_rate, commission_amount, booster_profit,
    referred_by_bot_user_id, referral_commission_rate, referral_commission_amount,
    notes, status, coupon_code, coupon_discount, payment_method_id,
    guest_name, guest_contact
  ) VALUES (
    _bot_user_id, _package_id, _service.id, _quantity, _selected_modifiers,
    pg_catalog.round(_base_amount + _modifier_amount, 2),
    _quantity_discount_percentage, _quantity_discount_amount,
    _final_price, _commission_rate, _commission_amount, _booster_profit,
    _referrer_bot_user_id, COALESCE(_referral_rate, 0), _referral_commission_amount,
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
    'quantity_discount_percentage', _quantity_discount_percentage,
    'quantity_discount_amount', _quantity_discount_amount,
    'referral_commission_amount', _referral_commission_amount,
    'replayed', false
  );
END;
$function$;



REVOKE ALL ON FUNCTION public.create_order(uuid, numeric, jsonb, text, uuid, text, text, text, uuid)
  FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_order(uuid, numeric, jsonb, text, uuid, text, text, text, uuid)
  TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.create_order_from_bot(
  _bot_user_id uuid,
  _service_id uuid,
  _quantity numeric,
  _selected_modifiers jsonb,
  _coupon_code text,
  _payment_method_id uuid,
  _notes text,
  _request_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid;
  v_original_claim_sub text;
  v_original_claim_role text;
  v_original_claims text;
  v_result jsonb;
BEGIN
  IF auth.role() IS DISTINCT FROM 'service_role' THEN
    RAISE EXCEPTION 'service_role_required' USING ERRCODE = '42501';
  END IF;

  SELECT b.linked_auth_user_id
  INTO v_user_id
  FROM public.bot_users b
  WHERE b.id = _bot_user_id
    AND b.is_blocked = false
  FOR SHARE;

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'site_account_link_required';
  END IF;

  -- Preserve the trusted caller context: the canonical creator needs the linked
  -- customer's identity, but a service-role RPC may be retried in the same transaction.
  v_original_claim_sub := pg_catalog.current_setting('request.jwt.claim.sub', true);
  v_original_claim_role := pg_catalog.current_setting('request.jwt.claim.role', true);
  v_original_claims := pg_catalog.current_setting('request.jwt.claims', true);

  PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_user_id::text, true);
  PERFORM pg_catalog.set_config('request.jwt.claim.role', 'authenticated', true);

  v_result := public.create_order(
    _service_id,
    _quantity,
    COALESCE(_selected_modifiers, '[]'::jsonb),
    _coupon_code,
    _payment_method_id,
    _notes,
    NULL,
    NULL,
    _request_id
  );

  PERFORM pg_catalog.set_config('request.jwt.claim.sub', COALESCE(v_original_claim_sub, ''), true);
  PERFORM pg_catalog.set_config('request.jwt.claim.role', COALESCE(v_original_claim_role, ''), true);
  PERFORM pg_catalog.set_config('request.jwt.claims', COALESCE(v_original_claims, ''), true);

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION public.create_order_from_bot(uuid, uuid, numeric, jsonb, text, uuid, text, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_order_from_bot(uuid, uuid, numeric, jsonb, text, uuid, text, uuid)
  TO service_role;

CREATE UNIQUE INDEX IF NOT EXISTS referral_earnings_order_referrer_source_unique
  ON public.referral_earnings(order_id, referrer_bot_user_id, source_type)
  WHERE order_id IS NOT NULL;

CREATE OR REPLACE FUNCTION private.record_completed_order_referral()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF OLD.status = 'delivered'
     AND NEW.status = 'completed'
     AND NEW.referred_by_bot_user_id IS NOT NULL
     AND NEW.referral_commission_amount > 0 THEN
    INSERT INTO public.referral_earnings (
      referrer_bot_user_id, order_id, amount, commission_rate, source_type
    )
    VALUES (
      NEW.referred_by_bot_user_id,
      NEW.id,
      NEW.referral_commission_amount,
      NEW.referral_commission_rate,
      'order'
    )
    ON CONFLICT (order_id, referrer_bot_user_id, source_type)
      WHERE order_id IS NOT NULL
    DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.record_completed_order_referral() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS trg_record_completed_order_referral ON public.orders;
CREATE TRIGGER trg_record_completed_order_referral
  AFTER UPDATE OF status ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION private.record_completed_order_referral();

