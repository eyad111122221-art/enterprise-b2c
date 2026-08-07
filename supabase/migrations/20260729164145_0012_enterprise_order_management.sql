/*
# Phase 7 — Enterprise Order Management System

## Purpose
Connects Factory, Merchant, Dropshipper and Customer modules into one unified
order workflow. Adds coupons, discounts, tax calculation, multi-currency,
inventory reservation & stock deduction, shipments, invoices, order timeline
events, and return/refund/exchange processing.

## New Tables

### `coupons` — discount coupons
- id (uuid PK)
- code (text, UNIQUE) — coupon code entered at checkout
- description (text, nullable)
- discount_type (text) — 'percentage' | 'fixed'
- discount_value (numeric) — percentage (0-100) or fixed amount
- min_order_amount (numeric, default 0) — minimum subtotal to apply
- max_discount_amount (numeric, nullable) — cap for percentage coupons
- usage_limit (integer, nullable) — total times usable
- used_count (integer, default 0)
- per_customer_limit (integer, default 1)
- starts_at (timestamptz, nullable)
- expires_at (timestamptz, nullable)
- is_active (boolean, default true)
- created_by (uuid FK -> profiles, nullable)
- created_at, updated_at

### `coupon_usages` — tracks which customer used which coupon
- id (uuid PK)
- coupon_id (uuid FK -> coupons ON DELETE CASCADE)
- customer_id (uuid FK -> profiles ON DELETE CASCADE)
- order_id (uuid FK -> customer_orders ON DELETE SET NULL, nullable)
- created_at
- UNIQUE (coupon_id, customer_id, order_id)

### `order_events` — unified order timeline across all module orders
- id (uuid PK)
- order_type (text) — 'customer' | 'factory' | 'merchant' | 'dropshipper'
- order_id (uuid) — ID of the order in its module table
- event_type (text) — 'created'|'confirmed'|'processing'|'shipped'|'delivered'|'cancelled'|'returned'|'status_changed'|'note_added'|'payment_updated'
- title (text)
- description (text, nullable)
- actor_id (uuid FK -> profiles ON DELETE SET NULL, nullable) — who did it
- actor_role (text, nullable) — 'customer'|'factory'|'merchant'|'dropshipper'|'admin'
- metadata (jsonb, default '{}')
- created_at

### `shipments` — shipment records for any order type
- id (uuid PK)
- order_type (text) — 'customer' | 'factory' | 'merchant' | 'dropshipper'
- order_id (uuid)
- shipment_number (text) — e.g. SHP-001
- carrier (text, nullable) — shipping carrier name
- tracking_number (text, nullable)
- status (text, default 'preparing') — 'preparing'|'shipped'|'in_transit'|'delivered'|'failed'
- shipped_at (timestamptz, nullable)
- delivered_at (timestamptz, nullable)
- notes (text, nullable)
- created_by (uuid FK -> profiles ON DELETE SET NULL, nullable)
- created_at, updated_at

### `customer_invoices` — invoices generated for customer orders
- id (uuid PK)
- invoice_number (text) — e.g. INV-C-001
- customer_id (uuid FK -> profiles ON DELETE CASCADE)
- order_id (uuid FK -> customer_orders ON DELETE CASCADE)
- status (text, default 'issued') — 'issued'|'paid'|'void'|'overdue'
- subtotal (numeric, default 0)
- discount_amount (numeric, default 0)
- tax_amount (numeric, default 0)
- shipping_amount (numeric, default 0)
- total (numeric, default 0)
- currency_id (uuid FK -> currencies, nullable)
- issue_date (date)
- due_date (date, nullable)
- paid_date (date, nullable)
- notes (text, nullable)
- created_at, updated_at
- UNIQUE (customer_id, invoice_number)

### `inventory_reservations` — stock reservations during order processing
- id (uuid PK)
- inventory_id (uuid FK -> inventory ON DELETE CASCADE)
- product_id (uuid FK -> products ON DELETE CASCADE)
- factory_id (uuid FK -> profiles ON DELETE CASCADE)
- order_type (text) — 'customer' | 'factory' | 'merchant' | 'dropshipper'
- order_id (uuid)
- quantity (integer, CHECK > 0)
- status (text, default 'active') — 'active'|'fulfilled'|'released'|'deducted'
- expires_at (timestamptz, nullable) — reservation holds expire
- created_at, updated_at

## Modified Tables

### `customer_orders` — add columns for tax, coupon, multi-currency
- tax_amount (numeric, default 0)
- coupon_id (uuid FK -> coupons, nullable)
- coupon_code (text, nullable) — snapshot of code at order time
- exchange_rate (numeric, default 1) — rate from base currency at order time
- base_currency_id (uuid FK -> currencies, nullable)

### `customer_order_items` — add factory_id, tax, discount per line
- factory_id (uuid FK -> profiles, nullable) — already exists, kept for clarity
- tax_amount (numeric, default 0) — per-line tax
- discount_amount (numeric, default 0) — per-line discount

### `customer_returns` — add exchange fields
- exchange_product_id (uuid FK -> products, nullable) — for exchanges
- exchange_status (text, nullable) — 'pending'|'shipped'|'completed'

## Security (RLS)
- coupons: admin can CRUD, authenticated can SELECT (to validate at checkout)
- coupon_usages: customer can SELECT/INSERT own, admin can SELECT all
- order_events: all authenticated can SELECT events for orders they own;
  admin can SELECT all; the actor can INSERT
- shipments: order owner can SELECT, factory/admin can INSERT/UPDATE
- customer_invoices: customer can SELECT own, admin can SELECT all
- inventory_reservations: factory can SELECT/INSERT/UPDATE own, admin all

## Important Notes
1. All existing order tables (factory_orders, merchant_orders, dropshipper_orders,
   customer_orders) remain unchanged in structure — we only ADD columns to
   customer_orders and customer_order_items.
2. The order_events table provides a unified timeline visible to all parties
   involved in an order.
3. Inventory reservations are created when an order is placed and converted to
   deductions when the order is shipped/delivered.
4. Coupons are validated at checkout: active, not expired, usage limit not
   reached, minimum amount met, per-customer limit not exceeded.
*/

-- ========== coupons ==========
CREATE TABLE IF NOT EXISTS public.coupons (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code                 text NOT NULL UNIQUE,
  description          text,
  discount_type        text NOT NULL DEFAULT 'percentage' CHECK (discount_type IN ('percentage','fixed')),
  discount_value       numeric(12,2) NOT NULL DEFAULT 0,
  min_order_amount     numeric(12,2) NOT NULL DEFAULT 0,
  max_discount_amount  numeric(12,2),
  usage_limit          integer,
  used_count           integer NOT NULL DEFAULT 0,
  per_customer_limit   integer NOT NULL DEFAULT 1,
  starts_at            timestamptz,
  expires_at           timestamptz,
  is_active            boolean NOT NULL DEFAULT true,
  created_by           uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.coupons ENABLE ROW LEVEL SECURITY;

-- ========== coupon_usages ==========
CREATE TABLE IF NOT EXISTS public.coupon_usages (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id   uuid NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
  customer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  order_id    uuid REFERENCES public.customer_orders(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (coupon_id, customer_id, order_id)
);
ALTER TABLE public.coupon_usages ENABLE ROW LEVEL SECURITY;

-- ========== order_events ==========
CREATE TABLE IF NOT EXISTS public.order_events (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_type  text NOT NULL CHECK (order_type IN ('customer','factory','merchant','dropshipper')),
  order_id    uuid NOT NULL,
  event_type  text NOT NULL,
  title       text NOT NULL,
  description text,
  actor_id    uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role  text,
  metadata    jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at  timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.order_events ENABLE ROW LEVEL SECURITY;

-- ========== shipments ==========
CREATE TABLE IF NOT EXISTS public.shipments (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_type      text NOT NULL CHECK (order_type IN ('customer','factory','merchant','dropshipper')),
  order_id        uuid NOT NULL,
  shipment_number text NOT NULL,
  carrier         text,
  tracking_number text,
  status          text NOT NULL DEFAULT 'preparing' CHECK (status IN ('preparing','shipped','in_transit','delivered','failed')),
  shipped_at      timestamptz,
  delivered_at    timestamptz,
  notes           text,
  created_by      uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.shipments ENABLE ROW LEVEL SECURITY;

-- ========== customer_invoices ==========
CREATE TABLE IF NOT EXISTS public.customer_invoices (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number  text NOT NULL,
  customer_id     uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  order_id        uuid NOT NULL REFERENCES public.customer_orders(id) ON DELETE CASCADE,
  status          text NOT NULL DEFAULT 'issued' CHECK (status IN ('issued','paid','void','overdue')),
  subtotal        numeric(12,2) NOT NULL DEFAULT 0,
  discount_amount numeric(12,2) NOT NULL DEFAULT 0,
  tax_amount      numeric(12,2) NOT NULL DEFAULT 0,
  shipping_amount numeric(12,2) NOT NULL DEFAULT 0,
  total           numeric(12,2) NOT NULL DEFAULT 0,
  currency_id     uuid REFERENCES public.currencies(id) ON DELETE SET NULL,
  issue_date      date NOT NULL DEFAULT CURRENT_DATE,
  due_date        date,
  paid_date       date,
  notes           text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (customer_id, invoice_number)
);
ALTER TABLE public.customer_invoices ENABLE ROW LEVEL SECURITY;

-- ========== inventory_reservations ==========
CREATE TABLE IF NOT EXISTS public.inventory_reservations (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inventory_id uuid NOT NULL REFERENCES public.inventory(id) ON DELETE CASCADE,
  product_id   uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  factory_id   uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  order_type   text NOT NULL CHECK (order_type IN ('customer','factory','merchant','dropshipper')),
  order_id     uuid NOT NULL,
  quantity     integer NOT NULL CHECK (quantity > 0),
  status       text NOT NULL DEFAULT 'active' CHECK (status IN ('active','fulfilled','released','deducted')),
  expires_at   timestamptz,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.inventory_reservations ENABLE ROW LEVEL SECURITY;

-- ========== ALTER customer_orders: add tax, coupon, currency columns ==========
ALTER TABLE public.customer_orders ADD COLUMN IF NOT EXISTS tax_amount numeric(12,2) NOT NULL DEFAULT 0;
ALTER TABLE public.customer_orders ADD COLUMN IF NOT EXISTS coupon_id uuid REFERENCES public.coupons(id) ON DELETE SET NULL;
ALTER TABLE public.customer_orders ADD COLUMN IF NOT EXISTS coupon_code text;
ALTER TABLE public.customer_orders ADD COLUMN IF NOT EXISTS exchange_rate numeric(10,4) NOT NULL DEFAULT 1.0;
ALTER TABLE public.customer_orders ADD COLUMN IF NOT EXISTS base_currency_id uuid REFERENCES public.currencies(id) ON DELETE SET NULL;

-- ========== ALTER customer_order_items: add tax, discount per line ==========
ALTER TABLE public.customer_order_items ADD COLUMN IF NOT EXISTS tax_amount numeric(12,2) NOT NULL DEFAULT 0;
ALTER TABLE public.customer_order_items ADD COLUMN IF NOT EXISTS discount_amount numeric(12,2) NOT NULL DEFAULT 0;

-- ========== ALTER customer_returns: add exchange fields ==========
ALTER TABLE public.customer_returns ADD COLUMN IF NOT EXISTS exchange_product_id uuid REFERENCES public.products(id) ON DELETE SET NULL;
ALTER TABLE public.customer_returns ADD COLUMN IF NOT EXISTS exchange_status text CHECK (exchange_status IS NULL OR exchange_status IN ('pending','shipped','completed'));

-- ========== Indexes ==========
CREATE INDEX IF NOT EXISTS idx_coupons_code ON public.coupons(code);
CREATE INDEX IF NOT EXISTS idx_coupon_usages_customer ON public.coupon_usages(customer_id);
CREATE INDEX IF NOT EXISTS idx_order_events_order ON public.order_events(order_type, order_id);
CREATE INDEX IF NOT EXISTS idx_shipments_order ON public.shipments(order_type, order_id);
CREATE INDEX IF NOT EXISTS idx_customer_invoices_customer ON public.customer_invoices(customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_invoices_order ON public.customer_invoices(order_id);
CREATE INDEX IF NOT EXISTS idx_inventory_reservations_product ON public.inventory_reservations(product_id);
CREATE INDEX IF NOT EXISTS idx_inventory_reservations_factory ON public.inventory_reservations(factory_id);

-- ========== RLS: coupons ==========
-- Admin can CRUD, authenticated can SELECT (to validate at checkout)
DROP POLICY IF EXISTS "coupons_select" ON public.coupons;
CREATE POLICY "coupons_select" ON public.coupons FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "coupons_insert" ON public.coupons;
CREATE POLICY "coupons_insert" ON public.coupons FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));

DROP POLICY IF EXISTS "coupons_update" ON public.coupons;
CREATE POLICY "coupons_update" ON public.coupons FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));

DROP POLICY IF EXISTS "coupons_delete" ON public.coupons;
CREATE POLICY "coupons_delete" ON public.coupons FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));

-- ========== RLS: coupon_usages ==========
DROP POLICY IF EXISTS "coupon_usages_select" ON public.coupon_usages;
CREATE POLICY "coupon_usages_select" ON public.coupon_usages FOR SELECT TO authenticated
  USING (customer_id = auth.uid() OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));

DROP POLICY IF EXISTS "coupon_usages_insert" ON public.coupon_usages;
CREATE POLICY "coupon_usages_insert" ON public.coupon_usages FOR INSERT TO authenticated
  WITH CHECK (customer_id = auth.uid());

-- ========== RLS: order_events ==========
-- All authenticated can SELECT events for orders they own; admin can SELECT all
DROP POLICY IF EXISTS "order_events_select" ON public.order_events;
CREATE POLICY "order_events_select" ON public.order_events FOR SELECT TO authenticated
  USING (
    -- admin sees everything
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
    -- customer sees events for their customer orders
    OR (order_type = 'customer' AND EXISTS (
      SELECT 1 FROM public.customer_orders o
      WHERE o.id = order_id AND o.customer_id = auth.uid()))
    -- factory sees events for their factory orders
    OR (order_type = 'factory' AND EXISTS (
      SELECT 1 FROM public.factory_orders o
      WHERE o.id = order_id AND (o.factory_id = public.get_factory_id() OR o.factory_id = auth.uid())))
    -- merchant sees events for their merchant orders
    OR (order_type = 'merchant' AND EXISTS (
      SELECT 1 FROM public.merchant_orders o
      WHERE o.id = order_id AND (o.merchant_id = public.get_merchant_id() OR o.merchant_id = auth.uid())))
    -- dropshipper sees events for their dropshipper orders
    OR (order_type = 'dropshipper' AND EXISTS (
      SELECT 1 FROM public.dropshipper_orders o
      WHERE o.id = order_id AND (o.dropshipper_id = public.get_dropshipper_id() OR o.dropshipper_id = auth.uid())))
  );

-- Any authenticated user can insert events (the application controls what events get created)
DROP POLICY IF EXISTS "order_events_insert" ON public.order_events;
CREATE POLICY "order_events_insert" ON public.order_events FOR INSERT TO authenticated
  WITH CHECK (true);

-- ========== RLS: shipments ==========
DROP POLICY IF EXISTS "shipments_select" ON public.shipments;
CREATE POLICY "shipments_select" ON public.shipments FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
    OR (order_type = 'customer' AND EXISTS (
      SELECT 1 FROM public.customer_orders o WHERE o.id = order_id AND o.customer_id = auth.uid()))
    OR (order_type = 'factory' AND EXISTS (
      SELECT 1 FROM public.factory_orders o WHERE o.id = order_id AND (o.factory_id = public.get_factory_id() OR o.factory_id = auth.uid())))
    OR (order_type = 'merchant' AND EXISTS (
      SELECT 1 FROM public.merchant_orders o WHERE o.id = order_id AND (o.merchant_id = public.get_merchant_id() OR o.merchant_id = auth.uid())))
    OR (order_type = 'dropshipper' AND EXISTS (
      SELECT 1 FROM public.dropshipper_orders o WHERE o.id = order_id AND (o.dropshipper_id = public.get_dropshipper_id() OR o.dropshipper_id = auth.uid())))
  );

DROP POLICY IF EXISTS "shipments_insert" ON public.shipments;
CREATE POLICY "shipments_insert" ON public.shipments FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
    OR public.get_factory_id() IS NOT NULL
  );

DROP POLICY IF EXISTS "shipments_update" ON public.shipments;
CREATE POLICY "shipments_update" ON public.shipments FOR UPDATE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
    OR public.get_factory_id() IS NOT NULL
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
    OR public.get_factory_id() IS NOT NULL
  );

-- ========== RLS: customer_invoices ==========
DROP POLICY IF EXISTS "customer_invoices_select" ON public.customer_invoices;
CREATE POLICY "customer_invoices_select" ON public.customer_invoices FOR SELECT TO authenticated
  USING (
    customer_id = auth.uid()
    OR EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
  );

DROP POLICY IF EXISTS "customer_invoices_insert" ON public.customer_invoices;
CREATE POLICY "customer_invoices_insert" ON public.customer_invoices FOR INSERT TO authenticated
  WITH CHECK (customer_id = auth.uid());

DROP POLICY IF EXISTS "customer_invoices_update" ON public.customer_invoices;
CREATE POLICY "customer_invoices_update" ON public.customer_invoices FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));

-- ========== RLS: inventory_reservations ==========
DROP POLICY IF EXISTS "inventory_reservations_select" ON public.inventory_reservations;
CREATE POLICY "inventory_reservations_select" ON public.inventory_reservations FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
    OR factory_id = public.get_factory_id()
    OR factory_id = auth.uid()
  );

DROP POLICY IF EXISTS "inventory_reservations_insert" ON public.inventory_reservations;
CREATE POLICY "inventory_reservations_insert" ON public.inventory_reservations FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
    OR factory_id = public.get_factory_id()
    OR factory_id = auth.uid()
  );

DROP POLICY IF EXISTS "inventory_reservations_update" ON public.inventory_reservations;
CREATE POLICY "inventory_reservations_update" ON public.inventory_reservations FOR UPDATE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
    OR factory_id = public.get_factory_id()
    OR factory_id = auth.uid()
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
    OR factory_id = public.get_factory_id()
    OR factory_id = auth.uid()
  );

DROP POLICY IF EXISTS "inventory_reservations_delete" ON public.inventory_reservations;
CREATE POLICY "inventory_reservations_delete" ON public.inventory_reservations FOR DELETE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
    OR factory_id = public.get_factory_id()
    OR factory_id = auth.uid()
  );
