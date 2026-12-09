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
    CHECK (token_hash ~ '^[0-9a-f]{64})
);

CREATE INDEX IF NOT EXISTS telegram_link_challenges_user_created
  ON public.telegram_link_challenges(user_id, created_at DESC);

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
  v_bot_user_id uuid;
  v_existing_user_id uuid;
BEGIN
  IF p_token IS NULL OR p_token !~ '^[0-9a-f]{56}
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

  SELECT b.id, b.linked_auth_user_id
  INTO v_bot_user_id, v_existing_user_id
  FROM public.bot_users b
  WHERE b.telegram_id = p_telegram_id
  FOR UPDATE;

  IF v_bot_user_id IS NULL THEN
    RETURN NULL;
  END IF;

  -- Never steal a Telegram identity already linked to another site account.
  IF v_existing_user_id IS NOT NULL AND v_existing_user_id <> v_user_id THEN
    RETURN NULL;
  END IF;

  -- Keep the relationship one-to-one: one Telegram identity per site account.
  IF EXISTS (
    SELECT 1
    FROM public.bot_users b
    WHERE b.linked_auth_user_id = v_user_id
      AND b.id <> v_bot_user_id
  ) THEN
    RETURN NULL;
  END IF;

  UPDATE public.bot_users
  SET linked_auth_user_id = v_user_id,
      updated_at = now()
  WHERE id = v_bot_user_id;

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
)
);

CREATE INDEX IF NOT EXISTS telegram_link_challenges_user_created
  ON public.telegram_link_challenges(user_id, created_at DESC);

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
  v_bot_user_id uuid;
  v_existing_user_id uuid;
BEGIN
  IF p_token IS NULL OR p_token !~ '^[0-9a-f]{64}$'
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

  SELECT b.id, b.linked_auth_user_id
  INTO v_bot_user_id, v_existing_user_id
  FROM public.bot_users b
  WHERE b.telegram_id = p_telegram_id
  FOR UPDATE;

  IF v_bot_user_id IS NULL THEN
    RETURN NULL;
  END IF;

  -- Never steal a Telegram identity already linked to another site account.
  IF v_existing_user_id IS NOT NULL AND v_existing_user_id <> v_user_id THEN
    RETURN NULL;
  END IF;

  -- Keep the relationship one-to-one: one Telegram identity per site account.
  IF EXISTS (
    SELECT 1
    FROM public.bot_users b
    WHERE b.linked_auth_user_id = v_user_id
      AND b.id <> v_bot_user_id
  ) THEN
    RETURN NULL;
  END IF;

  UPDATE public.bot_users
  SET linked_auth_user_id = v_user_id,
      updated_at = now()
  WHERE id = v_bot_user_id;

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

  SELECT b.id, b.linked_auth_user_id
  INTO v_bot_user_id, v_existing_user_id
  FROM public.bot_users b
  WHERE b.telegram_id = p_telegram_id
  FOR UPDATE;

  IF v_bot_user_id IS NULL THEN
    RETURN NULL;
  END IF;

  -- Never steal a Telegram identity already linked to another site account.
  IF v_existing_user_id IS NOT NULL AND v_existing_user_id <> v_user_id THEN
    RETURN NULL;
  END IF;

  -- Keep the relationship one-to-one: one Telegram identity per site account.
  IF EXISTS (
    SELECT 1
    FROM public.bot_users b
    WHERE b.linked_auth_user_id = v_user_id
      AND b.id <> v_bot_user_id
  ) THEN
    RETURN NULL;
  END IF;

  UPDATE public.bot_users
  SET linked_auth_user_id = v_user_id,
      updated_at = now()
  WHERE id = v_bot_user_id;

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
)
);

CREATE INDEX IF NOT EXISTS telegram_link_challenges_user_created
  ON public.telegram_link_challenges(user_id, created_at DESC);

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
  v_bot_user_id uuid;
  v_existing_user_id uuid;
BEGIN
  IF p_token IS NULL OR p_token !~ '^[0-9a-f]{64}$'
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

  SELECT b.id, b.linked_auth_user_id
  INTO v_bot_user_id, v_existing_user_id
  FROM public.bot_users b
  WHERE b.telegram_id = p_telegram_id
  FOR UPDATE;

  IF v_bot_user_id IS NULL THEN
    RETURN NULL;
  END IF;

  -- Never steal a Telegram identity already linked to another site account.
  IF v_existing_user_id IS NOT NULL AND v_existing_user_id <> v_user_id THEN
    RETURN NULL;
  END IF;

  -- Keep the relationship one-to-one: one Telegram identity per site account.
  IF EXISTS (
    SELECT 1
    FROM public.bot_users b
    WHERE b.linked_auth_user_id = v_user_id
      AND b.id <> v_bot_user_id
  ) THEN
    RETURN NULL;
  END IF;

  UPDATE public.bot_users
  SET linked_auth_user_id = v_user_id,
      updated_at = now()
  WHERE id = v_bot_user_id;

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
