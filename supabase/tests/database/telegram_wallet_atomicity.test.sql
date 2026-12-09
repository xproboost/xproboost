-- Regression checks for atomic Telegram wallet RPCs.
-- Run only against a disposable local Supabase database after applying migrations:
--   supabase start
--   supabase db reset
--   supabase test db
-- Never run this suite against production.

begin;

select plan(27);

select ok(to_regprocedure('public.telegram_create_wallet_order(uuid,uuid,jsonb)') is not null,
  'wallet order RPC exists');
select ok(to_regprocedure('public.telegram_create_manual_order(uuid,uuid,jsonb)') is not null,
  'manual order RPC exists');
select ok(to_regprocedure('public.telegram_complete_order(uuid,uuid)') is not null,
  'completion RPC exists');
select ok(to_regprocedure('public.telegram_create_withdrawal(uuid,uuid,numeric,text,text,uuid)') is not null,
  'withdrawal creation RPC exists');
select ok(to_regprocedure('public.telegram_cancel_order(uuid,uuid)') is not null,
  'cancel and refund RPC exists');
select ok(to_regprocedure('public.telegram_process_withdrawal(uuid,boolean)') is not null,
  'admin withdrawal processing RPC exists');

select ok(has_function_privilege('service_role', 'public.telegram_create_wallet_order(uuid,uuid,jsonb)', 'EXECUTE'),
  'service_role can execute wallet order RPC');
select ok(has_function_privilege('service_role', 'public.telegram_create_manual_order(uuid,uuid,jsonb)', 'EXECUTE'),
  'service_role can execute manual order RPC');
select ok(has_function_privilege('service_role', 'public.telegram_complete_order(uuid,uuid)', 'EXECUTE'),
  'service_role can execute completion RPC');
select ok(has_function_privilege('service_role', 'public.telegram_create_withdrawal(uuid,uuid,numeric,text,text,uuid)', 'EXECUTE'),
  'service_role can execute withdrawal creation RPC');
select ok(has_function_privilege('service_role', 'public.telegram_cancel_order(uuid,uuid)', 'EXECUTE'),
  'service_role can execute cancellation RPC');
select ok(has_function_privilege('service_role', 'public.telegram_process_withdrawal(uuid,boolean)', 'EXECUTE'),
  'service_role can execute withdrawal processing RPC');

select ok(
  not has_function_privilege('anon', 'public.telegram_create_wallet_order(uuid,uuid,jsonb)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.telegram_create_wallet_order(uuid,uuid,jsonb)', 'EXECUTE'),
  'browser roles cannot execute wallet order RPC directly'
);
select ok(
  not has_function_privilege('anon', 'public.telegram_create_manual_order(uuid,uuid,jsonb)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.telegram_create_manual_order(uuid,uuid,jsonb)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.telegram_complete_order(uuid,uuid)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.telegram_complete_order(uuid,uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.telegram_create_withdrawal(uuid,uuid,numeric,text,text,uuid)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.telegram_create_withdrawal(uuid,uuid,numeric,text,text,uuid)', 'EXECUTE')
  and not has_function_privilege('anon', 'public.telegram_cancel_order(uuid,uuid)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.telegram_cancel_order(uuid,uuid)', 'EXECUTE'),
  'browser roles cannot execute the remaining financial RPCs directly'
);
select ok(
  not has_function_privilege('anon', 'public.telegram_process_withdrawal(uuid,boolean)', 'EXECUTE')
  and not has_function_privilege('authenticated', 'public.telegram_process_withdrawal(uuid,boolean)', 'EXECUTE'),
  'browser roles cannot process withdrawals directly'
);

select ok(
  (select relrowsecurity from pg_class where oid = 'public.wallet_transactions'::regclass),
  'wallet ledger has RLS enabled'
);
select ok(
  not has_table_privilege('anon', 'public.wallet_transactions', 'SELECT')
  and not has_table_privilege('authenticated', 'public.wallet_transactions', 'SELECT'),
  'browser roles cannot read the private wallet ledger directly'
);
select ok(
  has_table_privilege('service_role', 'public.wallet_transactions', 'SELECT')
  and has_table_privilege('service_role', 'public.wallet_transactions', 'INSERT')
  and not has_table_privilege('service_role', 'public.wallet_transactions', 'UPDATE')
  and not has_table_privilege('service_role', 'public.wallet_transactions', 'DELETE'),
  'service_role has only the intended direct ledger privileges'
);
select ok(
  exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'orders_telegram_idempotency_key_uidx')
  and exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'withdraw_requests_idempotency_key_uidx'),
  'order and withdrawal idempotency indexes exist'
);
select ok(
  exists (select 1 from pg_indexes where schemaname = 'public' and indexname = 'referral_earnings_order_id_uidx'),
  'referral earnings cannot be duplicated for the same order'
);
select ok(
  exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'orders' and column_name = 'paid_from_wallet')
  and exists (select 1 from information_schema.columns where table_schema = 'public' and table_name = 'wallet_transactions' and column_name = 'idempotency_key'),
  'wallet payment source and ledger idempotency columns exist'
);


select ok(
  (select p.prosecdef and p.proconfig @> array['search_path=""']
   from pg_proc p where p.oid = 'public.telegram_create_wallet_order(uuid,uuid,jsonb)'::regprocedure),
  'wallet order RPC is SECURITY DEFINER with empty search_path'
);
select ok(
  (select p.prosecdef and p.proconfig @> array['search_path=""']
   from pg_proc p where p.oid = 'public.telegram_create_manual_order(uuid,uuid,jsonb)'::regprocedure),
  'manual order RPC is SECURITY DEFINER with empty search_path'
);
select ok(
  (select p.prosecdef and p.proconfig @> array['search_path=""']
   from pg_proc p where p.oid = 'public.telegram_complete_order(uuid,uuid)'::regprocedure),
  'completion RPC is SECURITY DEFINER with empty search_path'
);
select ok(
  (select p.prosecdef and p.proconfig @> array['search_path=""']
   from pg_proc p where p.oid = 'public.telegram_create_withdrawal(uuid,uuid,numeric,text,text,uuid)'::regprocedure),
  'withdrawal creation RPC is SECURITY DEFINER with empty search_path'
);
select ok(
  (select p.prosecdef and p.proconfig @> array['search_path=""']
   from pg_proc p where p.oid = 'public.telegram_cancel_order(uuid,uuid)'::regprocedure),
  'cancel RPC is SECURITY DEFINER with empty search_path'
);
select ok(
  (select p.prosecdef and p.proconfig @> array['search_path=""']
   from pg_proc p where p.oid = 'public.telegram_process_withdrawal(uuid,boolean)'::regprocedure),
  'withdrawal processing RPC is SECURITY DEFINER with empty search_path'
);

select * from finish();

rollback;
