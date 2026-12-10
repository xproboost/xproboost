-- Align private payment proof storage with order ownership and proof RPC paths.
UPDATE storage.buckets
SET public = false,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp']::text[]
WHERE id = 'payment-proofs';

CREATE OR REPLACE FUNCTION private.can_upload_payment_proof(_order_id uuid, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT _user_id = auth.uid()
     AND EXISTS (
       SELECT 1
       FROM public.orders o
       JOIN public.bot_users b ON b.id = o.bot_user_id
       WHERE o.id = _order_id
         AND b.linked_auth_user_id = _user_id
         AND o.status = 'pending_payment'
         AND o.payment_proof_url IS NULL
     );
$$;

CREATE OR REPLACE FUNCTION private.can_view_payment_proof(_order_id uuid, _storage_path text, _user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT _user_id = auth.uid()
     AND EXISTS (
       SELECT 1
       FROM public.orders o
       JOIN public.bot_users b ON b.id = o.bot_user_id
       WHERE o.id = _order_id
         AND b.linked_auth_user_id = _user_id
         AND o.payment_proof_url = _storage_path
     );
$$;

REVOKE ALL ON FUNCTION private.can_upload_payment_proof(uuid, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION private.can_view_payment_proof(uuid, text, uuid) FROM PUBLIC, anon;
GRANT USAGE ON SCHEMA private TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_upload_payment_proof(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION private.can_view_payment_proof(uuid, text, uuid) TO authenticated;

DROP POLICY IF EXISTS "Authenticated users can upload payment proofs to own folder" ON storage.objects;
DROP POLICY IF EXISTS "Users can read own payment proofs" ON storage.objects;
DROP POLICY IF EXISTS "Admins can read all payment proofs" ON storage.objects;
DROP POLICY IF EXISTS "Service role can delete payment proofs" ON storage.objects;

CREATE POLICY "Clients upload proof for own pending orders"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'payment-proofs'
    AND pg_catalog.array_length(storage.foldername(name), 1) = 1
    AND private.can_upload_payment_proof((storage.foldername(name))[1]::uuid, auth.uid())
  );

CREATE POLICY "Clients read their submitted payment proof"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'payment-proofs'
    AND pg_catalog.array_length(storage.foldername(name), 1) = 1
    AND private.can_view_payment_proof((storage.foldername(name))[1]::uuid, name, auth.uid())
  );

CREATE POLICY "Admins and employees read all payment proofs"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'payment-proofs'
    AND (
      public.has_role(auth.uid(), 'admin'::public.app_role)
      OR public.has_role(auth.uid(), 'employee'::public.app_role)
    )
  );

CREATE POLICY "Clients remove unsubmitted payment proof uploads"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'payment-proofs'
    AND pg_catalog.array_length(storage.foldername(name), 1) = 1
    AND private.can_upload_payment_proof((storage.foldername(name))[1]::uuid, auth.uid())
  );

CREATE POLICY "Service role can delete payment proofs"
  ON storage.objects
  FOR DELETE
  TO service_role
  USING (bucket_id = 'payment-proofs');
