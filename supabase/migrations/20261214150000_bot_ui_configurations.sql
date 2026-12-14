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

ALTER TABLE public.bot_ui_configurations
  ADD COLUMN IF NOT EXISTS published_config jsonb NOT NULL DEFAULT '{"schemaVersion":1,"buttons":[],"commands":[]}'::jsonb
    CHECK (jsonb_typeof(published_config) = 'object'),
  ADD COLUMN IF NOT EXISTS published_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS published_at timestamptz;

UPDATE public.bot_ui_configurations
SET config = CASE platform
  WHEN 'telegram' THEN '{"schemaVersion":1,"buttons":[
    {"id":"menu_new_order","label":"📦 طلب تعزيز جديد","action":"menu_new_order","enabled":true,"order":0},
    {"id":"menu_my_orders","label":"📋 طلباتي","action":"menu_my_orders","enabled":true,"order":1},
    {"id":"menu_client_wallet","label":"💰 محفظتي","action":"menu_client_wallet","enabled":true,"order":2},
    {"id":"menu_chat","label":"💬 الدعم والمحادثات","action":"menu_chat","enabled":true,"order":3},
    {"id":"menu_services","label":"🎮 الخدمات والأسعار","action":"menu_services","enabled":true,"order":4},
    {"id":"menu_marketplace","label":"🏪 سوق الحسابات","action":"menu_marketplace","enabled":true,"order":5},
    {"id":"menu_settings","label":"⚙️ الإعدادات","action":"menu_settings","enabled":true,"order":6},
    {"id":"menu_help","label":"ℹ️ المساعدة","action":"menu_help","enabled":true,"order":7},
    {"id":"menu_my_games","label":"🎮 ألعابي","action":"menu_my_games","enabled":true,"order":8},
    {"id":"menu_achievements","label":"📊 إنجازاتي","action":"menu_achievements","enabled":true,"order":9},
    {"id":"menu_wallet","label":"💰 محفظتي","action":"menu_wallet","enabled":true,"order":10},
    {"id":"menu_auctions","label":"🏆 المزادات","action":"menu_auctions","enabled":true,"order":11},
    {"id":"menu_kyc_status","label":"🔑 حالة التحقق","action":"menu_kyc_status","enabled":true,"order":12},
    {"id":"menu_my_referrals","label":"📢 إحالاتي","action":"menu_my_referrals","enabled":true,"order":13},
    {"id":"menu_referral_earnings","label":"💰 أرباح التسويق","action":"menu_referral_earnings","enabled":true,"order":14},
    {"id":"menu_sell_account","label":"📝 عرض حساب للبيع","action":"menu_sell_account","enabled":true,"order":15},
    {"id":"admin_panel","label":"🛡️ لوحة تحكم الأدمن","action":"admin_panel","enabled":true,"order":16}
  ],"commands":[]}'::jsonb
  WHEN 'discord' THEN '{"schemaVersion":1,"buttons":[
    {"id":"xpb_catalog","label":"🎮 الكتالوج","action":"xpb_catalog","enabled":true,"order":0},
    {"id":"xpb_help","label":"❓ المساعدة","action":"xpb_help","enabled":true,"order":1},
    {"id":"xpb_ticket","label":"🎫 فتح تذكرة دعم","action":"xpb_ticket","enabled":true,"order":2},
    {"id":"xpb_admin","label":"🛠️ إدارة السيرفر","action":"xpb_admin","enabled":true,"order":3},
    {"id":"xpb_preferences","label":"⚙️ تخصيص تجربتي","action":"xpb_preferences","enabled":true,"order":4},
    {"id":"xpb_workspace","label":"🧭 مساحة عملي","action":"xpb_workspace","enabled":true,"order":5}
  ],"commands":[]}'::jsonb
  ELSE config END
WHERE platform IN ('telegram','discord');

UPDATE public.bot_ui_configurations SET published_config = config WHERE published_at IS NULL;


UPDATE public.bot_ui_configurations
SET config = jsonb_set(config, '{commands}', CASE platform
  WHEN 'telegram' THEN '[
    {"id":"menu","description":"فتح القائمة الرئيسية","enabled":true},
    {"id":"help","description":"مركز المساعدة والدعم","enabled":true},
    {"id":"referral","description":"عرض كود الإحالة والإحالات الخاصة بك","enabled":true},
    {"id":"status","description":"تشخيص البوت — للإدارة فقط","enabled":true}
  ]'::jsonb
  WHEN 'discord' THEN '[
    {"id":"help","description":"عرض المساعدة والدعم","enabled":true},
    {"id":"catalog","description":"تصفح الألعاب والخدمات والأسعار","enabled":true},
    {"id":"menu","description":"فتح القائمة التفاعلية الرئيسية","enabled":true},
    {"id":"preferences","description":"عرض وتخصيص اللغة والألعاب ونوع العضوية","enabled":true},
    {"id":"workspace","description":"فتح مساحة العمل الخاصة بنوع عضويتك","enabled":true},
    {"id":"support","description":"فتح تذكرة دعم خاصة بفريق Xpro BOOST","enabled":true},
    {"id":"control","description":"مركز إدارة Xpro BOOST حسب صلاحيات حسابك المرتبط","enabled":true},
    {"id":"stats","description":"عرض إحصائيات سيرفر Xpro BOOST","enabled":true}
  ]'::jsonb
  ELSE '[]'::jsonb END)
WHERE platform IN ('telegram','discord');

UPDATE public.bot_ui_configurations SET published_config = config WHERE published_at IS NULL;

-- Extend the existing limited-admin allowlist for the new dedicated bot scope.
CREATE OR REPLACE FUNCTION public.grant_limited_admin(p_email text, p_permissions jsonb)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_target uuid;
  v_key text;
  v_allowed constant text[] := ARRAY[
    'dashboard','orders','users','support','broadcast','analytics','withdrawals','catalog','bots'
  ];
BEGIN
  IF v_actor IS NULL OR NOT public.is_super_admin(v_actor) THEN
    RAISE EXCEPTION 'super_admin_required' USING ERRCODE = '42501';
  END IF;
  IF p_email IS NULL OR length(trim(p_email)) < 5 OR length(trim(p_email)) > 254
     OR position('@' IN p_email) < 2 THEN
    RAISE EXCEPTION 'invalid_admin_email' USING ERRCODE = '22023';
  END IF;
  IF p_permissions IS NULL OR jsonb_typeof(p_permissions) <> 'object' THEN
    RAISE EXCEPTION 'invalid_permissions_object' USING ERRCODE = '22023';
  END IF;
  FOR v_key IN SELECT jsonb_object_keys(p_permissions) LOOP
    IF NOT (v_key = ANY(v_allowed)) OR jsonb_typeof(p_permissions -> v_key) <> 'boolean' THEN
      RAISE EXCEPTION 'unsupported_admin_permission' USING ERRCODE = '22023';
    END IF;
  END LOOP;
  IF NOT EXISTS (SELECT 1 FROM jsonb_each(p_permissions) e WHERE e.value = 'true'::jsonb) THEN
    RAISE EXCEPTION 'at_least_one_permission_required' USING ERRCODE = '22023';
  END IF;
  SELECT id INTO v_target FROM auth.users WHERE lower(email) = lower(trim(p_email)) LIMIT 1;
  IF v_target IS NULL THEN RAISE EXCEPTION 'auth_user_not_found' USING ERRCODE = 'P0002'; END IF;
  IF v_target = v_actor THEN RAISE EXCEPTION 'cannot_convert_owner_to_limited_admin' USING ERRCODE = '42501'; END IF;
  IF EXISTS (SELECT 1 FROM public.admin_access WHERE user_id = v_target AND access_level = 'super_admin') THEN
    RAISE EXCEPTION 'super_admin_cannot_be_downgraded_here' USING ERRCODE = '42501';
  END IF;
  INSERT INTO public.admin_access(user_id, access_level, permissions, is_active, granted_by)
  VALUES (v_target, 'limited_admin', p_permissions, true, v_actor)
  ON CONFLICT (user_id) DO UPDATE
  SET access_level = 'limited_admin', permissions = excluded.permissions,
      is_active = true, granted_by = v_actor, updated_at = now();
  RETURN v_target;
END;
$function$;

REVOKE ALL ON FUNCTION public.grant_limited_admin(text, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.grant_limited_admin(text, jsonb) TO authenticated, service_role;
