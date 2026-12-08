
CREATE TABLE public.discount_tiers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  min_quantity numeric NOT NULL DEFAULT 0,
  max_quantity numeric,
  discount_percentage numeric NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.discount_tiers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage discount_tiers" ON public.discount_tiers
  FOR ALL TO authenticated
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Public can view active discount_tiers" ON public.discount_tiers
  FOR SELECT TO anon, authenticated
  USING (is_active = true);

-- No default discount tiers are inserted. Configure commercial discounts explicitly in the admin dashboard.
