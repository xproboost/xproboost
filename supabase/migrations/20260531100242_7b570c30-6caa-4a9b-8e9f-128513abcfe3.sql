-- Realtime's managed system schema is owned by Supabase. Do not alter
-- realtime.messages from an application migration. Private application tables
-- continue to enforce row-level access through their own RLS policies.

-- 2) Restrict sellers' SELECT on marketplace_accounts to listings not yet sold.
-- After a buyer is assigned, sellers can no longer read account_details from their session.
DROP POLICY IF EXISTS "Sellers manage own listings" ON public.marketplace_accounts;

CREATE POLICY "Sellers insert own listings"
ON public.marketplace_accounts
FOR INSERT
TO authenticated
WITH CHECK (
  seller_bot_user_id IN (
    SELECT id FROM public.bot_users WHERE linked_auth_user_id = auth.uid()
  )
);

CREATE POLICY "Sellers view own unsold listings"
ON public.marketplace_accounts
FOR SELECT
TO authenticated
USING (
  seller_bot_user_id IN (
    SELECT id FROM public.bot_users WHERE linked_auth_user_id = auth.uid()
  )
  AND buyer_bot_user_id IS NULL
);

CREATE POLICY "Sellers update own unsold listings"
ON public.marketplace_accounts
FOR UPDATE
TO authenticated
USING (
  seller_bot_user_id IN (
    SELECT id FROM public.bot_users WHERE linked_auth_user_id = auth.uid()
  )
  AND buyer_bot_user_id IS NULL
)
WITH CHECK (
  seller_bot_user_id IN (
    SELECT id FROM public.bot_users WHERE linked_auth_user_id = auth.uid()
  )
);

CREATE POLICY "Sellers delete own unsold listings"
ON public.marketplace_accounts
FOR DELETE
TO authenticated
USING (
  seller_bot_user_id IN (
    SELECT id FROM public.bot_users WHERE linked_auth_user_id = auth.uid()
  )
  AND buyer_bot_user_id IS NULL
);