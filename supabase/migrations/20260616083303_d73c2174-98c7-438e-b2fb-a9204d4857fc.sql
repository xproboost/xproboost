
-- 1) Drop unsafe role column on profiles (roles live in user_roles)
ALTER TABLE public.profiles DROP COLUMN IF EXISTS role;

-- 2) Restrict booster SELECT on orders; expose safe view via RPC
DROP POLICY IF EXISTS "Boosters view assigned orders" ON public.orders;

CREATE OR REPLACE FUNCTION public.get_booster_assigned_orders()
RETURNS TABLE (
  id uuid,
  status text,
  notes text,
  created_at timestamptz,
  updated_at timestamptz,
  service_id uuid,
  package_id uuid,
  bot_user_id uuid,
  quantity numeric,
  selected_modifiers jsonb,
  estimated_hours integer,
  booster_profit numeric,
  assigned_booster_id uuid,
  package_name text,
  game_id uuid,
  game_name text,
  client_username text,
  client_first_name text,
  client_telegram_id bigint
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    o.id, o.status, o.notes, o.created_at, o.updated_at,
    o.service_id, o.package_id, o.bot_user_id, o.quantity, o.selected_modifiers,
    o.estimated_hours, o.booster_profit, o.assigned_booster_id,
    p.name AS package_name, p.game_id, g.name AS game_name,
    bu.username AS client_username, bu.first_name AS client_first_name, bu.telegram_id AS client_telegram_id
  FROM public.orders o
  LEFT JOIN public.packages p ON p.id = o.package_id
  LEFT JOIN public.games g ON g.id = p.game_id
  LEFT JOIN public.bot_users bu ON bu.id = o.bot_user_id
  WHERE o.assigned_booster_id IN (
    SELECT id FROM public.bot_users WHERE linked_auth_user_id = auth.uid()
  );
$$;

REVOKE ALL ON FUNCTION public.get_booster_assigned_orders() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_booster_assigned_orders() TO authenticated;

-- 3) Marketplace: allow buyers to read their purchased listings
CREATE POLICY "Buyers view purchased listings"
ON public.marketplace_accounts
FOR SELECT
TO authenticated
USING (
  buyer_bot_user_id IN (
    SELECT id FROM public.bot_users WHERE linked_auth_user_id = auth.uid()
  )
);
