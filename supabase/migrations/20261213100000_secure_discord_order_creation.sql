-- Route Discord checkout through the same trusted pricing and order-creation engine
-- used by the website. The Discord Edge Function calls this RPC with service_role
-- only after validating Discord's signed interaction payload.
--
-- The Discord snowflake is resolved to the canonical linked auth user here.
-- The request JWT subject is set transaction-locally so create_order() sees that
-- authenticated owner and applies its existing pricing, coupon, rate-limit,
-- idempotency, and order-write rules without accepting client monetary values.

CREATE OR REPLACE FUNCTION public.create_order_from_discord(
  p_discord_id text,
  p_service_id uuid,
  p_quantity numeric,
  p_selected_modifiers jsonb,
  p_coupon_code text,
  p_payment_method_id uuid,
  p_notes text,
  p_request_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_auth_user_id uuid;
  v_previous_subject text := pg_catalog.current_setting('request.jwt.claim.sub', true);
  v_result jsonb;
BEGIN
  IF p_discord_id IS NULL OR p_discord_id !~ '^[0-9]{17,20}$' THEN
    RAISE EXCEPTION 'invalid_discord_id' USING ERRCODE = '22023';
  END IF;

  IF p_request_id IS NULL THEN
    RAISE EXCEPTION 'request_id_required' USING ERRCODE = '22023';
  END IF;

  SELECT b.linked_auth_user_id
  INTO v_auth_user_id
  FROM public.bot_users AS b
  WHERE b.discord_id = p_discord_id
    AND b.linked_auth_user_id IS NOT NULL
  FOR SHARE;

  IF v_auth_user_id IS NULL THEN
    RAISE EXCEPTION 'discord_account_not_linked' USING ERRCODE = '42501';
  END IF;

  -- auth.uid() inside create_order() reads this transaction-local claim.
  -- It is never accepted from Discord or any caller-supplied parameter.
  PERFORM pg_catalog.set_config('request.jwt.claim.sub', v_auth_user_id::text, true);

  v_result := public.create_order(
    p_service_id,
    p_quantity,
    p_selected_modifiers,
    p_coupon_code,
    p_payment_method_id,
    p_notes,
    NULL,
    NULL,
    p_request_id
  );

  PERFORM pg_catalog.set_config('request.jwt.claim.sub', COALESCE(v_previous_subject, ''), true);
  RETURN v_result;
EXCEPTION
  WHEN OTHERS THEN
    PERFORM pg_catalog.set_config('request.jwt.claim.sub', COALESCE(v_previous_subject, ''), true);
    RAISE;
END;
$$;

REVOKE ALL ON FUNCTION public.create_order_from_discord(text, uuid, numeric, jsonb, text, uuid, text, uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.create_order_from_discord(text, uuid, numeric, jsonb, text, uuid, text, uuid)
  TO service_role;

COMMENT ON FUNCTION public.create_order_from_discord(text, uuid, numeric, jsonb, text, uuid, text, uuid) IS
  'Server-only Discord checkout bridge. Resolves Discord ID to linked auth user and delegates all pricing/order writes to public.create_order.';
