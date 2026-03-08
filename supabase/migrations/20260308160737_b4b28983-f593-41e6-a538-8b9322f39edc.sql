
CREATE TABLE public.bot_user_states (
  chat_id bigint PRIMARY KEY,
  state jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.bot_user_states ENABLE ROW LEVEL SECURITY;

-- Only service role accesses this, no RLS policy needed for regular users
-- But we add one for safety
CREATE POLICY "Service role only" ON public.bot_user_states FOR ALL USING (false);
