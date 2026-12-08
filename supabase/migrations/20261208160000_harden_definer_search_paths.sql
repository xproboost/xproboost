-- Harden SECURITY DEFINER helpers with an empty search_path and qualified objects.

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT EXISTS (
    SELECT 1
    FROM public.user_roles AS ur
    WHERE ur.user_id = _user_id
      AND ur.role = _role
  );
$function$;

REVOKE ALL ON FUNCTION public.has_role(uuid, public.app_role) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated;

CREATE OR REPLACE FUNCTION public.get_booster_assigned_orders()
RETURNS TABLE (
  id uuid,
  status text,
  notes text,
  created_at timestamptz,
  updated_at timestamptz,
  service_id uuid,
  package_id uuid,
  bot_user_id uuid,
  quantity numeric,
  selected_modifiers jsonb,
  estimated_hours integer,
  booster_profit numeric,
  assigned_booster_id uuid,
  package_name text,
  game_id uuid,
  game_name text,
  client_username text,
  client_first_name text,
  client_telegram_id bigint
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
  SELECT
    o.id, o.status, o.notes, o.created_at, o.updated_at,
    o.service_id, o.package_id, o.bot_user_id, o.quantity, o.selected_modifiers,
    o.estimated_hours, o.booster_profit, o.assigned_booster_id,
    p.name AS package_name, p.game_id, g.name AS game_name,
    bu.username AS client_username, bu.first_name AS client_first_name, bu.telegram_id AS client_telegram_id
  FROM public.orders AS o
  LEFT JOIN public.packages AS p ON p.id = o.package_id
  LEFT JOIN public.games AS g ON g.id = p.game_id
  LEFT JOIN public.bot_users AS bu ON bu.id = o.bot_user_id
  WHERE o.assigned_booster_id IN (
    SELECT own.id
    FROM public.bot_users AS own
    WHERE own.linked_auth_user_id = auth.uid()
  );
$function$;

REVOKE ALL ON FUNCTION public.get_booster_assigned_orders() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_booster_assigned_orders() TO authenticated;

CREATE OR REPLACE FUNCTION public.notify_booster_on_assignment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  _booster record;
  _pkg record;
  _supabase_url text;
  _internal_secret text;
BEGIN
  IF OLD.assigned_booster_id IS NULL AND NEW.assigned_booster_id IS NOT NULL THEN
    SELECT bu.telegram_id, bu.first_name
    INTO _booster
    FROM public.bot_users AS bu
    WHERE bu.id = NEW.assigned_booster_id;

    SELECT p.name AS pkg_name, g.name AS game_name
    INTO _pkg
    FROM public.packages AS p
    LEFT JOIN public.games AS g ON g.id = p.game_id
    WHERE p.id = NEW.package_id;

    _supabase_url := pg_catalog.current_setting('app.settings.supabase_url', true);
    _internal_secret := pg_catalog.current_setting('app.settings.telegram_webhook_secret', true);

    -- Notifications remain safely disabled until both server settings are configured.
    IF _booster.telegram_id IS NOT NULL
       AND NULLIF(_supabase_url, '') IS NOT NULL
       AND NULLIF(_internal_secret, '') IS NOT NULL THEN
      PERFORM extensions.http_post(
        url := _supabase_url || '/functions/v1/telegram-bot',
        body := pg_catalog.json_build_object(
          'action', 'notify',
          'telegram_id', _booster.telegram_id,
          'message', '🎉 <b>تم تعيينك لطلب جديد!</b>' || pg_catalog.chr(10) || pg_catalog.chr(10) ||
            '🎮 اللعبة: ' || COALESCE(_pkg.game_name, '-') || pg_catalog.chr(10) ||
            '📦 الباقة: ' || COALESCE(_pkg.pkg_name, '-') || pg_catalog.chr(10) ||
            '💲 الربح: $' || NEW.booster_profit::text || pg_catalog.chr(10) || pg_catalog.chr(10) ||
            '⚡ ابدأ العمل الآن!'
        )::jsonb,
        headers := pg_catalog.json_build_object(
          'Content-Type', 'application/json',
          'x-internal-secret', _internal_secret
        )::jsonb
      );
    END IF;
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.notify_booster_on_assignment() FROM PUBLIC, anon, authenticated;
