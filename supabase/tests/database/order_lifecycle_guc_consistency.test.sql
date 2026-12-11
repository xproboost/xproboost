BEGIN;
SELECT plan(2);

SELECT ok(
  (
    SELECT p.prosrc LIKE '%app.order_lifecycle_rpc%'
       AND p.prosrc NOT LIKE '%app.order_completion_rpc%'
    FROM pg_proc p
    WHERE p.oid = to_regprocedure('public.confirm_order_completion(uuid, uuid, uuid)')
  ),
  'booster completion RPC uses the unified order lifecycle guard'
);

SELECT ok(
  (
    SELECT p.prosrc LIKE '%app.order_lifecycle_rpc%'
       AND p.prosrc NOT LIKE '%app.order_completion_rpc%'
    FROM pg_proc p
    WHERE p.oid = to_regprocedure('private.guard_order_status_transition()')
  ),
  'order status guard checks the same lifecycle GUC'
);

SELECT * FROM finish();
ROLLBACK;
