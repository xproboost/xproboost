-- Marketer referral codes require a linked, approved marketer identity.
CREATE OR REPLACE FUNCTION private.enforce_marketer_referral_activation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF NEW.is_active IS TRUE AND NOT EXISTS (
    SELECT 1
    FROM public.bot_users b
    JOIN public.user_roles ur
      ON ur.user_id = b.linked_auth_user_id
     AND ur.role = 'marketer'::public.app_role
    WHERE b.id = NEW.bot_user_id
      AND b.linked_auth_user_id IS NOT NULL
      AND b.is_blocked = false
  ) THEN
    RAISE EXCEPTION 'approved_linked_marketer_required';
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.enforce_marketer_referral_activation() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS trg_enforce_marketer_referral_activation ON public.referral_codes;
CREATE TRIGGER trg_enforce_marketer_referral_activation
  BEFORE INSERT OR UPDATE OF bot_user_id, is_active
  ON public.referral_codes
  FOR EACH ROW
  EXECUTE FUNCTION private.enforce_marketer_referral_activation();

CREATE OR REPLACE FUNCTION private.deactivate_referral_codes_on_role_revocation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF OLD.role = 'marketer'::public.app_role
     AND (TG_OP = 'DELETE' OR NEW.role IS DISTINCT FROM 'marketer'::public.app_role) THEN
    UPDATE public.referral_codes rc
    SET is_active = false
    WHERE rc.bot_user_id IN (
      SELECT b.id
      FROM public.bot_users b
      WHERE b.linked_auth_user_id = OLD.user_id
    )
      AND rc.is_active = true;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.deactivate_referral_codes_on_role_revocation() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS trg_deactivate_referral_codes_on_role_revocation ON public.user_roles;
CREATE TRIGGER trg_deactivate_referral_codes_on_role_revocation
  AFTER UPDATE OR DELETE
  ON public.user_roles
  FOR EACH ROW
  EXECUTE FUNCTION private.deactivate_referral_codes_on_role_revocation();

CREATE OR REPLACE FUNCTION private.deactivate_referral_codes_for_ineligible_bot_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF (
    NEW.is_blocked = true
    OR NEW.linked_auth_user_id IS NULL
    OR NOT EXISTS (
      SELECT 1
      FROM public.user_roles ur
      WHERE ur.user_id = NEW.linked_auth_user_id
        AND ur.role = 'marketer'::public.app_role
    )
  ) THEN
    UPDATE public.referral_codes rc
    SET is_active = false
    WHERE rc.bot_user_id = NEW.id
      AND rc.is_active = true;
  END IF;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION private.deactivate_referral_codes_for_ineligible_bot_user() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS trg_deactivate_referral_codes_for_ineligible_bot_user ON public.bot_users;
CREATE TRIGGER trg_deactivate_referral_codes_for_ineligible_bot_user
  AFTER UPDATE OF is_blocked, linked_auth_user_id
  ON public.bot_users
  FOR EACH ROW
  EXECUTE FUNCTION private.deactivate_referral_codes_for_ineligible_bot_user();
