-- pgbench runs each script in its own transaction; explicit boundaries are
-- required so SET LOCAL applies to the authenticated request context.
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub', '30000000-0000-4000-8000-000000000001', true);
SELECT set_config('xpro.client_id', (:client_id)::text, true);
-- Align both clients so they contend for the same wallet row.
SELECT pg_sleep(0.5);
DO $concurrency$
DECLARE
  v_client_id text := current_setting('xpro.client_id');
  v_request_id uuid := md5('xpro-wallet-concurrency-' || current_setting('xpro.client_id'))::uuid;
BEGIN
  BEGIN
    PERFORM public.request_withdrawal(
      v_request_id,
      70,
      'instapay',
      'concurrency-test-account'
    );
    INSERT INTO public.wallet_concurrency_test_results(client_id, request_id, outcome)
    VALUES (v_client_id, v_request_id, 'accepted');
  EXCEPTION WHEN SQLSTATE '22023' THEN
    INSERT INTO public.wallet_concurrency_test_results(client_id, request_id, outcome)
    VALUES (v_client_id, v_request_id, 'insufficient_balance');
  END;
END
$concurrency$;
COMMIT;
