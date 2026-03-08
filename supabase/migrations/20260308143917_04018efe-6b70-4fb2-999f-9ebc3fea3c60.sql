
-- 1. Add 'marketer' to app_role enum
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'marketer';

-- 2. Add user_type to bot_users (booster/client/marketer)
ALTER TABLE public.bot_users ADD COLUMN IF NOT EXISTS user_type text NOT NULL DEFAULT 'client';

-- 3. Add linked_auth_user_id to bot_users (links telegram to website account)
ALTER TABLE public.bot_users ADD COLUMN IF NOT EXISTS linked_auth_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;

-- 4. KYC verification table for boosters
CREATE TABLE IF NOT EXISTS public.kyc_verifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bot_user_id uuid NOT NULL REFERENCES public.bot_users(id) ON DELETE CASCADE,
  full_name text,
  email text,
  id_photo_url text,
  selfie_photo_url text,
  status text NOT NULL DEFAULT 'pending',
  admin_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(bot_user_id)
);

ALTER TABLE public.kyc_verifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage KYC" ON public.kyc_verifications FOR ALL USING (auth.uid() IS NOT NULL);

-- 5. Booster games (which games each booster can work on)
CREATE TABLE IF NOT EXISTS public.booster_games (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bot_user_id uuid NOT NULL REFERENCES public.bot_users(id) ON DELETE CASCADE,
  game_id uuid NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(bot_user_id, game_id)
);

ALTER TABLE public.booster_games ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage booster_games" ON public.booster_games FOR ALL USING (auth.uid() IS NOT NULL);

-- 6. Referral/Affiliate system
CREATE TABLE IF NOT EXISTS public.referral_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bot_user_id uuid NOT NULL REFERENCES public.bot_users(id) ON DELETE CASCADE,
  code text NOT NULL UNIQUE,
  commission_rate numeric NOT NULL DEFAULT 5,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(bot_user_id)
);

ALTER TABLE public.referral_codes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage referral_codes" ON public.referral_codes FOR ALL USING (auth.uid() IS NOT NULL);

-- 7. Referral tracking (who referred whom)
CREATE TABLE IF NOT EXISTS public.referrals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_bot_user_id uuid NOT NULL REFERENCES public.bot_users(id) ON DELETE CASCADE,
  referred_bot_user_id uuid NOT NULL REFERENCES public.bot_users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(referred_bot_user_id)
);

ALTER TABLE public.referrals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage referrals" ON public.referrals FOR ALL USING (auth.uid() IS NOT NULL);

-- 8. Referral earnings tracking
CREATE TABLE IF NOT EXISTS public.referral_earnings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  referrer_bot_user_id uuid NOT NULL REFERENCES public.bot_users(id) ON DELETE CASCADE,
  order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL,
  account_id uuid REFERENCES public.marketplace_accounts(id) ON DELETE SET NULL,
  amount numeric NOT NULL DEFAULT 0,
  commission_rate numeric NOT NULL DEFAULT 0,
  source_type text NOT NULL DEFAULT 'order',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.referral_earnings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage referral_earnings" ON public.referral_earnings FOR ALL USING (auth.uid() IS NOT NULL);

-- 9. Add referred_by to orders
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS referred_by_bot_user_id uuid REFERENCES public.bot_users(id) ON DELETE SET NULL;

-- 10. Storage bucket for KYC photos
INSERT INTO storage.buckets (id, name, public) VALUES ('kyc-documents', 'kyc-documents', false) ON CONFLICT DO NOTHING;

-- 11. Storage policy for KYC - service role can manage
CREATE POLICY "Service role manages KYC docs" ON storage.objects FOR ALL USING (bucket_id = 'kyc-documents');

-- 12. Updated_at trigger for kyc_verifications
CREATE TRIGGER update_kyc_updated_at BEFORE UPDATE ON public.kyc_verifications
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
