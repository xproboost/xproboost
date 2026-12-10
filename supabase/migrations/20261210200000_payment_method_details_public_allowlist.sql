-- The payment_methods.details column is customer-visible by design.
-- Restrict it to public transfer instructions; secrets belong in Edge Function secrets.
CREATE OR REPLACE FUNCTION private.payment_method_details_are_public(_details jsonb)
RETURNS boolean
LANGUAGE sql
IMMUTABLE
SET search_path = ''
AS $$
  SELECT pg_catalog.jsonb_typeof(COALESCE(_details, '{}'::jsonb)) = 'object'
     AND NOT EXISTS (
       SELECT 1
       FROM pg_catalog.jsonb_object_keys(COALESCE(_details, '{}'::jsonb)) AS keys(detail_key)
       WHERE keys.detail_key NOT IN (
         'account_number',
         'account_name',
         'bank_name',
         'wallet_number',
         'phone_number',
         'wallet_provider',
         'iban',
         'swift',
         'branch',
         'address',
         'merchant_id',
         'merchant_reference',
         'reference',
         'payment_link',
         'qr_code_url',
         'receiver_name',
         'receiver_phone',
         'cash_code',
         'cash_agent',
         'service_name'
       )
     );
$$;

ALTER TABLE public.payment_methods
  DROP CONSTRAINT IF EXISTS payment_methods_details_public_only;
ALTER TABLE public.payment_methods
  ADD CONSTRAINT payment_methods_details_public_only
  CHECK (private.payment_method_details_are_public(details))
  NOT VALID;
ALTER TABLE public.payment_methods
  VALIDATE CONSTRAINT payment_methods_details_public_only;
