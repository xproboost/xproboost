-- Super-admin-only limited-admin provisioning and last-owner protection.

create or replace function public.guard_last_active_super_admin()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare v_remaining integer;
begin
  if TG_OP = 'DELETE' then
    if OLD.access_level = 'super_admin' and OLD.is_active then
      select count(*) into v_remaining from public.admin_access
      where access_level = 'super_admin' and is_active and user_id <> OLD.user_id;
      if v_remaining = 0 then raise exception 'cannot_remove_last_active_super_admin' using errcode = '55000'; end if;
    end if;
    return OLD;
  end if;
  if OLD.access_level = 'super_admin' and OLD.is_active
     and (NEW.access_level <> 'super_admin' or not NEW.is_active) then
    select count(*) into v_remaining from public.admin_access
    where access_level = 'super_admin' and is_active and user_id <> OLD.user_id;
    if v_remaining = 0 then raise exception 'cannot_remove_last_active_super_admin' using errcode = '55000'; end if;
  end if;
  return NEW;
end;
$$;
revoke all on function public.guard_last_active_super_admin() from public, anon, authenticated, service_role;
drop trigger if exists guard_last_active_super_admin_trigger on public.admin_access;
create trigger guard_last_active_super_admin_trigger before update or delete on public.admin_access
for each row execute function public.guard_last_active_super_admin();

create or replace function public.grant_limited_admin(p_email text, p_permissions jsonb)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_target uuid;
  v_key text;
  v_allowed constant text[] := array['dashboard','orders','users','support','broadcast','analytics','withdrawals','catalog'];
begin
  if v_actor is null or not public.is_super_admin(v_actor) then
    raise exception 'super_admin_required' using errcode = '42501';
  end if;
  if p_email is null or length(trim(p_email)) < 5 or length(trim(p_email)) > 254
     or position('@' in p_email) < 2 then
    raise exception 'invalid_admin_email' using errcode = '22023';
  end if;
  if p_permissions is null or jsonb_typeof(p_permissions) <> 'object' then
    raise exception 'invalid_permissions_object' using errcode = '22023';
  end if;
  for v_key in select jsonb_object_keys(p_permissions) loop
    if not (v_key = any(v_allowed)) or jsonb_typeof(p_permissions -> v_key) <> 'boolean' then
      raise exception 'unsupported_admin_permission' using errcode = '22023';
    end if;
  end loop;
  if not exists (select 1 from jsonb_each(p_permissions) e where e.value = 'true'::jsonb) then
    raise exception 'at_least_one_permission_required' using errcode = '22023';
  end if;
  select id into v_target from auth.users where lower(email) = lower(trim(p_email)) limit 1;
  if v_target is null then raise exception 'auth_user_not_found' using errcode = 'P0002'; end if;
  if v_target = v_actor then raise exception 'cannot_convert_owner_to_limited_admin' using errcode = '42501'; end if;
  if exists (select 1 from public.admin_access where user_id = v_target and access_level = 'super_admin') then
    raise exception 'super_admin_cannot_be_downgraded_here' using errcode = '42501';
  end if;
  insert into public.admin_access(user_id, access_level, permissions, is_active, granted_by)
  values (v_target, 'limited_admin', p_permissions, true, v_actor)
  on conflict (user_id) do update
  set access_level = 'limited_admin', permissions = excluded.permissions,
      is_active = true, granted_by = v_actor, updated_at = now();
  return v_target;
end;
$$;

create or replace function public.set_limited_admin_active(p_user_id uuid, p_active boolean)
returns boolean language plpgsql security definer set search_path = ''
as $$
declare v_actor uuid := auth.uid();
begin
  if v_actor is null or not public.is_super_admin(v_actor) then
    raise exception 'super_admin_required' using errcode = '42501';
  end if;
  if p_user_id is null or p_user_id = v_actor then raise exception 'invalid_admin_target' using errcode = '22023'; end if;
  update public.admin_access set is_active = p_active, updated_at = now()
  where user_id = p_user_id and access_level = 'limited_admin';
  return found;
end;
$$;

revoke all on function public.grant_limited_admin(text, jsonb) from public, anon;
revoke all on function public.set_limited_admin_active(uuid, boolean) from public, anon;
grant execute on function public.grant_limited_admin(text, jsonb) to authenticated, service_role;
grant execute on function public.set_limited_admin_active(uuid, boolean) to authenticated, service_role;
