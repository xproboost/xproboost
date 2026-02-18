
-- Drop the overly permissive service policies (edge functions use service role which bypasses RLS)
DROP POLICY "Service can manage bot_users" ON public.bot_users;
DROP POLICY "Service can manage orders" ON public.orders;
