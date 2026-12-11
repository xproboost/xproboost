-- Align the booster completion RPC with the unified order-lifecycle guard.
-- Older deployed copies used app.order_completion_rpc; the lifecycle contract uses
-- app.order_lifecycle_rpc across every trusted order transition.
DO $migration$
DECLARE
  v_definition text;
BEGIN
  SELECT pg_get_functiondef('public.confirm_order_completion(uuid, uuid, uuid)'::regprocedure)
  INTO v_definition;

  IF position('app.order_completion_rpc' IN v_definition) > 0 THEN
    EXECUTE replace(v_definition, 'app.order_completion_rpc', 'app.order_lifecycle_rpc');
  END IF;

  SELECT pg_get_functiondef('private.guard_order_status_transition()'::regprocedure)
  INTO v_definition;

  IF position('app.order_completion_rpc' IN v_definition) > 0 THEN
    EXECUTE replace(v_definition, 'app.order_completion_rpc', 'app.order_lifecycle_rpc');
  END IF;
END;
$migration$;
