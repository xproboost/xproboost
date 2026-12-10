-- Prevent sellers from changing marketplace ownership or sale state through the broad listing UPDATE policy.
-- Sellers may edit listing content and price while the listing remains unsold.
-- Admin and service-role workflows retain their existing authority.

CREATE OR REPLACE FUNCTION private.guard_marketplace_account_seller_updates()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $function$
BEGIN
  IF auth.role() = 'service_role'
     OR (auth.uid() IS NOT NULL AND public.has_role(auth.uid(), 'admin'::public.app_role)) THEN
    RETURN NEW;
  END IF;

  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1
    FROM public.bot_users bu
    WHERE bu.id = OLD.seller_bot_user_id
      AND bu.linked_auth_user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Marketplace listing update is not authorized'
      USING ERRCODE = '42501';
  END IF;

  IF OLD.buyer_bot_user_id IS NOT NULL
     OR NEW.buyer_bot_user_id IS NOT NULL
     OR NEW.seller_bot_user_id IS DISTINCT FROM OLD.seller_bot_user_id
     OR NEW.status IS DISTINCT FROM OLD.status
     OR NEW.admin_notes IS DISTINCT FROM OLD.admin_notes
     OR NEW.is_featured IS DISTINCT FROM OLD.is_featured
     OR NEW.game_id IS DISTINCT FROM OLD.game_id
     OR NEW.created_at IS DISTINCT FROM OLD.created_at
     OR NEW.id IS DISTINCT FROM OLD.id THEN
    RAISE EXCEPTION 'Sellers may edit listing content only; ownership and sale state are protected'
      USING ERRCODE = '42501';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.guard_marketplace_account_seller_updates() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS guard_marketplace_account_seller_updates ON public.marketplace_accounts;
CREATE TRIGGER guard_marketplace_account_seller_updates
BEFORE UPDATE ON public.marketplace_accounts
FOR EACH ROW
EXECUTE FUNCTION private.guard_marketplace_account_seller_updates();
