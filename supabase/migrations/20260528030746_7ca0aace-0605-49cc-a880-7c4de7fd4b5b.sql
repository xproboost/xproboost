
CREATE OR REPLACE FUNCTION public.guest_create_order(_payload jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _bot_user_id uuid;
  _order_id uuid;
  _package_id uuid;
  _coupon_code text;
  _guest_name text := _payload->>'guest_name';
  _guest_contact text := _payload->>'guest_contact';
  _service_id uuid := NULLIF(_payload->>'service_id','')::uuid;
  _game_id uuid := NULLIF(_payload->>'game_id','')::uuid;
  _quantity numeric := COALESCE((_payload->>'quantity')::numeric, 1);
  _base_amount numeric := COALESCE((_payload->>'base_amount')::numeric, 0);
  _final_price numeric := COALESCE((_payload->>'final_price')::numeric, 0);
  _commission_rate numeric := COALESCE((_payload->>'commission_rate')::numeric, 15);
  _commission_amount numeric := COALESCE((_payload->>'commission_amount')::numeric, 0);
  _booster_profit numeric := COALESCE((_payload->>'booster_profit')::numeric, 0);
  _coupon_discount numeric := COALESCE((_payload->>'coupon_discount')::numeric, 0);
  _payment_method_id uuid := NULLIF(_payload->>'payment_method_id','')::uuid;
  _notes text := _payload->>'notes';
  _service_name text;
  _telegram_id bigint;
  _auth_uid uuid := auth.uid();
BEGIN
  IF _guest_contact IS NULL OR length(trim(_guest_contact)) < 3 THEN
    RAISE EXCEPTION 'guest_contact_required';
  END IF;
  IF _game_id IS NULL THEN
    RAISE EXCEPTION 'game_required';
  END IF;

  -- Reuse existing linked bot_user for signed-in customers
  IF _auth_uid IS NOT NULL THEN
    SELECT id INTO _bot_user_id
      FROM public.bot_users
      WHERE linked_auth_user_id = _auth_uid
      LIMIT 1;
  END IF;

  IF _bot_user_id IS NULL THEN
    _telegram_id := (floor(random() * 9000000000) + 1000000000)::bigint;
    INSERT INTO public.bot_users (telegram_id, username, first_name, user_type, linked_auth_user_id)
    VALUES (
      _telegram_id,
      CASE WHEN _auth_uid IS NOT NULL THEN 'web_' || substr(_auth_uid::text, 1, 8)
           ELSE 'guest_' || extract(epoch from now())::bigint || '_' || substr(md5(random()::text),1,6) END,
      COALESCE(_guest_name, 'ضيف'),
      'client',
      _auth_uid
    )
    RETURNING id INTO _bot_user_id;
  END IF;

  SELECT id INTO _package_id FROM public.packages WHERE game_id = _game_id LIMIT 1;
  IF _package_id IS NULL THEN
    SELECT COALESCE(name, 'خدمة') INTO _service_name FROM public.services WHERE id = _service_id;
    INSERT INTO public.packages (game_id, name, price)
    VALUES (_game_id, COALESCE(_service_name, 'خدمة'), _final_price)
    RETURNING id INTO _package_id;
  END IF;

  INSERT INTO public.orders (
    bot_user_id, package_id, service_id, quantity, selected_modifiers,
    base_amount, final_price, commission_rate, commission_amount, booster_profit,
    notes, status, coupon_code, coupon_discount, payment_method_id, guest_name, guest_contact
  ) VALUES (
    _bot_user_id, _package_id, _service_id, _quantity, COALESCE(_payload->'selected_modifiers','[]'::jsonb),
    _base_amount, _final_price, _commission_rate, _commission_amount, _booster_profit,
    _notes, 'pending_payment', _payload->>'coupon_code', _coupon_discount, _payment_method_id, _guest_name, _guest_contact
  ) RETURNING id INTO _order_id;

  _coupon_code := _payload->>'coupon_code';
  IF _coupon_code IS NOT NULL AND length(_coupon_code) > 0 THEN
    UPDATE public.discount_coupons SET used_count = used_count + 1
     WHERE upper(code) = upper(_coupon_code) AND is_active = true;
  END IF;

  RETURN jsonb_build_object('order_id', _order_id, 'bot_user_id', _bot_user_id);
END;
$$;

GRANT EXECUTE ON FUNCTION public.guest_create_order(jsonb) TO anon, authenticated;
