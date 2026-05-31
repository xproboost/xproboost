
-- Lock down internal functions: only service role should call these directly
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user_role() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.update_updated_at_column() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.notify_booster_on_assignment() FROM PUBLIC, anon, authenticated;

-- Update trigger function to include internal secret header for the Telegram bot
CREATE OR REPLACE FUNCTION public.notify_booster_on_assignment()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  _booster record;
  _pkg record;
  _supabase_url text;
  _internal_secret text;
BEGIN
  IF (OLD.assigned_booster_id IS NULL AND NEW.assigned_booster_id IS NOT NULL) THEN
    SELECT telegram_id, first_name INTO _booster
    FROM public.bot_users WHERE id = NEW.assigned_booster_id;

    SELECT p.name AS pkg_name, g.name AS game_name INTO _pkg
    FROM public.packages p
    LEFT JOIN public.games g ON g.id = p.game_id
    WHERE p.id = NEW.package_id;

    IF _booster.telegram_id IS NOT NULL THEN
      _supabase_url := current_setting('app.settings.supabase_url', true);
      _internal_secret := current_setting('app.settings.telegram_webhook_secret', true);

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
        headers := json_build_object(
          'Content-Type', 'application/json',
          'x-internal-secret', COALESCE(_internal_secret, '')
        )::jsonb
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;
