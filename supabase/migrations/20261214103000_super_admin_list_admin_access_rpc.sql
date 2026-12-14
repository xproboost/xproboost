create or replace function public.list_admin_access()
returns table (
  user_id uuid, email text, display_name text, access_level text,
  permissions jsonb, is_active boolean, created_at timestamptz, updated_at timestamptz
)
language plpgsql stable security definer set search_path = ''
as $$
begin
  if auth.uid() is null or not public.is_super_admin(auth.uid()) then
    raise exception 'super_admin_required' using errcode = '42501';
  end if;
  return query
  select aa.user_id, u.email::text, pr.display_name, aa.access_level,
         aa.permissions, aa.is_active, aa.created_at, aa.updated_at
  from public.admin_access aa
  join auth.users u on u.id = aa.user_id
  left join public.profiles pr on pr.user_id = aa.user_id
  order by aa.access_level, u.email;
end;
$$;
revoke all on function public.list_admin_access() from public, anon;
grant execute on function public.list_admin_access() to authenticated, service_role;
