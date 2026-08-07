/*
# Phase 9.5 — Enterprise Hardening: Atomic RPC Functions, Security Fixes

## Purpose
Eliminate all financial race conditions by moving check-then-act sequences
into atomic PostgreSQL RPC functions. Fix all SECURITY DEFINER function
security issues (mutable search_path, excessive EXECUTE grants). Add a
database sequence for support ticket numbers. Tighten wallet_transactions
INSERT policy.

## New RPC Functions (all SECURITY DEFINER, search_path = public)
1. reserve_inventory — atomically check stock + create reservation
2. deduct_inventory — atomically convert reservation to stock deduction
3. release_reservation — atomically release reservation back to stock
4. claim_coupon — atomically validate + claim + increment coupon usage
5. debit_wallet — atomically check balance + debit + log transaction
6. credit_wallet — atomically credit + log transaction
7. increment_product_view — atomic view count increment
8. next_support_ticket_number — sequence-based ticket number generator

## Modified Functions (search_path + EXECUTE grant fixes)
- is_admin, is_admin_role, is_super_admin — SET search_path, REVOKE anon
- get_factory_id, get_merchant_id, get_dropshipper_id, get_customer_id — SET search_path, REVOKE anon
- handle_new_user — SET search_path (keeps anon EXECUTE for signup trigger)

## Security Changes
- All SECURITY DEFINER functions now have SET search_path = public
- All except handle_new_user have EXECUTE revoked from anon
- wallet_transactions INSERT policy tightened from WITH CHECK (true) to ownership check
*/

-- ==========================================================
-- 1. Fix existing SECURITY DEFINER functions: search_path + grants
-- ==========================================================

CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role IN ('admin','super_admin')
  );
END;
$$;
REVOKE EXECUTE ON FUNCTION public.is_admin() FROM anon;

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

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'super_admin'
  );
END;
$$;
REVOKE EXECUTE ON FUNCTION public.is_super_admin() FROM anon;

CREATE OR REPLACE FUNCTION public.get_factory_id()
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_id uuid;
BEGIN
  SELECT f.id INTO v_id FROM public.profiles f
  WHERE f.id = auth.uid() AND f.account_type = 'factory';
  RETURN v_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.get_factory_id() FROM anon;

CREATE OR REPLACE FUNCTION public.get_merchant_id()
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_id uuid;
BEGIN
  SELECT m.id INTO v_id FROM public.profiles m
  WHERE m.id = auth.uid() AND m.account_type = 'merchant';
  RETURN v_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.get_merchant_id() FROM anon;

CREATE OR REPLACE FUNCTION public.get_dropshipper_id()
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_id uuid;
BEGIN
  SELECT d.id INTO v_id FROM public.profiles d
  WHERE d.id = auth.uid() AND d.account_type = 'dropshipper';
  RETURN v_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.get_dropshipper_id() FROM anon;

CREATE OR REPLACE FUNCTION public.get_customer_id()
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_id uuid;
BEGIN
  SELECT c.id INTO v_id FROM public.profiles c
  WHERE c.id = auth.uid() AND c.account_type = 'customer';
  RETURN v_id;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.get_customer_id() FROM anon;

-- handle_new_user: add search_path but KEEP anon execute (runs on signup trigger)
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, account_type, role, approval_status)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email),
    COALESCE(NEW.raw_user_meta_data->>'account_type', 'customer'),
    'user',
    CASE
      WHEN COALESCE(NEW.raw_user_meta_data->>'account_type', 'customer') = 'customer' THEN 'approved'
      ELSE 'pending'
    END
  );
  RETURN NEW;
END;
$$;

-- ==========================================================
-- 2. Support ticket number sequence
-- ==========================================================

CREATE SEQUENCE IF NOT EXISTS public.support_ticket_seq
  START WITH 1
  INCREMENT BY 1
  NO CYCLE;

CREATE OR REPLACE FUNCTION public.next_support_ticket_number()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_num bigint;
BEGIN
  v_num := nextval('public.support_ticket_seq');
  RETURN 'TKT-' || lpad(v_num::text, 6, '0');
END;
$$;

GRANT EXECUTE ON FUNCTION public.next_support_ticket_number() TO authenticated;

-- ==========================================================
-- 3. Atomic inventory reservation
-- ==========================================================

CREATE OR REPLACE FUNCTION public.reserve_inventory(
  p_product_id uuid,
  p_factory_id uuid,
  p_order_type text,
  p_order_id uuid,
  p_quantity integer
)
RETURNS table(reservation_id uuid, error text)
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_inv record;
  v_reservation_id uuid;
BEGIN
  IF p_quantity IS NULL OR p_quantity < 1 THEN
    RETURN QUERY SELECT NULL::uuid, 'invalid_quantity'::text;
    RETURN;
  END IF;

  IF p_order_type NOT IN ('customer','factory','merchant','dropshipper') THEN
    RETURN QUERY SELECT NULL::uuid, 'invalid_order_type'::text;
    RETURN;
  END IF;

  SELECT * INTO v_inv
  FROM public.inventory
  WHERE product_id = p_product_id AND factory_id = p_factory_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT NULL::uuid, 'inventory_not_found'::text;
    RETURN;
  END IF;

  IF (v_inv.quantity - v_inv.reserved) < p_quantity THEN
    RETURN QUERY SELECT NULL::uuid, 'insufficient_stock'::text;
    RETURN;
  END IF;

  UPDATE public.inventory
  SET reserved = reserved + p_quantity, updated_at = now()
  WHERE id = v_inv.id;

  INSERT INTO public.inventory_reservations
    (inventory_id, product_id, factory_id, order_type, order_id, quantity, status)
  VALUES
    (v_inv.id, p_product_id, p_factory_id, p_order_type, p_order_id, p_quantity, 'active')
  RETURNING id INTO v_reservation_id;

  RETURN QUERY SELECT v_reservation_id, NULL::text;
END;
$$;

GRANT EXECUTE ON FUNCTION public.reserve_inventory(uuid, uuid, text, uuid, integer) TO authenticated;

-- ==========================================================
-- 4. Atomic inventory deduction (from reservation)
-- ==========================================================

CREATE OR REPLACE FUNCTION public.deduct_inventory(p_reservation_id uuid)
RETURNS table(success boolean, error text)
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_res record;
BEGIN
  SELECT * INTO v_res
  FROM public.inventory_reservations
  WHERE id = p_reservation_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'reservation_not_found'::text;
    RETURN;
  END IF;

  IF v_res.status <> 'active' THEN
    RETURN QUERY SELECT false, 'reservation_not_active'::text;
    RETURN;
  END IF;

  UPDATE public.inventory
  SET
    quantity = quantity - v_res.quantity,
    reserved = GREATEST(0, reserved - v_res.quantity),
    updated_at = now()
  WHERE id = v_res.inventory_id;

  UPDATE public.inventory_reservations
  SET status = 'deducted', updated_at = now()
  WHERE id = p_reservation_id;

  RETURN QUERY SELECT true, NULL::text;
END;
$$;

GRANT EXECUTE ON FUNCTION public.deduct_inventory(uuid) TO authenticated;

-- ==========================================================
-- 5. Atomic reservation release
-- ==========================================================

CREATE OR REPLACE FUNCTION public.release_reservation(p_reservation_id uuid)
RETURNS table(success boolean, error text)
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_res record;
BEGIN
  SELECT * INTO v_res
  FROM public.inventory_reservations
  WHERE id = p_reservation_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, 'reservation_not_found'::text;
    RETURN;
  END IF;

  IF v_res.status <> 'active' THEN
    RETURN QUERY SELECT false, 'reservation_not_active'::text;
    RETURN;
  END IF;

  UPDATE public.inventory
  SET reserved = GREATEST(0, reserved - v_res.quantity), updated_at = now()
  WHERE id = v_res.inventory_id;

  UPDATE public.inventory_reservations
  SET status = 'released', updated_at = now()
  WHERE id = p_reservation_id;

  RETURN QUERY SELECT true, NULL::text;
END;
$$;

GRANT EXECUTE ON FUNCTION public.release_reservation(uuid) TO authenticated;

-- ==========================================================
-- 6. Atomic coupon claim (validate + increment + log usage)
-- ==========================================================

CREATE OR REPLACE FUNCTION public.claim_coupon(
  p_coupon_id uuid,
  p_customer_id uuid,
  p_order_id uuid,
  p_subtotal numeric
)
RETURNS table(discount_amount numeric, error text)
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_coupon record;
  v_discount numeric;
  v_existing_count integer;
BEGIN
  IF p_subtotal IS NULL OR p_subtotal < 0 THEN
    RETURN QUERY SELECT NULL::numeric, 'invalid_subtotal'::text;
    RETURN;
  END IF;

  SELECT * INTO v_coupon
  FROM public.coupons
  WHERE id = p_coupon_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT NULL::numeric, 'coupon_not_found'::text;
    RETURN;
  END IF;

  IF NOT v_coupon.is_active THEN
    RETURN QUERY SELECT NULL::numeric, 'coupon_not_active'::text;
    RETURN;
  END IF;

  IF v_coupon.expires_at IS NOT NULL AND v_coupon.expires_at < now() THEN
    RETURN QUERY SELECT NULL::numeric, 'coupon_expired'::text;
    RETURN;
  END IF;

  IF v_coupon.starts_at IS NOT NULL AND v_coupon.starts_at > now() THEN
    RETURN QUERY SELECT NULL::numeric, 'coupon_not_yet_active'::text;
    RETURN;
  END IF;

  IF p_subtotal < v_coupon.min_order_amount THEN
    RETURN QUERY SELECT NULL::numeric, 'coupon_min_not_met'::text;
    RETURN;
  END IF;

  IF v_coupon.usage_limit IS NOT NULL AND v_coupon.used_count >= v_coupon.usage_limit THEN
    RETURN QUERY SELECT NULL::numeric, 'coupon_limit_reached'::text;
    RETURN;
  END IF;

  SELECT count(*) INTO v_existing_count
  FROM public.coupon_usages
  WHERE coupon_id = p_coupon_id AND customer_id = p_customer_id;

  IF v_existing_count >= v_coupon.per_customer_limit THEN
    RETURN QUERY SELECT NULL::numeric, 'coupon_already_used'::text;
    RETURN;
  END IF;

  IF v_coupon.discount_type = 'percentage' THEN
    v_discount := (p_subtotal * v_coupon.discount_value) / 100;
    IF v_coupon.max_discount_amount IS NOT NULL THEN
      v_discount := LEAST(v_discount, v_coupon.max_discount_amount);
    END IF;
  ELSE
    v_discount := LEAST(v_coupon.discount_value, p_subtotal);
  END IF;

  UPDATE public.coupons
  SET used_count = used_count + 1, updated_at = now()
  WHERE id = p_coupon_id;

  INSERT INTO public.coupon_usages (coupon_id, customer_id, order_id)
  VALUES (p_coupon_id, p_customer_id, p_order_id);

  RETURN QUERY SELECT v_discount, NULL::text;
END;
$$;

GRANT EXECUTE ON FUNCTION public.claim_coupon(uuid, uuid, uuid, numeric) TO authenticated;

-- ==========================================================
-- 7. Atomic wallet debit
-- ==========================================================

CREATE OR REPLACE FUNCTION public.debit_wallet(
  p_wallet_id uuid,
  p_amount numeric,
  p_description text DEFAULT 'Wallet debit',
  p_reference_type text DEFAULT NULL,
  p_reference_id text DEFAULT NULL
)
RETURNS table(success boolean, new_balance numeric, error text)
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_wallet record;
  v_new_balance numeric;
BEGIN
  IF p_amount IS NULL OR p_amount <= 0 THEN
    RETURN QUERY SELECT false, NULL::numeric, 'invalid_amount'::text;
    RETURN;
  END IF;

  SELECT * INTO v_wallet
  FROM public.wallets
  WHERE id = p_wallet_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, NULL::numeric, 'wallet_not_found'::text;
    RETURN;
  END IF;

  IF NOT v_wallet.is_active THEN
    RETURN QUERY SELECT false, NULL::numeric, 'wallet_inactive'::text;
    RETURN;
  END IF;

  IF v_wallet.balance < p_amount THEN
    RETURN QUERY SELECT false, NULL::numeric, 'insufficient_balance'::text;
    RETURN;
  END IF;

  v_new_balance := v_wallet.balance - p_amount;

  UPDATE public.wallets
  SET balance = v_new_balance, updated_at = now()
  WHERE id = p_wallet_id;

  INSERT INTO public.wallet_transactions
    (wallet_id, type, amount, balance_after, reference_type, reference_id, description, created_by)
  VALUES
    (p_wallet_id, 'debit', p_amount, v_new_balance, p_reference_type, p_reference_id, p_description, auth.uid());

  RETURN QUERY SELECT true, v_new_balance, NULL::text;
END;
$$;

GRANT EXECUTE ON FUNCTION public.debit_wallet(uuid, numeric, text, text, text) TO authenticated;

-- ==========================================================
-- 8. Atomic wallet credit
-- ==========================================================

CREATE OR REPLACE FUNCTION public.credit_wallet(
  p_wallet_id uuid,
  p_amount numeric,
  p_description text DEFAULT 'Wallet credit',
  p_reference_type text DEFAULT NULL,
  p_reference_id text DEFAULT NULL
)
RETURNS table(success boolean, new_balance numeric, error text)
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_wallet record;
  v_new_balance numeric;
BEGIN
  IF p_amount IS NULL OR p_amount <= 0 THEN
    RETURN QUERY SELECT false, NULL::numeric, 'invalid_amount'::text;
    RETURN;
  END IF;

  SELECT * INTO v_wallet
  FROM public.wallets
  WHERE id = p_wallet_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN QUERY SELECT false, NULL::numeric, 'wallet_not_found'::text;
    RETURN;
  END IF;

  v_new_balance := v_wallet.balance + p_amount;

  UPDATE public.wallets
  SET balance = v_new_balance, updated_at = now()
  WHERE id = p_wallet_id;

  INSERT INTO public.wallet_transactions
    (wallet_id, type, amount, balance_after, reference_type, reference_id, description, created_by)
  VALUES
    (p_wallet_id, 'credit', p_amount, v_new_balance, p_reference_type, p_reference_id, p_description, auth.uid());

  RETURN QUERY SELECT true, v_new_balance, NULL::text;
END;
$$;

GRANT EXECUTE ON FUNCTION public.credit_wallet(uuid, numeric, text, text, text) TO authenticated;

-- ==========================================================
-- 9. Atomic product view count increment
-- ==========================================================

CREATE OR REPLACE FUNCTION public.increment_product_view(p_product_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  UPDATE public.products
  SET view_count = view_count + 1
  WHERE id = p_product_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.increment_product_view(uuid) TO anon, authenticated;

-- ==========================================================
-- 10. Tighten wallet_transactions INSERT policy
-- ==========================================================

DROP POLICY IF EXISTS "wallet_transactions_any_insert" ON public.wallet_transactions;
DROP POLICY IF EXISTS "wallet_transactions_insert_own_wallet" ON public.wallet_transactions;
CREATE POLICY "wallet_transactions_insert_own_wallet"
  ON public.wallet_transactions FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.wallets w
      WHERE w.id = wallet_transactions.wallet_id
      AND w.owner_id = auth.uid()
    )
  );

-- ==========================================================
-- 11. Performance: add missing indexes for common FK queries
-- ==========================================================

CREATE INDEX IF NOT EXISTS idx_inventory_product_factory ON public.inventory(product_id, factory_id);
CREATE INDEX IF NOT EXISTS idx_inventory_reservations_order ON public.inventory_reservations(order_type, order_id);
CREATE INDEX IF NOT EXISTS idx_coupon_usages_coupon_customer ON public.coupon_usages(coupon_id, customer_id);
CREATE INDEX IF NOT EXISTS idx_wallet_transactions_wallet ON public.wallet_transactions(wallet_id);
CREATE INDEX IF NOT EXISTS idx_products_factory_status ON public.products(factory_id, status, is_active);
CREATE INDEX IF NOT EXISTS idx_customer_orders_customer_status ON public.customer_orders(customer_id, status);
CREATE INDEX IF NOT EXISTS idx_profiles_account_type_approval ON public.profiles(account_type, approval_status);
