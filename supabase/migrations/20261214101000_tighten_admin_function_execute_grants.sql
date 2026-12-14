-- Explicitly remove anon execution from the new administrator helpers.
-- SECURITY DEFINER trigger functions are callable only through their table trigger.

create or replace function public.is_super_admin(p_user_id uuid default auth.uid())
returns boolean
language sql stable security definer set search_path = ''
as $$
  select (p_user_id = auth.uid() or auth.role() = 'service_role')
    and exists (
      select 1 from public.admin_access aa
      where aa.user_id = p_user_id and aa.access_level = 'super_admin' and aa.is_active
    );
$$;

create or replace function public.has_admin_permission(p_permission text, p_user_id uuid default auth.uid())
returns boolean
language sql stable security definer set search_path = ''
as $$
  select p_permission is not null
    and length(p_permission) between 1 and 80
    and (p_user_id = auth.uid() or auth.role() = 'service_role')
    and exists (
      select 1 from public.admin_access aa
      where aa.user_id = p_user_id and aa.is_active
        and (aa.access_level = 'super_admin' or coalesce((aa.permissions ->> p_permission)::boolean, false))
    );
$$;

revoke all on function public.is_super_admin(uuid) from public, anon;
revoke all on function public.has_admin_permission(text, uuid) from public, anon;
grant execute on function public.is_super_admin(uuid) to authenticated, service_role;
grant execute on function public.has_admin_permission(text, uuid) to authenticated, service_role;
revoke all on function public.log_admin_access_change() from public, anon, authenticated, service_role;
