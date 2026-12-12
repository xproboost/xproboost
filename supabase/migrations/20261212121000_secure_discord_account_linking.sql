-- Secure one-time Discord account linking.
-- The authenticated website creates a short-lived challenge. The Discord
-- interaction handler consumes it only after Discord signature verification.
ALTER TABLE public.bot_users
  ADD COLUMN IF NOT EXISTS discord_id text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_catalog.pg_constraint
    WHERE conrelid = 'public.bot_users'::regclass
      AND conname = 'bot_users_discord_id_format'
  ) THEN
    ALTER TABLE public.bot_users
      ADD CONSTRAINT bot_users_discord_id_format
      CHECK (discord_id IS NULL OR discord_id ~ '^[0-9]{17,20}$');
  END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS bot_users_discord_id_uidx
  ON public.bot_users (discord_id)
  WHERE discord_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.discord_link_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT discord_link_challenges_token_hash_format
    CHECK (token_hash ~ '^[0-9a-f]{64}$')
);

CREATE INDEX IF NOT EXISTS discord_link_challenges_user_created
  ON public.discord_link_challenges(user_id, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS discord_link_challenges_one_active_per_user
  ON public.discord_link_challenges(user_id)
  WHERE consumed_at IS NULL;

CREATE INDEX IF NOT EXISTS discord_link_challenges_expiry
  ON public.discord_link_challenges(expires_at)
  WHERE consumed_at IS NULL;

ALTER TABLE public.discord_link_challenges ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.discord_link_challenges FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.create_discord_link_challenge()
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

  UPDATE public.discord_link_challenges
  SET consumed_at = now()
  WHERE user_id = v_user_id
    AND consumed_at IS NULL;

  INSERT INTO public.discord_link_challenges (user_id, token_hash, expires_at)
  VALUES (
    v_user_id,
    encode(sha256(convert_to(v_token, 'UTF8')), 'hex'),
    now() + interval '10 minutes'
  );

  RETURN v_token;
END;
$$;

REVOKE ALL ON FUNCTION public.create_discord_link_challenge() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_discord_link_challenge() TO authenticated;

CREATE OR REPLACE FUNCTION public.consume_discord_link_challenge(
  p_token text,
  p_discord_id text
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_user_id uuid;
  v_discord_bot_user public.bot_users%ROWTYPE;
  v_site_bot_user public.bot_users%ROWTYPE;
BEGIN
  IF p_token IS NULL OR p_token !~ '^[0-9a-f]{56}$'
     OR p_discord_id IS NULL OR p_discord_id !~ '^[0-9]{17,20}$' THEN
    RETURN NULL;
  END IF;

  SELECT c.user_id
  INTO v_user_id
  FROM public.discord_link_challenges c
  WHERE c.token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
    AND c.consumed_at IS NULL
    AND c.expires_at > now()
  FOR UPDATE;

  IF v_user_id IS NULL THEN
    RETURN NULL;
  END IF;

  SELECT b.*
  INTO v_discord_bot_user
  FROM public.bot_users b
  WHERE b.discord_id = p_discord_id
  FOR UPDATE;

  IF FOUND AND v_discord_bot_user.linked_auth_user_id IS NOT NULL
     AND v_discord_bot_user.linked_auth_user_id <> v_user_id THEN
    RETURN NULL;
  END IF;

  SELECT b.*
  INTO v_site_bot_user
  FROM public.bot_users b
  WHERE b.linked_auth_user_id = v_user_id
  FOR UPDATE;

  IF FOUND THEN
    IF v_site_bot_user.discord_id IS NOT NULL
       AND v_site_bot_user.discord_id <> p_discord_id THEN
      RETURN NULL;
    END IF;

    IF v_discord_bot_user.id IS NOT NULL
       AND v_discord_bot_user.id <> v_site_bot_user.id THEN
      -- Never merge or discard an existing Discord profile with business history.
      IF EXISTS (SELECT 1 FROM public.orders WHERE bot_user_id = v_discord_bot_user.id OR assigned_booster_id = v_discord_bot_user.id OR referred_by_bot_user_id = v_discord_bot_user.id)
         OR EXISTS (SELECT 1 FROM public.wallets WHERE bot_user_id = v_discord_bot_user.id)
         OR EXISTS (SELECT 1 FROM public.withdraw_requests WHERE bot_user_id = v_discord_bot_user.id)
         OR EXISTS (SELECT 1 FROM public.kyc_verifications WHERE bot_user_id = v_discord_bot_user.id)
         OR EXISTS (SELECT 1 FROM public.referral_codes WHERE bot_user_id = v_discord_bot_user.id)
         OR EXISTS (SELECT 1 FROM public.referral_earnings WHERE referrer_bot_user_id = v_discord_bot_user.id)
         OR EXISTS (SELECT 1 FROM public.booster_games WHERE bot_user_id = v_discord_bot_user.id) THEN
        RAISE EXCEPTION 'discord_profile_requires_reconciliation'
          USING ERRCODE = '55000';
      END IF;

      DELETE FROM public.bot_users WHERE id = v_discord_bot_user.id;
    END IF;

    UPDATE public.bot_users
    SET discord_id = p_discord_id,
        updated_at = now()
    WHERE id = v_site_bot_user.id;
  ELSIF v_discord_bot_user.id IS NOT NULL THEN
    UPDATE public.bot_users
    SET linked_auth_user_id = v_user_id,
        user_type = CASE WHEN user_type = 'pending' THEN 'client' ELSE user_type END,
        updated_at = now()
    WHERE id = v_discord_bot_user.id;
  ELSE
    INSERT INTO public.bot_users (telegram_id, discord_id, linked_auth_user_id)
    VALUES (NULL, p_discord_id, v_user_id);
  END IF;

  UPDATE public.discord_link_challenges
  SET consumed_at = now()
  WHERE token_hash = encode(sha256(convert_to(p_token, 'UTF8')), 'hex')
    AND consumed_at IS NULL;

  RETURN v_user_id;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_discord_link_challenge(text, text) FROM PUBLIC, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_discord_link_challenge(text, text) TO anon, service_role;

COMMENT ON TABLE public.discord_link_challenges IS
  'Short-lived, one-time Discord account-link challenges. Raw tokens are never stored; only SHA-256 hashes are retained.';
