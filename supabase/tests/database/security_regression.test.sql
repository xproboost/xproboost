-- Xpro Boost database security regression checks.
-- Run only against a disposable local Supabase database after applying migrations:
--   supabase start
--   supabase db reset
--   supabase test db
-- Never point this suite at the production project.
--
-- Some assertions intentionally describe the required secure end-state and will
-- fail against the current production schema until the withdrawal policy and
-- guest RPC search_path are hardened.

begin;

select plan(13);

-- The legacy guest RPC accepts client-supplied financial fields. It must remain
-- unavailable to browser roles; checkout must use create_order instead.
select ok(
  not has_function_privilege('anon', 'public.guest_create_order(jsonb)', 'EXECUTE'),
  'anon cannot execute legacy guest_create_order'
);

select ok(
  not has_function_privilege('authenticated', 'public.guest_create_order(jsonb)', 'EXECUTE'),
  'authenticated cannot execute legacy guest_create_order'
);

-- SECURITY DEFINER functions must not inherit an attacker-controlled search_path.
select ok(
  coalesce(
    (select p.proconfig @> array['search_path=""']
     from pg_proc p
     where p.oid = 'public.guest_create_order(jsonb)'::regprocedure),
    false
  ),
  'guest_create_order uses an empty search_path'
);

select ok(
  (select p.prosecdef
   from pg_proc p
   where p.oid = 'public.create_order(uuid,numeric,jsonb,text,uuid,text,text,text,uuid)'::regprocedure),
  'create_order remains SECURITY DEFINER'
);

select ok(
  coalesce(
    (select p.proconfig @> array['search_path=""']
     from pg_proc p
     where p.oid = 'public.create_order(uuid,numeric,jsonb,text,uuid,text,text,text,uuid)'::regprocedure),
    false
  ),
  'create_order uses an empty search_path'
);

-- Private idempotency and rate-limit state must stay inaccessible to browser roles.
select ok(
  (select c.relrowsecurity
   from pg_class c
   join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relname = 'order_request_idempotency'),
  'order_request_idempotency has RLS enabled'
);

select ok(
  (select c.relrowsecurity
   from pg_class c
   join pg_namespace n on n.oid = c.relnamespace
   where n.nspname = 'public' and c.relname = 'order_creation_rate_limits'),
  'order_creation_rate_limits has RLS enabled'
);

select ok(
  not has_table_privilege('anon', 'public.order_request_idempotency', 'SELECT')
  and not has_table_privilege('anon', 'public.order_request_idempotency', 'INSERT'),
  'anon has no direct access to idempotency records'
);

select ok(
  not has_table_privilege('authenticated', 'public.order_request_idempotency', 'SELECT')
  and not has_table_privilege('authenticated', 'public.order_request_idempotency', 'INSERT'),
  'authenticated has no direct access to idempotency records'
);

-- Withdrawal requests must be created only through an atomic, balance-reserving
-- RPC. A row-level insert policy alone permits unreserved concurrent requests.
select ok(
  not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'withdraw_requests'
      and cmd in ('INSERT', 'ALL')
      and roles && array['anon']::name[]
  ),
  'anon has no withdrawal insert policy'
);

select ok(
  not exists (
    select 1 from pg_policies
    where schemaname = 'public'
      and tablename = 'withdraw_requests'
      and cmd in ('INSERT', 'ALL')
      and roles && array['authenticated']::name[]
      and coalesce(qual, '') not like '%has_role%'
  ),
  'authenticated users cannot insert withdrawals directly'
);

select ok(
  coalesce(
    (select p.proconfig @> array['search_path=""']
     from pg_proc p
     where p.oid = 'public.get_booster_assigned_orders()'::regprocedure),
    false
  ),
  'get_booster_assigned_orders uses an empty search_path'
);

select ok(
  coalesce(
    (select p.proconfig @> array['search_path=""']
     from pg_proc p
     where p.oid = 'public.has_role(uuid,public.app_role)'::regprocedure),
    false
  ),
  'has_role uses an empty search_path'
);

select * from finish();

rollback;
