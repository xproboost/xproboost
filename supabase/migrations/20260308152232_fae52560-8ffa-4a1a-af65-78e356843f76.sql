
CREATE TABLE public.booster_ratings (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  booster_bot_user_id UUID NOT NULL REFERENCES public.bot_users(id) ON DELETE CASCADE,
  client_bot_user_id UUID NOT NULL REFERENCES public.bot_users(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL CHECK (rating >= 1 AND rating <= 5),
  comment TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(order_id)
);

ALTER TABLE public.booster_ratings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage ratings"
  ON public.booster_ratings
  FOR ALL
  USING (auth.uid() IS NOT NULL);

CREATE POLICY "Public can view ratings"
  ON public.booster_ratings
  FOR SELECT
  USING (true);
