-- Atomic wallet withdrawal RPC regression tests.
-- Run only on a disposable local Supabase database.

BEGIN;
SELECT plan(32);

DO '
DECLARE
  v_user_id uuid := ''10000000-0000-4000-8000-000000000001'';
  v_admin_id uuid := ''10000000-0000-4000-8000-000000000002'';
  v_bot_user_id uuid;
BEGIN
  INSERT INTO auth.users (id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES
    (v_user_id, ''authenticated'', ''authenticated'', ''wallet-test-user@example.invalid'', '''', now(), ''{}''::jsonb, ''{}''::jsonb, now(), now()),
    (v_admin_id, ''authenticated'', ''authenticated'', ''wallet-test-admin@example.invalid'', '''', now(), ''{}''::jsonb, ''{}''::jsonb, now(), now());

  INSERT INTO public.user_roles (user_id, role)
  VALUES (v_user_id, ''booster''::public.app_role), (v_admin_id, ''admin''::public.app_role)
  ON CONFLICT (user_id, role) DO NOTHING;

  INSERT INTO public.bot_users (telegram_id, username, first_name, user_type, linked_auth_user_id)
  VALUES (910000001, ''wallet_test_booster'', ''Wallet Test'', ''booster'', v_user_id)
  RETURNING id INTO v_bot_user_id;

  INSERT INTO public.wallets (bot_user_id, balance, total_earned, total_withdrawn, pending_withdrawal)
  VALUES (v_bot_user_id, 100, 100, 0, 0);
END;
';

SELECT ok(
  has_function_privilege('authenticated', 'public.request_withdrawal(uuid,numeric,text,text)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.request_withdrawal(uuid,numeric,text,text)', 'EXECUTE'),
  'withdrawal request RPC is authenticated-only'
);

SELECT ok(
  has_function_privilege('authenticated', 'public.process_withdrawal(uuid,text,text)', 'EXECUTE')
  AND NOT has_function_privilege('anon', 'public.process_withdrawal(uuid,text,text)', 'EXECUTE'),
  'withdrawal processing RPC is authenticated-only'
);

SELECT ok(
  NOT has_table_privilege('authenticated', 'public.wallets', 'UPDATE')
  AND NOT has_table_privilege('authenticated', 'public.withdraw_requests', 'INSERT')
  AND NOT has_table_privilege('anon', 'public.wallets', 'SELECT'),
  'browser roles cannot write wallet tables and anon cannot read them'
);

SELECT ok(
  NOT has_table_privilege('authenticated', 'private.wallet_ledger_entries', 'SELECT')
  AND NOT has_table_privilege('authenticated', 'private.wallet_ledger_entries', 'INSERT'),
  'wallet ledger is inaccessible to browser roles'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);

SELECT throws_ok(
  'SELECT public.request_withdrawal(''20000000-0000-4000-8000-000000000099'', 10, ''instapay'', ''admin-test'')',
  '42501',
  NULL,
  'non-booster cannot create withdrawal requests'
);

RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);

SELECT is(
  public.request_withdrawal(
    '20000000-0000-4000-8000-000000000001',
    40,
    'instapay',
    'wallet-test-account'
  )->>'status',
  'pending',
  'valid withdrawal is created'
);

RESET ROLE;

SELECT is(
  (SELECT pending_withdrawal FROM public.wallets w JOIN public.bot_users b ON b.id=w.bot_user_id WHERE b.linked_auth_user_id='10000000-0000-4000-8000-000000000001'),
  40::numeric,
  'request reserves funds atomically'
);

SELECT is(
  (SELECT balance FROM public.wallets w JOIN public.bot_users b ON b.id=w.bot_user_id WHERE b.linked_auth_user_id='10000000-0000-4000-8000-000000000001'),
  100::numeric,
  'request does not debit gross balance before approval'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);

SELECT is(
  public.request_withdrawal(
    '20000000-0000-4000-8000-000000000001',
    40,
    'instapay',
    'wallet-test-account'
  )->>'already_processed',
  'true',
  'same idempotency key returns original request'
);

SELECT throws_ok(
  'SELECT public.request_withdrawal(''20000000-0000-4000-8000-000000000001'', 30, ''instapay'', ''wallet-test-account'')',
  '23505',
  NULL,
  'same idempotency key cannot be reused with a different payload'
);

SELECT throws_ok(
  'SELECT public.request_withdrawal(''20000000-0000-4000-8000-000000000003'', 70, ''instapay'', ''wallet-test-account'')',
  '22023',
  NULL,
  'request above available balance is rejected'
);

SELECT throws_ok(
  'SELECT public.request_withdrawal(''20000000-0000-4000-8000-000000000004'', 0, ''instapay'', ''wallet-test-account'')',
  '22023',
  NULL,
  'zero withdrawal is rejected'
);

SELECT throws_ok(
  'SELECT public.process_withdrawal((SELECT id FROM public.withdraw_requests WHERE request_id=''20000000-0000-4000-8000-000000000001''), ''approve'', ''test'')',
  '42501',
  NULL,
  'non-admin cannot process withdrawal'
);

RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);

SELECT is(
  public.process_withdrawal(
    (SELECT id FROM public.withdraw_requests WHERE request_id='20000000-0000-4000-8000-000000000001'),
    'approve',
    'approved in test'
  )->>'status',
  'approved',
  'admin approves pending withdrawal'
);

SELECT is(
  public.process_withdrawal(
    (SELECT id FROM public.withdraw_requests WHERE request_id='20000000-0000-4000-8000-000000000001'),
    'approve',
    'duplicate approval'
  )->>'already_processed',
  'true',
  'duplicate approval is idempotent'
);

RESET ROLE;

SELECT is(
  (SELECT balance FROM public.wallets w JOIN public.bot_users b ON b.id=w.bot_user_id WHERE b.linked_auth_user_id='10000000-0000-4000-8000-000000000001'),
  60::numeric,
  'approval debits balance exactly once'
);

SELECT is(
  (SELECT pending_withdrawal FROM public.wallets w JOIN public.bot_users b ON b.id=w.bot_user_id WHERE b.linked_auth_user_id='10000000-0000-4000-8000-000000000001'),
  0::numeric,
  'approval releases reserved balance'
);

SELECT is(
  (SELECT total_withdrawn FROM public.wallets w JOIN public.bot_users b ON b.id=w.bot_user_id WHERE b.linked_auth_user_id='10000000-0000-4000-8000-000000000001'),
  40::numeric,
  'approval increments total withdrawn exactly once'
);

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);

SELECT is(
  public.request_withdrawal(
    '20000000-0000-4000-8000-000000000002',
    20,
    'vodafone_cash',
    'wallet-test-phone'
  )->>'status',
  'pending',
  'second withdrawal request can reserve remaining funds'
);

RESET ROLE;

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);

SELECT throws_ok(
  'SELECT public.process_withdrawal((SELECT id FROM public.withdraw_requests WHERE request_id=''20000000-0000-4000-8000-000000000002''), NULL, ''test'')',
  '22023',
  NULL,
  'null withdrawal decision is rejected'
);

SELECT is(
  public.process_withdrawal(
    (SELECT id FROM public.withdraw_requests WHERE request_id='20000000-0000-4000-8000-000000000002'),
    'reject',
    'rejected in test'
  )->>'status',
  'rejected',
  'admin rejects pending withdrawal'
);

RESET ROLE;

SELECT is(
  (SELECT balance FROM public.wallets w JOIN public.bot_users b ON b.id=w.bot_user_id WHERE b.linked_auth_user_id='10000000-0000-4000-8000-000000000001'),
  60::numeric,
  'rejection does not debit balance'
);

SELECT is(
  (SELECT pending_withdrawal FROM public.wallets w JOIN public.bot_users b ON b.id=w.bot_user_id WHERE b.linked_auth_user_id='10000000-0000-4000-8000-000000000001'),
  0::numeric,
  'rejection releases reservation'
);

SELECT is(
  (SELECT count(*)::integer FROM private.wallet_ledger_entries),
  4,
  'ledger records reservation and settlement events'
);

INSERT INTO public.withdraw_requests (bot_user_id, wallet_id, amount, status)
SELECT b.id, w.id, 10, 'pending'
FROM public.bot_users b
JOIN public.wallets w ON w.bot_user_id = b.id
WHERE b.linked_auth_user_id = '10000000-0000-4000-8000-000000000001';

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);

SELECT throws_ok(
  'SELECT public.process_withdrawal((SELECT id FROM public.withdraw_requests WHERE amount = 10 AND status = ''pending''), ''reject'', ''legacy test'')',
  '55000',
  NULL,
  'legacy pending withdrawal without reservation ledger requires manual reconciliation'
);

RESET ROLE;

INSERT INTO public.withdraw_requests (bot_user_id, wallet_id, amount, status)
SELECT b.id, w.id, -5, 'pending'
FROM public.bot_users b
JOIN public.wallets w ON w.bot_user_id = b.id
WHERE b.linked_auth_user_id = '10000000-0000-4000-8000-000000000001';

SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);

SELECT throws_ok(
  'SELECT public.process_withdrawal((SELECT id FROM public.withdraw_requests WHERE amount = -5), ''approve'', ''test'')',
  '22023',
  NULL,
  'legacy negative withdrawal cannot be settled'
);

RESET ROLE;

SELECT throws_ok(
  'UPDATE private.wallet_ledger_entries SET amount = 1 WHERE id = (SELECT id FROM private.wallet_ledger_entries LIMIT 1)',
  '55000',
  'wallet ledger entries are append-only',
  'ledger rows cannot be updated'
);


SELECT throws_ok(
  $test$
    INSERT INTO private.wallet_ledger_entries (
      wallet_id, bot_user_id, event_type, amount, reserved_delta,
      balance_after, reserved_after, reference_type, reference_id, idempotency_key
    )
    SELECT w.id, w.bot_user_id, 'withdrawal_reserved', 5, 5,
           60, 5, 'withdrawal', wr.id, 'invalid-ledger-reserve-amount'
    FROM public.withdraw_requests wr
    JOIN public.wallets w ON w.id = wr.wallet_id
    WHERE wr.request_id = '20000000-0000-4000-8000-000000000001'
  $test$,
  '23514',
  NULL,
  'reservation ledger event cannot carry a balance debit'
);

SELECT throws_ok(
  $test$
    INSERT INTO private.wallet_ledger_entries (
      wallet_id, bot_user_id, event_type, amount, reserved_delta,
      balance_after, reserved_after, reference_type, reference_id, idempotency_key
    )
    SELECT w.id, w.bot_user_id, 'withdrawal_reserved', 0, 1,
           10, 11, 'withdrawal', wr.id, 'invalid-ledger-reserve-snapshot'
    FROM public.withdraw_requests wr
    JOIN public.wallets w ON w.id = wr.wallet_id
    WHERE wr.request_id = '20000000-0000-4000-8000-000000000001'
  $test$,
  '23514',
  NULL,
  'reserved ledger snapshot cannot exceed gross balance'
);

SELECT throws_ok(
  $test$
    INSERT INTO private.wallet_ledger_entries (
      wallet_id, bot_user_id, event_type, amount, reserved_delta,
      balance_after, reserved_after, reference_type, reference_id, idempotency_key
    )
    SELECT w.id, w.bot_user_id, 'withdrawal_paid', -5, -4,
           55, 0, 'withdrawal', wr.id, 'invalid-ledger-paid-delta'
    FROM public.withdraw_requests wr
    JOIN public.wallets w ON w.id = wr.wallet_id
    WHERE wr.request_id = '20000000-0000-4000-8000-000000000001'
  $test$,
  '23514',
  NULL,
  'paid ledger event must debit balance and reservation by the same amount'
);

SELECT throws_ok(
  $test$
    INSERT INTO private.wallet_ledger_entries (
      wallet_id, bot_user_id, event_type, amount, reserved_delta,
      balance_after, reserved_after, reference_type, reference_id, idempotency_key
    )
    SELECT w.id, w.bot_user_id, 'withdrawal_released', 0, -1,
           60, 0, 'unrelated', wr.id, 'invalid-ledger-reference-type'
    FROM public.withdraw_requests wr
    JOIN public.wallets w ON w.id = wr.wallet_id
    WHERE wr.request_id = '20000000-0000-4000-8000-000000000001'
  $test$,
  '23514',
  NULL,
  'wallet ledger event must reference a withdrawal'
);

SELECT throws_ok(
  $test$
    INSERT INTO private.wallet_ledger_entries (
      wallet_id, bot_user_id, event_type, amount, reserved_delta,
      balance_after, reserved_after, reference_type, reference_id, idempotency_key
    )
    SELECT w.id, w.bot_user_id, 'withdrawal_released', 0, -1,
           60, 0, 'withdrawal', wr.id, '   '
    FROM public.withdraw_requests wr
    JOIN public.wallets w ON w.id = wr.wallet_id
    WHERE wr.request_id = '20000000-0000-4000-8000-000000000001'
  $test$,
  '23514',
  NULL,
  'wallet ledger idempotency key cannot be blank'
);

SELECT * FROM finish();
ROLLBACK;
