
CREATE TABLE public.activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  action_type text NOT NULL,
  target_user_id text NOT NULL,
  target_username text,
  old_value text,
  new_value text,
  performed_by text NOT NULL,
  details text,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admins can manage activity_logs"
ON public.activity_logs
FOR ALL
TO authenticated
USING (has_role(auth.uid(), 'admin'::app_role));
