
-- ========== 1. DROP DANGEROUS PUBLIC/ANON POLICIES ==========
DROP POLICY IF EXISTS "Public can view bot_users for stats" ON public.bot_users;
DROP POLICY IF EXISTS "Public can view orders for stats" ON public.orders;
DROP POLICY IF EXISTS "Public can view active coupons" ON public.discount_coupons;
DROP POLICY IF EXISTS "Public can view active payment_methods" ON public.payment_methods;
DROP POLICY IF EXISTS "Public can view ratings" ON public.booster_ratings;

-- ========== 2. REPLACE auth.uid() IS NOT NULL ADMIN POLICIES ==========
-- bot_users
DROP POLICY IF EXISTS "Admins can manage bot_users" ON public.bot_users;
CREATE POLICY "Admins manage bot_users" ON public.bot_users
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Users view own bot_user" ON public.bot_users
  FOR SELECT TO authenticated
  USING (linked_auth_user_id = auth.uid());

-- orders
DROP POLICY IF EXISTS "Admins can manage orders" ON public.orders;
CREATE POLICY "Admins manage orders" ON public.orders
  FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'employee'::app_role))
  WITH CHECK (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'employee'::app_role));
CREATE POLICY "Clients view own orders" ON public.orders
  FOR SELECT TO authenticated
  USING (bot_user_id IN (SELECT id FROM public.bot_users WHERE linked_auth_user_id = auth.uid()));
CREATE POLICY "Boosters view assigned orders" ON public.orders
  FOR SELECT TO authenticated
  USING (assigned_booster_id IN (SELECT id FROM public.bot_users WHERE linked_auth_user_id = auth.uid()));
CREATE POLICY "Boosters update assigned orders" ON public.orders
  FOR UPDATE TO authenticated
  USING (assigned_booster_id IN (SELECT id FROM public.bot_users WHERE linked_auth_user_id = auth.uid()));

-- packages, games, services, dynamic_modifiers, discount_tiers — admin manage
DROP POLICY IF EXISTS "Admins can manage packages" ON public.packages;
CREATE POLICY "Admins manage packages" ON public.packages FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins can manage games" ON public.games;
CREATE POLICY "Admins manage games" ON public.games FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins can manage services" ON public.services;
CREATE POLICY "Admins manage services" ON public.services FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins can manage dynamic_modifiers" ON public.dynamic_modifiers;
CREATE POLICY "Admins manage dynamic_modifiers" ON public.dynamic_modifiers FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

DROP POLICY IF EXISTS "Admins can manage discount_tiers" ON public.discount_tiers;
CREATE POLICY "Admins manage discount_tiers" ON public.discount_tiers FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- discount_coupons (admin only)
DROP POLICY IF EXISTS "Admins can manage discount_coupons" ON public.discount_coupons;
CREATE POLICY "Admins manage discount_coupons" ON public.discount_coupons FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- payment_methods (admin only at table level; public access via RPC)
DROP POLICY IF EXISTS "Admins can manage payment_methods" ON public.payment_methods;
CREATE POLICY "Admins manage payment_methods" ON public.payment_methods FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- wallets
DROP POLICY IF EXISTS "Admins can manage wallets" ON public.wallets;
CREATE POLICY "Admins manage wallets" ON public.wallets FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Users view own wallet" ON public.wallets FOR SELECT TO authenticated
  USING (bot_user_id IN (SELECT id FROM public.bot_users WHERE linked_auth_user_id = auth.uid()));

-- withdraw_requests
DROP POLICY IF EXISTS "Admins can manage withdraw_requests" ON public.withdraw_requests;
CREATE POLICY "Admins manage withdraw_requests" ON public.withdraw_requests FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Users view own withdraw_requests" ON public.withdraw_requests FOR SELECT TO authenticated
  USING (bot_user_id IN (SELECT id FROM public.bot_users WHERE linked_auth_user_id = auth.uid()));
CREATE POLICY "Users create own withdraw_requests" ON public.withdraw_requests FOR INSERT TO authenticated
  WITH CHECK (bot_user_id IN (SELECT id FROM public.bot_users WHERE linked_auth_user_id = auth.uid()));

-- kyc_verifications
DROP POLICY IF EXISTS "Admins can manage KYC" ON public.kyc_verifications;
CREATE POLICY "Admins manage KYC" ON public.kyc_verifications FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Users view own KYC" ON public.kyc_verifications FOR SELECT TO authenticated
  USING (bot_user_id IN (SELECT id FROM public.bot_users WHERE linked_auth_user_id = auth.uid()));
CREATE POLICY "Users submit own KYC" ON public.kyc_verifications FOR INSERT TO authenticated
  WITH CHECK (bot_user_id IN (SELECT id FROM public.bot_users WHERE linked_auth_user_id = auth.uid()));

-- disputes
DROP POLICY IF EXISTS "Admins can manage disputes" ON public.disputes;
CREATE POLICY "Admins manage disputes" ON public.disputes FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Reporters view own disputes" ON public.disputes FOR SELECT TO authenticated
  USING (reporter_bot_user_id IN (SELECT id FROM public.bot_users WHERE linked_auth_user_id = auth.uid()));
CREATE POLICY "Users open own disputes" ON public.disputes FOR INSERT TO authenticated
  WITH CHECK (reporter_bot_user_id IN (SELECT id FROM public.bot_users WHERE linked_auth_user_id = auth.uid()));

-- escrow_transactions
DROP POLICY IF EXISTS "Admins can manage escrow" ON public.escrow_transactions;
CREATE POLICY "Admins manage escrow" ON public.escrow_transactions FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Buyers view own escrow" ON public.escrow_transactions FOR SELECT TO authenticated
  USING (buyer_bot_user_id IN (SELECT id FROM public.bot_users WHERE linked_auth_user_id = auth.uid()));
CREATE POLICY "Sellers view own escrow" ON public.escrow_transactions FOR SELECT TO authenticated
  USING (seller_bot_user_id IN (SELECT id FROM public.bot_users WHERE linked_auth_user_id = auth.uid()));

-- marketplace_accounts
DROP POLICY IF EXISTS "Admins can manage marketplace" ON public.marketplace_accounts;
DROP POLICY IF EXISTS "Public can view approved accounts" ON public.marketplace_accounts;
CREATE POLICY "Admins manage marketplace" ON public.marketplace_accounts FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Public view approved marketplace listings" ON public.marketplace_accounts FOR SELECT TO anon, authenticated
  USING (status = 'approved');
CREATE POLICY "Sellers manage own listings" ON public.marketplace_accounts FOR ALL TO authenticated
  USING (seller_bot_user_id IN (SELECT id FROM public.bot_users WHERE linked_auth_user_id = auth.uid()))
  WITH CHECK (seller_bot_user_id IN (SELECT id FROM public.bot_users WHERE linked_auth_user_id = auth.uid()));

-- booster_gamification
DROP POLICY IF EXISTS "Admins can manage gamification" ON public.booster_gamification;
CREATE POLICY "Admins manage gamification" ON public.booster_gamification FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Boosters view own gamification" ON public.booster_gamification FOR SELECT TO authenticated
  USING (bot_user_id IN (SELECT id FROM public.bot_users WHERE linked_auth_user_id = auth.uid()));

-- booster_games
DROP POLICY IF EXISTS "Admins can manage booster_games" ON public.booster_games;
CREATE POLICY "Admins manage booster_games" ON public.booster_games FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Boosters view own booster_games" ON public.booster_games FOR SELECT TO authenticated
  USING (bot_user_id IN (SELECT id FROM public.bot_users WHERE linked_auth_user_id = auth.uid()));

-- booster_ratings
DROP POLICY IF EXISTS "Admins can manage ratings" ON public.booster_ratings;
CREATE POLICY "Admins manage ratings" ON public.booster_ratings FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Boosters view own ratings" ON public.booster_ratings FOR SELECT TO authenticated
  USING (booster_bot_user_id IN (SELECT id FROM public.bot_users WHERE linked_auth_user_id = auth.uid()));
CREATE POLICY "Clients view ratings they submitted" ON public.booster_ratings FOR SELECT TO authenticated
  USING (client_bot_user_id IN (SELECT id FROM public.bot_users WHERE linked_auth_user_id = auth.uid()));
CREATE POLICY "Clients submit own ratings" ON public.booster_ratings FOR INSERT TO authenticated
  WITH CHECK (client_bot_user_id IN (SELECT id FROM public.bot_users WHERE linked_auth_user_id = auth.uid()));

-- auctions
DROP POLICY IF EXISTS "Admins can manage auctions" ON public.auctions;
CREATE POLICY "Admins manage auctions" ON public.auctions FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Boosters view active auctions" ON public.auctions FOR SELECT TO authenticated
  USING (status = 'active' AND has_role(auth.uid(), 'booster'::app_role));

-- auction_bids
DROP POLICY IF EXISTS "Admins can manage bids" ON public.auction_bids;
CREATE POLICY "Admins manage bids" ON public.auction_bids FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Boosters view own bids" ON public.auction_bids FOR SELECT TO authenticated
  USING (booster_bot_user_id IN (SELECT id FROM public.bot_users WHERE linked_auth_user_id = auth.uid()));
CREATE POLICY "Boosters place own bids" ON public.auction_bids FOR INSERT TO authenticated
  WITH CHECK (booster_bot_user_id IN (SELECT id FROM public.bot_users WHERE linked_auth_user_id = auth.uid()));

-- broadcasts
DROP POLICY IF EXISTS "Admins can manage broadcasts" ON public.broadcasts;
CREATE POLICY "Admins manage broadcasts" ON public.broadcasts FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));

-- referrals
DROP POLICY IF EXISTS "Admins can manage referrals" ON public.referrals;
CREATE POLICY "Admins manage referrals" ON public.referrals FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Marketers view own referrals" ON public.referrals FOR SELECT TO authenticated
  USING (referrer_bot_user_id IN (SELECT id FROM public.bot_users WHERE linked_auth_user_id = auth.uid()));

-- referral_codes
DROP POLICY IF EXISTS "Admins can manage referral_codes" ON public.referral_codes;
CREATE POLICY "Admins manage referral_codes" ON public.referral_codes FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Marketers view own referral_codes" ON public.referral_codes FOR SELECT TO authenticated
  USING (bot_user_id IN (SELECT id FROM public.bot_users WHERE linked_auth_user_id = auth.uid()));

-- referral_earnings
DROP POLICY IF EXISTS "Admins can manage referral_earnings" ON public.referral_earnings;
CREATE POLICY "Admins manage referral_earnings" ON public.referral_earnings FOR ALL TO authenticated
  USING (has_role(auth.uid(), 'admin'::app_role)) WITH CHECK (has_role(auth.uid(), 'admin'::app_role));
CREATE POLICY "Marketers view own referral_earnings" ON public.referral_earnings FOR SELECT TO authenticated
  USING (referrer_bot_user_id IN (SELECT id FROM public.bot_users WHERE linked_auth_user_id = auth.uid()));

-- ========== 3. PUBLIC LANDING-PAGE RPCs (SECURITY DEFINER, anonymized) ==========

CREATE OR REPLACE FUNCTION public.get_landing_stats()
RETURNS jsonb
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'total_clients', (SELECT count(*) FROM public.bot_users WHERE user_type = 'client'),
    'total_orders', (SELECT count(*) FROM public.orders),
    'completed_orders', (SELECT count(*) FROM public.orders WHERE status = 'completed'),
    'total_games', (SELECT count(*) FROM public.games WHERE is_active = true),
    'avg_rating', COALESCE((SELECT round(avg(rating)::numeric, 1) FROM public.booster_ratings), 0)
  )
$$;

CREATE OR REPLACE FUNCTION public.get_recent_completed_orders(_limit int DEFAULT 10)
RETURNS TABLE(id uuid, game_name text, package_name text, service_type text, final_price numeric, completed_at timestamptz)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    o.id,
    g.name AS game_name,
    p.name AS package_name,
    COALESCE(s.service_type, '') AS service_type,
    o.final_price,
    o.updated_at AS completed_at
  FROM public.orders o
  LEFT JOIN public.packages p ON p.id = o.package_id
  LEFT JOIN public.games g ON g.id = p.game_id
  LEFT JOIN public.services s ON s.id = o.service_id
  WHERE o.status = 'completed'
  ORDER BY o.updated_at DESC
  LIMIT LEAST(_limit, 20)
$$;

CREATE OR REPLACE FUNCTION public.get_top_boosters_public(_limit int DEFAULT 6)
RETURNS TABLE(id uuid, display_name text, badge text, level int, completed_orders bigint, avg_rating numeric, total_ratings bigint)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    b.id,
    COALESCE(NULLIF(LEFT(b.first_name, 1), '') || '***', 'معزز') AS display_name,
    COALESCE(g.badge, 'bronze') AS badge,
    COALESCE(g.level, 1) AS level,
    (SELECT count(*) FROM public.orders o WHERE o.assigned_booster_id = b.id AND o.status = 'completed') AS completed_orders,
    COALESCE((SELECT round(avg(r.rating)::numeric, 1) FROM public.booster_ratings r WHERE r.booster_bot_user_id = b.id), 0) AS avg_rating,
    (SELECT count(*) FROM public.booster_ratings r WHERE r.booster_bot_user_id = b.id) AS total_ratings
  FROM public.bot_users b
  LEFT JOIN public.booster_gamification g ON g.bot_user_id = b.id
  WHERE b.user_type = 'booster' AND b.is_blocked = false
  ORDER BY
    COALESCE((SELECT round(avg(r.rating)::numeric, 1) FROM public.booster_ratings r WHERE r.booster_bot_user_id = b.id), 0) * 20
    + (SELECT count(*) FROM public.orders o WHERE o.assigned_booster_id = b.id AND o.status = 'completed') * 2
    DESC
  LIMIT LEAST(_limit, 20)
$$;

CREATE OR REPLACE FUNCTION public.get_public_payment_methods()
RETURNS TABLE(id uuid, name text, name_ar text, icon text, instructions text, instructions_ar text, details jsonb, type text, sort_order int)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT id, name, name_ar, icon, instructions, instructions_ar, details, type, sort_order
  FROM public.payment_methods
  WHERE is_active = true
  ORDER BY sort_order
$$;

CREATE OR REPLACE FUNCTION public.validate_coupon(_code text, _base_amount numeric)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  c record;
  _discount numeric;
BEGIN
  SELECT * INTO c FROM public.discount_coupons
   WHERE upper(code) = upper(_code) AND is_active = true LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'not_found');
  END IF;
  IF c.expires_at IS NOT NULL AND c.expires_at < now() THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'expired');
  END IF;
  IF c.max_uses IS NOT NULL AND c.used_count >= c.max_uses THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'used_up');
  END IF;
  IF _base_amount < c.min_order_amount THEN
    RETURN jsonb_build_object('valid', false, 'reason', 'min_order', 'min_order_amount', c.min_order_amount);
  END IF;
  IF c.discount_type = 'percentage' THEN
    _discount := _base_amount * (c.discount_value / 100.0);
    IF c.max_discount_amount IS NOT NULL AND _discount > c.max_discount_amount THEN
      _discount := c.max_discount_amount;
    END IF;
  ELSE
    _discount := c.discount_value;
  END IF;
  RETURN jsonb_build_object(
    'valid', true,
    'code', c.code,
    'discount_type', c.discount_type,
    'discount_value', c.discount_value,
    'discount_amount', round(_discount, 2)
  );
END;
$$;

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
BEGIN
  IF _guest_contact IS NULL OR length(trim(_guest_contact)) < 3 THEN
    RAISE EXCEPTION 'guest_contact_required';
  END IF;
  IF _game_id IS NULL THEN
    RAISE EXCEPTION 'game_required';
  END IF;

  _telegram_id := (floor(random() * 9000000000) + 1000000000)::bigint;
  INSERT INTO public.bot_users (telegram_id, username, first_name, user_type)
  VALUES (_telegram_id, 'guest_' || extract(epoch from now())::bigint || '_' || substr(md5(random()::text),1,6),
          COALESCE(_guest_name, 'ضيف'), 'client')
  RETURNING id INTO _bot_user_id;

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

-- ========== 4. GRANT execute on safe RPCs to anon/authenticated ==========
-- These public social-proof RPCs were retired because their underlying production
-- records have not been audited. Keep them unavailable until verified data is approved.
REVOKE ALL ON FUNCTION public.get_landing_stats() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_recent_completed_orders(int) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.get_top_boosters_public(int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_public_payment_methods() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.validate_coupon(text, numeric) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.guest_create_order(jsonb) TO anon, authenticated;

-- ========== 5. REVOKE execute from public/anon on internal trigger functions ==========
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user_role() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_updated_at_column() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_booster_on_assignment() FROM PUBLIC, anon, authenticated;

-- ========== 6. STORAGE LOCKDOWN ==========
-- Make payment-proofs private
UPDATE storage.buckets SET public = false WHERE id = 'payment-proofs';

DROP POLICY IF EXISTS "Anyone can view payment proofs" ON storage.objects;
DROP POLICY IF EXISTS "Anyone can upload payment proofs" ON storage.objects;
DROP POLICY IF EXISTS "Payment proofs are publicly accessible" ON storage.objects;
DROP POLICY IF EXISTS "Public can upload payment proofs" ON storage.objects;
DROP POLICY IF EXISTS "Public can view payment proofs" ON storage.objects;

CREATE POLICY "Authenticated users can upload payment proofs to own folder"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'payment-proofs' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Users can read own payment proofs"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'payment-proofs' AND auth.uid()::text = (storage.foldername(name))[1]);

CREATE POLICY "Admins can read all payment proofs"
  ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'payment-proofs' AND has_role(auth.uid(), 'admin'::app_role));
