/*
# Phase 9.5c — Fix anon EXECUTE on SECURITY DEFINER functions

The REVOKE FROM anon didn't work because EXECUTE is granted to the
`public` role by default, and anon inherits from public. We need to
REVOKE FROM public and then GRANT only to authenticated.

handle_new_user and increment_product_view keep public EXECUTE
(intentionally callable by anon).
*/

-- Revoke EXECUTE from public (affects anon via inheritance)
REVOKE EXECUTE ON FUNCTION public.is_admin() FROM public;
REVOKE EXECUTE ON FUNCTION public.is_admin_role(text) FROM public;
REVOKE EXECUTE ON FUNCTION public.is_super_admin() FROM public;
REVOKE EXECUTE ON FUNCTION public.get_factory_id() FROM public;
REVOKE EXECUTE ON FUNCTION public.get_merchant_id() FROM public;
REVOKE EXECUTE ON FUNCTION public.get_dropshipper_id() FROM public;
REVOKE EXECUTE ON FUNCTION public.get_customer_id() FROM public;
REVOKE EXECUTE ON FUNCTION public.log_audit(text, text, uuid, jsonb) FROM public;
REVOKE EXECUTE ON FUNCTION public.reserve_inventory(uuid, uuid, text, uuid, integer) FROM public;
REVOKE EXECUTE ON FUNCTION public.deduct_inventory(uuid) FROM public;
REVOKE EXECUTE ON FUNCTION public.release_reservation(uuid) FROM public;
REVOKE EXECUTE ON FUNCTION public.claim_coupon(uuid, uuid, uuid, numeric) FROM public;
REVOKE EXECUTE ON FUNCTION public.debit_wallet(uuid, numeric, text, text, text) FROM public;
REVOKE EXECUTE ON FUNCTION public.credit_wallet(uuid, numeric, text, text, text) FROM public;
REVOKE EXECUTE ON FUNCTION public.next_support_ticket_number() FROM public;

-- Grant EXECUTE only to authenticated
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_admin_role(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_super_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_factory_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_merchant_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_dropshipper_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_customer_id() TO authenticated;
GRANT EXECUTE ON FUNCTION public.log_audit(text, text, uuid, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_inventory(uuid, uuid, text, uuid, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.deduct_inventory(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.release_reservation(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.claim_coupon(uuid, uuid, uuid, numeric) TO authenticated;
GRANT EXECUTE ON FUNCTION public.debit_wallet(uuid, numeric, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.credit_wallet(uuid, numeric, text, text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.next_support_ticket_number() TO authenticated;
