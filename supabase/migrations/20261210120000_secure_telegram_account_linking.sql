-- Secure one-time Telegram account linking.
-- The browser can create a short-lived challenge only for its own authenticated user.
-- The Telegram Edge Function consumes it with the service role after /start link_<token>.
CREATE TABLE IF NOT EXISTS public.telegram_link_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT telegram_link_challenges_token_hash_format
    CHECK (token_hash ~ '^[0-9a-f]{64}$')
);

CREATE INDEX IF NOT EXISTS telegram_link_challenges_user_created
  ON public.telegram_link_challenges(user_id, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS telegram_link_challenges_one_active_per_user
  ON public.telegram_link_challenges(user_id)
  WHERE consumed_at IS NULL;

CREATE INDEX IF NOT EXISTS telegram_link_challenges_expiry
  ON public.telegram_link_challenges(expires_at)
  WHERE consumed_at IS NULL;

ALTER TABLE public.telegram_link_challenges ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.telegram_link_challenges FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.create_telegram_link_challenge()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_token text := substr(replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), 1, 56);
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  -- Only one live challenge per account. Keep prior rows for a minimal audit trail.
  UPDATE public.telegram_link_challenges
  SET consumed_at = now()
  WHERE user_id = v_user_id
    AND consumed_at IS NULL;

  INSERT INTO public.telegram_link_challenges (user_id, token_hash, expires_at)
  VALUES (
    v_user_id,
    encode(sha256(convert_to(v_token, 'UTF8')), 'hex'),
    now() + interval '10 minutes'
  );

  RETURN v_token;
END;
$$;

REVOKE ALL ON FUNCTION public.create_telegram_link_challenge() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_telegram_link_challenge() TO authenticated;

CREATE OR REPLACE FUNCTION public.consume_telegram_link_challenge(
  p_token text,
  p_telegram_id bigint
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid;
  v_telegram_bot_user public.bot_users%ROWTYPE;
  v_site_bot_user public.bot_users%ROWTYPE;
BEGIN
  IF p_token IS NULL OR p_token !~ '^[0-9a-f]{56}$'
     OR p_telegram_id IS NULL OR p_telegram_id <= 0 THEN
    RETURN NULL;
  END IF;

  SELECT c.user_id
  INTO v_user_id
  FROM public.telegram_link_challenges c
  WHERE c.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
    AND c.consumed_at IS NULL
    AND c.expires_at > now()
  FOR UPDATE;

  IF v_user_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT b.*
  INTO v_telegram_bot_user
  FROM public.bot_users b
  WHERE b.telegram_id = p_telegram_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  IF v_telegram_bot_user.linked_auth_user_id IS NOT NULL
     AND v_telegram_bot_user.linked_auth_user_id <> v_user_id THEN
    RETURN NULL;
  END IF;

  SELECT b.*
  INTO v_site_bot_user
  FROM public.bot_users b
  WHERE b.linked_auth_user_id = v_user_id
  FOR UPDATE;

  IF FOUND AND v_site_bot_user.id <> v_telegram_bot_user.id THEN
    -- A site order may already have created the canonical bot_users row with
    -- telegram_id = NULL. Reuse it, but never discard a Telegram profile that
    -- already owns orders, wallet, KYC, marketplace, referral, or booster history.
    IF v_site_bot_user.telegram_id IS NOT NULL
       AND v_site_bot_user.telegram_id <> p_telegram_id THEN
      RETURN NULL;
    END IF;

    IF EXISTS (SELECT 1 FROM public.auction_bids WHERE booster_bot_user_id = v_telegram_bot_user.id)
       OR EXISTS (SELECT 1 FROM public.auctions WHERE winning_booster_id = v_telegram_bot_user.id)
       OR EXISTS (SELECT 1 FROM public.booster_games WHERE bot_user_id = v_telegram_bot_user.id)
       OR EXISTS (SELECT 1 FROM public.booster_gamification WHERE bot_user_id = v_telegram_bot_user.id)
       OR EXISTS (SELECT 1 FROM public.booster_ratings WHERE booster_bot_user_id = v_telegram_bot_user.id OR client_bot_user_id = v_telegram_bot_user.id)
       OR EXISTS (SELECT 1 FROM public.disputes WHERE reporter_bot_user_id = v_telegram_bot_user.id)
       OR EXISTS (SELECT 1 FROM public.escrow_transactions WHERE buyer_bot_user_id = v_telegram_bot_user.id OR seller_bot_user_id = v_telegram_bot_user.id)
       OR EXISTS (SELECT 1 FROM public.kyc_verifications WHERE bot_user_id = v_telegram_bot_user.id)
       OR EXISTS (SELECT 1 FROM public.marketplace_accounts WHERE buyer_bot_user_id = v_telegram_bot_user.id OR seller_bot_user_id = v_telegram_bot_user.id)
       OR EXISTS (SELECT 1 FROM public.orders WHERE bot_user_id = v_telegram_bot_user.id OR assigned_booster_id = v_telegram_bot_user.id OR referred_by_bot_user_id = v_telegram_bot_user.id)
       OR EXISTS (SELECT 1 FROM public.referral_codes WHERE bot_user_id = v_telegram_bot_user.id)
       OR EXISTS (SELECT 1 FROM public.referral_earnings WHERE referrer_bot_user_id = v_telegram_bot_user.id)
       OR EXISTS (SELECT 1 FROM public.referrals WHERE referrer_bot_user_id = v_telegram_bot_user.id OR referred_bot_user_id = v_telegram_bot_user.id)
       OR EXISTS (SELECT 1 FROM public.wallets WHERE bot_user_id = v_telegram_bot_user.id)
       OR EXISTS (SELECT 1 FROM public.withdraw_requests WHERE bot_user_id = v_telegram_bot_user.id) THEN
      RAISE EXCEPTION 'telegram_profile_requires_reconciliation'
        USING ERRCODE = '55000';
    END IF;

    -- Remove the empty temporary Telegram row first so its unique telegram_id
    -- can be assigned to the existing canonical website row in the same transaction.
    DELETE FROM public.bot_users
    WHERE id = v_telegram_bot_user.id;

    UPDATE public.bot_users
    SET telegram_id = p_telegram_id,
        username = COALESCE(v_telegram_bot_user.username, username),
        first_name = COALESCE(v_telegram_bot_user.first_name, first_name),
        last_name = COALESCE(v_telegram_bot_user.last_name, last_name),
        updated_at = now()
    WHERE id = v_site_bot_user.id;
  ELSE
    UPDATE public.bot_users
    SET linked_auth_user_id = v_user_id,
        user_type = CASE WHEN user_type = 'pending' THEN 'client' ELSE user_type END,
        updated_at = now()
    WHERE id = v_telegram_bot_user.id;
  END IF;

  UPDATE public.telegram_link_challenges
  SET consumed_at = now()
  WHERE token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
    AND consumed_at IS NULL;

  RETURN v_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_telegram_link_challenge(text, bigint) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_telegram_link_challenge(text, bigint) TO service_role;

COMMENT ON TABLE public.telegram_link_challenges IS
  'Short-lived, one-time account-link challenges. Raw tokens are never stored; only SHA-256 hashes are retained.';
