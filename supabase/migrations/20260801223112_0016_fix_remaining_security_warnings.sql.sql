/*
# Phase 9.5b — Fix remaining security advisor warnings

## Purpose
1. Drop the duplicate is_admin_role(text) function left over from the
   failed first migration attempt (it was recreated without search_path).
2. Revoke EXECUTE from anon on all SECURITY DEFINER functions that
   should only be callable by authenticated users.
3. Keep anon EXECUTE only on handle_new_user (signup trigger) and
   increment_product_view (public browsing).

## Security Changes
- REVOKE EXECUTE FROM anon on: is_admin, is_admin_role, is_super_admin,
  get_factory_id, get_merchant_id, get_dropshipper_id, get_customer_id,
  log_audit, reserve_inventory, deduct_inventory, release_reservation,
  claim_coupon, debit_wallet, credit_wallet, next_support_ticket_number
- KEEP anon EXECUTE on: handle_new_user, increment_product_view
*/

-- Drop the old is_admin_role without search_path (from failed first migration)
DROP FUNCTION IF EXISTS public.is_admin_role(text) CASCADE;

-- Re-create with search_path (the surviving version from 0015)
CREATE OR REPLACE FUNCTION public.is_admin_role(p_role text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  RETURN p_role IN ('admin','super_admin');
END;
$$;
REVOKE EXECUTE ON FUNCTION public.is_admin_role(text) FROM anon;

-- Revoke EXECUTE from anon on all security functions
REVOKE EXECUTE ON FUNCTION public.is_admin() FROM anon;
REVOKE EXECUTE ON FUNCTION public.is_super_admin() FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_factory_id() FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_merchant_id() FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_dropshipper_id() FROM anon;
REVOKE EXECUTE ON FUNCTION public.get_customer_id() FROM anon;
REVOKE EXECUTE ON FUNCTION public.log_audit(text, text, uuid, jsonb) FROM anon;

-- Revoke EXECUTE from anon on financial RPC functions
REVOKE EXECUTE ON FUNCTION public.reserve_inventory(uuid, uuid, text, uuid, integer) FROM anon;
REVOKE EXECUTE ON FUNCTION public.deduct_inventory(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.release_reservation(uuid) FROM anon;
REVOKE EXECUTE ON FUNCTION public.claim_coupon(uuid, uuid, uuid, numeric) FROM anon;
REVOKE EXECUTE ON FUNCTION public.debit_wallet(uuid, numeric, text, text, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.credit_wallet(uuid, numeric, text, text, text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.next_support_ticket_number() FROM anon;

-- Keep anon EXECUTE on handle_new_user and increment_product_view (intentionally public)
GRANT EXECUTE ON FUNCTION public.handle_new_user() TO anon;
GRANT EXECUTE ON FUNCTION public.increment_product_view(uuid) TO anon;
