
-- ============================================================
-- Dynamic Pricing System for Xpro BOOST
-- ============================================================

-- 1. Services table (replaces/extends packages with full pricing flexibility)
CREATE TABLE public.services (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  game_id UUID NOT NULL REFERENCES public.games(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  description TEXT,
  service_type TEXT NOT NULL DEFAULT 'rank_boost',
  -- service_type: rank_boost | trophy_push | coaching | accounts | event | farming | challenge | placement
  pricing_type TEXT NOT NULL DEFAULT 'fixed',
  -- pricing_type: fixed | perUnit | range
  base_price NUMERIC NOT NULL DEFAULT 0,
  min_price NUMERIC NOT NULL DEFAULT 0,
  max_price NUMERIC,
  unit_label TEXT DEFAULT 'rank',
  -- e.g. "rank", "100 trophies", "level", "hour", "win", "10M resources"
  commission_rate NUMERIC NOT NULL DEFAULT 15,
  -- percentage 0-100
  difficulty_multiplier NUMERIC NOT NULL DEFAULT 1.0,
  is_dynamic BOOLEAN NOT NULL DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.services ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can manage services" ON public.services FOR ALL USING (auth.uid() IS NOT NULL);
CREATE POLICY "Public can view active services" ON public.services FOR SELECT USING (is_active = true);

-- 2. Dynamic Modifiers table
CREATE TABLE public.dynamic_modifiers (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  -- Express, Duo, StreamProof, HighRisk, etc.
  name_ar TEXT,
  description TEXT,
  percentage_increase NUMERIC NOT NULL DEFAULT 0,
  -- e.g. 20 = +20%
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

ALTER TABLE public.dynamic_modifiers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins can manage dynamic_modifiers" ON public.dynamic_modifiers FOR ALL USING (auth.uid() IS NOT NULL);
CREATE POLICY "Public can view active modifiers" ON public.dynamic_modifiers FOR SELECT USING (is_active = true);

-- 3. Update orders table to support dynamic pricing
ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS service_id UUID REFERENCES public.services(id),
  ADD COLUMN IF NOT EXISTS quantity NUMERIC NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS selected_modifiers JSONB DEFAULT '[]',
  ADD COLUMN IF NOT EXISTS base_amount NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS final_price NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS commission_rate NUMERIC NOT NULL DEFAULT 15,
  ADD COLUMN IF NOT EXISTS commission_amount NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS booster_profit NUMERIC NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS estimated_hours INTEGER;

-- 4. Triggers for updated_at
CREATE TRIGGER update_services_updated_at
  BEFORE UPDATE ON public.services
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
