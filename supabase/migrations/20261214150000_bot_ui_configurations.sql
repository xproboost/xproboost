-- Shared, versioned UI configuration for the canonical Telegram and Discord adapters.
-- Drafts are editable only by administrators with the dedicated bots scope.
CREATE TABLE IF NOT EXISTS public.bot_ui_configurations (
  platform text PRIMARY KEY CHECK (platform IN ('telegram', 'discord')),
  config jsonb NOT NULL DEFAULT '{"schemaVersion":1,"buttons":[],"commands":[]}'::jsonb
    CHECK (jsonb_typeof(config) = 'object'),
  version integer NOT NULL DEFAULT 1 CHECK (version > 0),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.bot_ui_configurations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS bot_ui_configurations_admin_read ON public.bot_ui_configurations;
CREATE POLICY bot_ui_configurations_admin_read
ON public.bot_ui_configurations
FOR SELECT TO authenticated
USING (public.has_admin_permission('bots', auth.uid()));

DROP POLICY IF EXISTS bot_ui_configurations_admin_insert ON public.bot_ui_configurations;
CREATE POLICY bot_ui_configurations_admin_insert
ON public.bot_ui_configurations
FOR INSERT TO authenticated
WITH CHECK (
  public.has_admin_permission('bots', auth.uid())
  AND updated_by = auth.uid()
);

DROP POLICY IF EXISTS bot_ui_configurations_admin_update ON public.bot_ui_configurations;
CREATE POLICY bot_ui_configurations_admin_update
ON public.bot_ui_configurations
FOR UPDATE TO authenticated
USING (public.has_admin_permission('bots', auth.uid()))
WITH CHECK (
  public.has_admin_permission('bots', auth.uid())
  AND updated_by = auth.uid()
);

REVOKE ALL ON TABLE public.bot_ui_configurations FROM PUBLIC, anon;
GRANT SELECT, INSERT, UPDATE ON TABLE public.bot_ui_configurations TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.touch_bot_ui_configuration()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $function$
BEGIN
  NEW.version := OLD.version + 1;
  NEW.updated_at := now();
  NEW.updated_by := auth.uid();
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.touch_bot_ui_configuration() FROM PUBLIC, anon, authenticated, service_role;
DROP TRIGGER IF EXISTS bot_ui_configurations_touch ON public.bot_ui_configurations;
CREATE TRIGGER bot_ui_configurations_touch
BEFORE UPDATE ON public.bot_ui_configurations
FOR EACH ROW EXECUTE FUNCTION public.touch_bot_ui_configuration();

INSERT INTO public.bot_ui_configurations(platform, config)
VALUES
  ('telegram', '{"schemaVersion":1,"buttons":[],"commands":[]}'::jsonb),
  ('discord', '{"schemaVersion":1,"buttons":[],"commands":[]}'::jsonb)
ON CONFLICT (platform) DO NOTHING;
