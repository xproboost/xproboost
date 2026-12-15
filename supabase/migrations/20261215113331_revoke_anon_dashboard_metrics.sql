-- Dashboard metrics contain administrative totals and recent customer/order details.
-- The function performs its own admin permission check, but anonymous callers should
-- not be able to invoke the SECURITY DEFINER function at all.
REVOKE EXECUTE ON FUNCTION public.get_admin_dashboard_metrics() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_admin_dashboard_metrics() TO authenticated, service_role;
