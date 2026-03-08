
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

-- Insert default tiers
INSERT INTO public.discount_tiers (name, min_quantity, max_quantity, discount_percentage, sort_order) VALUES
  ('بدون خصم', 1, 9, 0, 1),
  ('خصم 5%', 10, 24, 5, 2),
  ('خصم 10%', 25, 49, 10, 3),
  ('خصم 15%', 50, 99, 15, 4),
  ('خصم 20%', 100, NULL, 20, 5);
