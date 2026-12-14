-- Centralize user-role administration under the Super Admin identity.
-- Legacy admin-role policies must not let a Limited Admin self-escalate other users.
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins can manage roles" ON public.user_roles;

DROP POLICY IF EXISTS "Super Admins can view all roles" ON public.user_roles;
CREATE POLICY "Super Admins can view all roles"
ON public.user_roles
FOR SELECT
TO authenticated
USING (public.is_super_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Super Admins can insert roles" ON public.user_roles;
CREATE POLICY "Super Admins can insert roles"
ON public.user_roles
FOR INSERT
TO authenticated
WITH CHECK (public.is_super_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Super Admins can update roles" ON public.user_roles;
CREATE POLICY "Super Admins can update roles"
ON public.user_roles
FOR UPDATE
TO authenticated
USING (public.is_super_admin((SELECT auth.uid())))
WITH CHECK (public.is_super_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Super Admins can delete roles" ON public.user_roles;
CREATE POLICY "Super Admins can delete roles"
ON public.user_roles
FOR DELETE
TO authenticated
USING (public.is_super_admin((SELECT auth.uid())));

-- Keep self-role reads from the existing "Users can view own roles" policy.
-- Table grants remain available to authenticated users; RLS is the authorization boundary.
REVOKE INSERT, UPDATE, DELETE ON public.user_roles FROM anon;
REVOKE TRUNCATE, REFERENCES, TRIGGER ON public.user_roles FROM anon, authenticated;
