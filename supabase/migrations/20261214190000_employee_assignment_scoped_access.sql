-- Employee assignment is the only basis for employee order/chat visibility.
-- Administrative access is derived from central scopes, never legacy admin role rows.

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS assigned_employee_id uuid
  REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS orders_assigned_employee_created_at_idx
  ON public.orders (assigned_employee_id, created_at DESC)
  WHERE assigned_employee_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.order_assignment_audit (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE RESTRICT,
  previous_employee_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  new_employee_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  previous_booster_bot_user_id uuid REFERENCES public.bot_users(id) ON DELETE SET NULL,
  new_booster_bot_user_id uuid REFERENCES public.bot_users(id) ON DELETE SET NULL,
  assigned_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.order_assignment_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.order_assignment_audit FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.order_assignment_audit TO authenticated;

CREATE POLICY order_assignment_audit_admin_read
ON public.order_assignment_audit
FOR SELECT
TO authenticated
USING (
  public.is_super_admin((select auth.uid()))
  OR public.has_admin_permission('orders', (select auth.uid()))
);

DROP POLICY IF EXISTS "Admins manage orders" ON public.orders;
DROP POLICY IF EXISTS "Boosters update assigned orders" ON public.orders;
DROP POLICY IF EXISTS orders_admin_read ON public.orders;
DROP POLICY IF EXISTS orders_admin_update ON public.orders;
DROP POLICY IF EXISTS orders_employee_assigned_read ON public.orders;
DROP POLICY IF EXISTS orders_booster_assigned_update ON public.orders;

CREATE POLICY orders_admin_read
ON public.orders
FOR SELECT
TO authenticated
USING (
  public.is_super_admin((select auth.uid()))
  OR public.has_admin_permission('orders', (select auth.uid()))
);

CREATE POLICY orders_admin_update
ON public.orders
FOR UPDATE
TO authenticated
USING (
  public.is_super_admin((select auth.uid()))
  OR public.has_admin_permission('orders', (select auth.uid()))
)
WITH CHECK (
  public.is_super_admin((select auth.uid()))
  OR public.has_admin_permission('orders', (select auth.uid()))
);

CREATE POLICY orders_employee_assigned_read
ON public.orders
FOR SELECT
TO authenticated
USING (
  assigned_employee_id = (select auth.uid())
  AND public.has_role((select auth.uid()), 'employee'::public.app_role)
);

CREATE POLICY orders_booster_assigned_update
ON public.orders
FOR UPDATE
TO authenticated
USING (
  assigned_booster_id IN (
    SELECT bu.id
    FROM public.bot_users AS bu
    WHERE bu.linked_auth_user_id = (select auth.uid())
      AND bu.user_type = 'booster'
      AND bu.is_blocked = false
  )
)
WITH CHECK (
  assigned_booster_id IN (
    SELECT bu.id
    FROM public.bot_users AS bu
    WHERE bu.linked_auth_user_id = (select auth.uid())
      AND bu.user_type = 'booster'
      AND bu.is_blocked = false
  )
);

-- The browser may change operational fields only. Assignment and financial
-- columns are changed only through validated backend workflows.
REVOKE UPDATE ON TABLE public.orders FROM authenticated;
GRANT UPDATE (status, notes, assigned_booster_id)
  ON TABLE public.orders TO authenticated;

DROP POLICY IF EXISTS "Users can view their rooms" ON public.chat_rooms;
DROP POLICY IF EXISTS "Admins can create rooms" ON public.chat_rooms;
DROP POLICY IF EXISTS "Admins can update rooms" ON public.chat_rooms;
DROP POLICY IF EXISTS chat_rooms_participant_read ON public.chat_rooms;
DROP POLICY IF EXISTS chat_rooms_support_insert ON public.chat_rooms;
DROP POLICY IF EXISTS chat_rooms_support_update ON public.chat_rooms;

CREATE POLICY chat_rooms_participant_read
ON public.chat_rooms
FOR SELECT
TO authenticated
USING (
  client_user_id = (select auth.uid())
  OR (
    assigned_user_id = (select auth.uid())
    AND (
      public.has_role((select auth.uid()), 'employee'::public.app_role)
      OR public.has_role((select auth.uid()), 'booster'::public.app_role)
    )
  )
  OR public.is_super_admin((select auth.uid()))
  OR public.has_admin_permission('support', (select auth.uid()))
);

CREATE POLICY chat_rooms_support_insert
ON public.chat_rooms
FOR INSERT
TO authenticated
WITH CHECK (
  public.is_super_admin((select auth.uid()))
  OR public.has_admin_permission('support', (select auth.uid()))
);

CREATE POLICY chat_rooms_support_update
ON public.chat_rooms
FOR UPDATE
TO authenticated
USING (
  public.is_super_admin((select auth.uid()))
  OR public.has_admin_permission('support', (select auth.uid()))
)
WITH CHECK (
  public.is_super_admin((select auth.uid()))
  OR public.has_admin_permission('support', (select auth.uid()))
);

DROP POLICY IF EXISTS "Users can view room messages" ON public.chat_messages;
DROP POLICY IF EXISTS "Participants can send messages" ON public.chat_messages;
DROP POLICY IF EXISTS "Users can update read status" ON public.chat_messages;
DROP POLICY IF EXISTS chat_messages_participant_read ON public.chat_messages;
DROP POLICY IF EXISTS chat_messages_participant_insert ON public.chat_messages;
DROP POLICY IF EXISTS chat_messages_participant_read_receipt ON public.chat_messages;

CREATE POLICY chat_messages_participant_read
ON public.chat_messages
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.chat_rooms AS cr
    WHERE cr.id = chat_messages.room_id
      AND (
        cr.client_user_id = (select auth.uid())
        OR (
          cr.assigned_user_id = (select auth.uid())
          AND (
            public.has_role((select auth.uid()), 'employee'::public.app_role)
            OR public.has_role((select auth.uid()), 'booster'::public.app_role)
          )
        )
        OR public.is_super_admin((select auth.uid()))
        OR public.has_admin_permission('support', (select auth.uid()))
      )
  )
);

CREATE POLICY chat_messages_participant_insert
ON public.chat_messages
FOR INSERT
TO authenticated
WITH CHECK (
  sender_user_id = (select auth.uid())
  AND EXISTS (
    SELECT 1
    FROM public.chat_rooms AS cr
    WHERE cr.id = chat_messages.room_id
      AND (
        cr.client_user_id = (select auth.uid())
        OR (
          cr.assigned_user_id = (select auth.uid())
          AND (
            public.has_role((select auth.uid()), 'employee'::public.app_role)
            OR public.has_role((select auth.uid()), 'booster'::public.app_role)
          )
        )
        OR public.is_super_admin((select auth.uid()))
        OR public.has_admin_permission('support', (select auth.uid()))
      )
  )
);

CREATE POLICY chat_messages_participant_read_receipt
ON public.chat_messages
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.chat_rooms AS cr
    WHERE cr.id = chat_messages.room_id
      AND (
        cr.client_user_id = (select auth.uid())
        OR (
          cr.assigned_user_id = (select auth.uid())
          AND (
            public.has_role((select auth.uid()), 'employee'::public.app_role)
            OR public.has_role((select auth.uid()), 'booster'::public.app_role)
          )
        )
        OR public.is_super_admin((select auth.uid()))
        OR public.has_admin_permission('support', (select auth.uid()))
      )
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.chat_rooms AS cr
    WHERE cr.id = chat_messages.room_id
      AND (
        cr.client_user_id = (select auth.uid())
        OR (
          cr.assigned_user_id = (select auth.uid())
          AND (
            public.has_role((select auth.uid()), 'employee'::public.app_role)
            OR public.has_role((select auth.uid()), 'booster'::public.app_role)
          )
        )
        OR public.is_super_admin((select auth.uid()))
        OR public.has_admin_permission('support', (select auth.uid()))
      )
  )
);

-- Read receipts are the only direct UPDATE allowed on chat messages.
REVOKE UPDATE ON TABLE public.chat_messages FROM PUBLIC, anon, authenticated;
GRANT UPDATE (is_read) ON TABLE public.chat_messages TO authenticated;

CREATE OR REPLACE FUNCTION private.audit_order_booster_assignment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.assigned_booster_id IS DISTINCT FROM OLD.assigned_booster_id THEN
    INSERT INTO public.order_assignment_audit (
      order_id,
      previous_booster_bot_user_id,
      new_booster_bot_user_id,
      assigned_by
    )
    VALUES (
      NEW.id,
      OLD.assigned_booster_id,
      NEW.assigned_booster_id,
      auth.uid()
    );
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.audit_order_booster_assignment() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS orders_audit_booster_assignment ON public.orders;
CREATE TRIGGER orders_audit_booster_assignment
AFTER UPDATE OF assigned_booster_id ON public.orders
FOR EACH ROW
WHEN (OLD.assigned_booster_id IS DISTINCT FROM NEW.assigned_booster_id)
EXECUTE FUNCTION private.audit_order_booster_assignment();

CREATE OR REPLACE FUNCTION private.guard_order_booster_assignment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF NEW.assigned_booster_id IS DISTINCT FROM OLD.assigned_booster_id
     AND NEW.assigned_booster_id IS NOT NULL
     AND NOT EXISTS (
       SELECT 1
       FROM public.bot_users AS bu
       WHERE bu.id = NEW.assigned_booster_id
         AND bu.user_type = 'booster'
         AND bu.is_blocked = false
     ) THEN
    RAISE EXCEPTION 'Assigned account must be an active booster'
      USING ERRCODE = '22023';
  END IF;

  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION private.guard_order_booster_assignment() FROM PUBLIC, anon, authenticated, service_role;

DROP TRIGGER IF EXISTS orders_guard_booster_assignment ON public.orders;
CREATE TRIGGER orders_guard_booster_assignment
BEFORE UPDATE OF assigned_booster_id ON public.orders
FOR EACH ROW
EXECUTE FUNCTION private.guard_order_booster_assignment();

CREATE OR REPLACE FUNCTION public.list_assignable_boosters()
RETURNS TABLE (id uuid, telegram_id bigint, username text, first_name text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL
     OR NOT (
       public.is_super_admin(auth.uid())
       OR public.has_admin_permission('orders', auth.uid())
     ) THEN
    RAISE EXCEPTION 'Orders administration permission required'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT bu.id, bu.telegram_id, bu.username, bu.first_name
  FROM public.bot_users AS bu
  WHERE bu.user_type = 'booster'
    AND bu.is_blocked = false
  ORDER BY coalesce(bu.username, bu.first_name, bu.id::text);
END;
$function$;

REVOKE ALL ON FUNCTION public.list_assignable_boosters() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_assignable_boosters() TO authenticated;

CREATE OR REPLACE FUNCTION public.list_assignable_employees()
RETURNS TABLE (user_id uuid, display_name text)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $function$
BEGIN
  IF auth.uid() IS NULL
     OR NOT (
       public.is_super_admin(auth.uid())
       OR public.has_admin_permission('orders', auth.uid())
     ) THEN
    RAISE EXCEPTION 'Orders administration permission required'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    ur.user_id,
    coalesce(nullif(p.display_name, ''), 'موظف ' || left(ur.user_id::text, 8))
  FROM public.user_roles AS ur
  LEFT JOIN public.profiles AS p ON p.user_id = ur.user_id
  WHERE ur.role = 'employee'::public.app_role
  ORDER BY coalesce(nullif(p.display_name, ''), ur.user_id::text);
END;
$function$;

CREATE OR REPLACE FUNCTION public.assign_employee_to_order(
  p_order_id uuid,
  p_employee_user_id uuid
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_actor uuid := auth.uid();
  v_previous_employee uuid;
BEGIN
  IF v_actor IS NULL
     OR NOT (
       public.is_super_admin(v_actor)
       OR public.has_admin_permission('orders', v_actor)
     ) THEN
    RAISE EXCEPTION 'Orders administration permission required'
      USING ERRCODE = '42501';
  END IF;

  IF p_order_id IS NULL THEN
    RAISE EXCEPTION 'Order ID is required' USING ERRCODE = '22023';
  END IF;

  IF p_employee_user_id IS NOT NULL
     AND NOT EXISTS (
       SELECT 1
       FROM public.user_roles AS ur
       WHERE ur.user_id = p_employee_user_id
         AND ur.role = 'employee'::public.app_role
     ) THEN
    RAISE EXCEPTION 'Target user is not an employee'
      USING ERRCODE = '22023';
  END IF;

  SELECT o.assigned_employee_id
    INTO v_previous_employee
  FROM public.orders AS o
  WHERE o.id = p_order_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Order not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_previous_employee IS DISTINCT FROM p_employee_user_id THEN
    UPDATE public.orders
    SET assigned_employee_id = p_employee_user_id
    WHERE id = p_order_id;

    INSERT INTO public.order_assignment_audit (
      order_id, previous_employee_user_id, new_employee_user_id, assigned_by
    )
    VALUES (
      p_order_id, v_previous_employee, p_employee_user_id, v_actor
    );
  END IF;

  RETURN p_order_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.list_assignable_employees() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.list_assignable_employees() TO authenticated;

REVOKE ALL ON FUNCTION public.assign_employee_to_order(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.assign_employee_to_order(uuid, uuid) TO authenticated;
