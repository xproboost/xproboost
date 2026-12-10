-- Customers can read only active payment methods, plus the method attached to their own existing order.
DROP POLICY IF EXISTS "Customers view active or own-order payment methods" ON public.payment_methods;
CREATE POLICY "Customers view active or own-order payment methods"
  ON public.payment_methods
  FOR SELECT
  TO authenticated
  USING (
    is_active = true
    OR EXISTS (
      SELECT 1
      FROM public.orders o
      JOIN public.bot_users b ON b.id = o.bot_user_id
      WHERE o.payment_method_id = payment_methods.id
        AND b.linked_auth_user_id = auth.uid()
    )
  );
