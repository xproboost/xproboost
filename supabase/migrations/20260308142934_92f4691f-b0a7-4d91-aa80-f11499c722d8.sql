
-- Add assigned_booster_id to orders
ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS assigned_booster_id uuid REFERENCES public.bot_users(id);

-- Enable pg_net extension for HTTP calls from triggers
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- Function to notify booster via edge function when assigned
CREATE OR REPLACE FUNCTION public.notify_booster_on_assignment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  _booster record;
  _pkg record;
  _game_name text;
  _supabase_url text;
  _service_role_key text;
BEGIN
  -- Only fire when assigned_booster_id changes from NULL to a value
  IF (OLD.assigned_booster_id IS NULL AND NEW.assigned_booster_id IS NOT NULL) THEN
    -- Get booster telegram_id
    SELECT telegram_id, first_name INTO _booster
    FROM public.bot_users WHERE id = NEW.assigned_booster_id;

    -- Get package and game info
    SELECT p.name AS pkg_name, g.name AS game_name INTO _pkg
    FROM public.packages p
    LEFT JOIN public.games g ON g.id = p.game_id
    WHERE p.id = NEW.package_id;

    IF _booster.telegram_id IS NOT NULL THEN
      -- Get secrets from vault or env
      _supabase_url := current_setting('app.settings.supabase_url', true);
      _service_role_key := current_setting('app.settings.service_role_key', true);

      -- Use pg_net to call the edge function
      PERFORM extensions.http_post(
        url := _supabase_url || '/functions/v1/telegram-bot',
        body := json_build_object(
          'action', 'notify',
          'telegram_id', _booster.telegram_id,
          'message', '🎉 <b>تم تعيينك لطلب جديد!</b>' || chr(10) || chr(10) ||
            '🎮 اللعبة: ' || COALESCE(_pkg.game_name, '-') || chr(10) ||
            '📦 الباقة: ' || COALESCE(_pkg.pkg_name, '-') || chr(10) ||
            '💲 الربح: $' || NEW.booster_profit::text || chr(10) || chr(10) ||
            '⚡ ابدأ العمل الآن!'
        )::jsonb,
        headers := json_build_object('Content-Type', 'application/json')::jsonb
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

-- Create trigger
DROP TRIGGER IF EXISTS trg_notify_booster_assignment ON public.orders;
CREATE TRIGGER trg_notify_booster_assignment
  AFTER UPDATE ON public.orders
  FOR EACH ROW
  EXECUTE FUNCTION public.notify_booster_on_assignment();
