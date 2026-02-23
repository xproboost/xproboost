
-- Gamification table for boosters
CREATE TABLE public.booster_gamification (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bot_user_id uuid NOT NULL REFERENCES public.bot_users(id) ON DELETE CASCADE,
  xp integer NOT NULL DEFAULT 0,
  level integer NOT NULL DEFAULT 1,
  badge text NOT NULL DEFAULT 'bronze',
  total_orders_completed integer NOT NULL DEFAULT 0,
  total_earnings numeric NOT NULL DEFAULT 0,
  monthly_xp integer NOT NULL DEFAULT 0,
  streak_days integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(bot_user_id)
);

ALTER TABLE public.booster_gamification ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage gamification"
ON public.booster_gamification FOR ALL
USING (auth.uid() IS NOT NULL);

CREATE TRIGGER update_booster_gamification_updated_at
BEFORE UPDATE ON public.booster_gamification
FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

-- Enable realtime
ALTER PUBLICATION supabase_realtime ADD TABLE public.booster_gamification;
