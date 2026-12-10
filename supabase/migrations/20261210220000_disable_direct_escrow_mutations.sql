-- Escrow is read-only to browser roles until a ledger-backed settlement RPC exists.
-- Preserve admin/buyer/seller visibility while removing direct browser-side mutations.

DROP POLICY IF EXISTS "Admins manage escrow" ON public.escrow_transactions;

DROP POLICY IF EXISTS "Admins view all escrow" ON public.escrow_transactions;
CREATE POLICY "Admins view all escrow"
  ON public.escrow_transactions
  FOR SELECT
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::public.app_role));

REVOKE INSERT, UPDATE, DELETE
  ON TABLE public.escrow_transactions
  FROM PUBLIC, anon, authenticated;

GRANT SELECT ON TABLE public.escrow_transactions TO authenticated;
