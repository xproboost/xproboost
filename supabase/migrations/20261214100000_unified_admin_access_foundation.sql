-- Unified administrator access foundation.
-- Applied to production Supabase project before this file was committed.
-- Keeps legacy user_roles intact while introducing a separate, scoped admin layer.

create table if not exists public.admin_access (
  user_id uuid primary key references auth.users(id) on delete cascade,
  access_level text not null check (access_level in ('super_admin','limited_admin')),
  permissions jsonb not null default '{}'::jsonb check (jsonb_typeof(permissions) = 'object'),
  is_active boolean not null default true,
  granted_by uuid null references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint admin_access_super_admin_permissions check (
    access_level <> 'super_admin' or permissions = '{}'::jsonb
  )
);

create table if not exists public.admin_audit_log (
  id bigint generated always as identity primary key,
  actor_user_id uuid null references auth.users(id) on delete set null,
  target_user_id uuid null references auth.users(id) on delete set null,
  action text not null,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now()
);

create index if not exists admin_audit_log_created_at_idx on public.admin_audit_log(created_at desc);
create index if not exists admin_audit_log_target_user_idx on public.admin_audit_log(target_user_id, created_at desc);

alter table public.admin_access enable row level security;
alter table public.admin_audit_log enable row level security;

create or replace function public.is_super_admin(p_user_id uuid default auth.uid())
returns boolean language sql stable security definer set search_path = ''
as $$
  select (p_user_id = auth.uid() or auth.role() = 'service_role')
    and exists (
      select 1 from public.admin_access aa
      where aa.user_id = p_user_id and aa.access_level = 'super_admin' and aa.is_active
    );
$$;

create or replace function public.has_admin_permission(p_permission text, p_user_id uuid default auth.uid())
returns boolean language sql stable security definer set search_path = ''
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

drop policy if exists admin_access_read_own on public.admin_access;
create policy admin_access_read_own on public.admin_access
for select to authenticated using (user_id = auth.uid());

drop policy if exists admin_access_super_admin_manage on public.admin_access;
create policy admin_access_super_admin_manage on public.admin_access
for all to authenticated
using (public.is_super_admin(auth.uid()))
with check (public.is_super_admin(auth.uid()));

drop policy if exists admin_audit_super_admin_read on public.admin_audit_log;
create policy admin_audit_super_admin_read on public.admin_audit_log
for select to authenticated using (public.is_super_admin(auth.uid()));

create or replace function public.log_admin_access_change()
returns trigger language plpgsql security definer set search_path = ''
as $$
declare
  v_actor uuid := auth.uid();
  v_target uuid;
  v_old jsonb;
  v_new jsonb;
  v_action text;
begin
  if TG_OP = 'DELETE' then
    v_target := OLD.user_id;
    v_old := jsonb_build_object('access_level', OLD.access_level, 'permissions', OLD.permissions, 'is_active', OLD.is_active);
    v_action := 'admin_access_deleted';
  elsif TG_OP = 'UPDATE' then
    v_target := NEW.user_id;
    v_old := jsonb_build_object('access_level', OLD.access_level, 'permissions', OLD.permissions, 'is_active', OLD.is_active);
    v_new := jsonb_build_object('access_level', NEW.access_level, 'permissions', NEW.permissions, 'is_active', NEW.is_active);
    v_action := 'admin_access_updated';
  else
    v_target := NEW.user_id;
    v_new := jsonb_build_object('access_level', NEW.access_level, 'permissions', NEW.permissions, 'is_active', NEW.is_active);
    v_action := 'admin_access_granted';
  end if;
  insert into public.admin_audit_log(actor_user_id, target_user_id, action, old_data, new_data)
  values (v_actor, v_target, v_action, v_old, v_new);
  if TG_OP = 'DELETE' then return OLD; else return NEW; end if;
end;
$$;

revoke all on function public.log_admin_access_change() from public, anon, authenticated, service_role;
drop trigger if exists admin_access_audit_trigger on public.admin_access;
create trigger admin_access_audit_trigger
after insert or update or delete on public.admin_access
for each row execute function public.log_admin_access_change();

grant select on public.admin_access, public.admin_audit_log to authenticated;
grant insert, update, delete on public.admin_access to authenticated;
grant usage, select on sequence public.admin_audit_log_id_seq to service_role;

insert into public.admin_access(user_id, access_level, permissions, is_active, granted_by)
select u.id, 'super_admin', '{}'::jsonb, true, u.id
from auth.users u
where lower(u.email) = lower('xproboosting@gmail.com')
on conflict (user_id) do update
set access_level = 'super_admin', permissions = '{}'::jsonb, is_active = true, updated_at = now();
