
-- 1. Create role enum
CREATE TYPE public.app_role AS ENUM ('admin', 'booster', 'client', 'seller');

-- 2. User roles table
CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  role app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- 3. Security definer function to check roles
CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role = _role
  )
$$;

-- 4. RLS policies for user_roles
CREATE POLICY "Admins can manage roles"
  ON public.user_roles FOR ALL
  TO authenticated
  USING (public.has_role(auth.uid(), 'admin'));

CREATE POLICY "Users can view own roles"
  ON public.user_roles FOR SELECT
  TO authenticated
  USING (auth.uid() = user_id);

-- 5. Auto-assign admin role to existing users in profiles
INSERT INTO public.user_roles (user_id, role)
SELECT user_id, 'admin'::app_role FROM public.profiles
ON CONFLICT DO NOTHING;

-- 6. Trigger to auto-assign admin role on new signup
CREATE OR REPLACE FUNCTION public.handle_new_user_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.user_roles (user_id, role)
  VALUES (NEW.id, 'admin');
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created_role
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_role();

-- 7. Marketplace accounts table
CREATE TABLE public.marketplace_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_bot_user_id uuid REFERENCES public.bot_users(id),
  game_id uuid REFERENCES public.games(id) NOT NULL,
  title text NOT NULL,
  description text,
  price numeric NOT NULL DEFAULT 0,
  images jsonb DEFAULT '[]'::jsonb,
  account_details jsonb DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'pending_review',
  buyer_bot_user_id uuid REFERENCES public.bot_users(id),
  admin_notes text,
  is_featured boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.marketplace_accounts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage marketplace"
  ON public.marketplace_accounts FOR ALL
  TO authenticated
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Public can view approved accounts"
  ON public.marketplace_accounts FOR SELECT
  TO anon
  USING (status = 'approved');

-- 8. Escrow transactions table
CREATE TABLE public.escrow_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid REFERENCES public.marketplace_accounts(id) NOT NULL,
  buyer_bot_user_id uuid REFERENCES public.bot_users(id) NOT NULL,
  seller_bot_user_id uuid REFERENCES public.bot_users(id) NOT NULL,
  amount numeric NOT NULL,
  commission_rate numeric NOT NULL DEFAULT 10,
  commission_amount numeric NOT NULL DEFAULT 0,
  seller_payout numeric NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'held',
  released_at timestamptz,
  disputed_at timestamptz,
  dispute_reason text,
  admin_resolution text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.escrow_transactions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage escrow"
  ON public.escrow_transactions FOR ALL
  TO authenticated
  USING (auth.uid() IS NOT NULL);

-- 9. Auctions table
CREATE TABLE public.auctions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid REFERENCES public.orders(id),
  type text NOT NULL DEFAULT 'open',
  min_bid numeric NOT NULL DEFAULT 0,
  current_bid numeric,
  winning_booster_id uuid REFERENCES public.bot_users(id),
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'active',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.auctions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage auctions"
  ON public.auctions FOR ALL
  TO authenticated
  USING (auth.uid() IS NOT NULL);

-- 10. Auction bids table
CREATE TABLE public.auction_bids (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  auction_id uuid REFERENCES public.auctions(id) ON DELETE CASCADE NOT NULL,
  booster_bot_user_id uuid REFERENCES public.bot_users(id) NOT NULL,
  bid_amount numeric NOT NULL,
  message text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.auction_bids ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage bids"
  ON public.auction_bids FOR ALL
  TO authenticated
  USING (auth.uid() IS NOT NULL);

-- 11. Disputes table
CREATE TABLE public.disputes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid REFERENCES public.orders(id),
  escrow_id uuid REFERENCES public.escrow_transactions(id),
  reporter_bot_user_id uuid REFERENCES public.bot_users(id) NOT NULL,
  reason text NOT NULL,
  evidence jsonb DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'open',
  admin_decision text,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.disputes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage disputes"
  ON public.disputes FOR ALL
  TO authenticated
  USING (auth.uid() IS NOT NULL);

-- 12. Enable realtime for new tables
ALTER PUBLICATION supabase_realtime ADD TABLE public.marketplace_accounts;
ALTER PUBLICATION supabase_realtime ADD TABLE public.escrow_transactions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.auctions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.auction_bids;
ALTER PUBLICATION supabase_realtime ADD TABLE public.disputes;
