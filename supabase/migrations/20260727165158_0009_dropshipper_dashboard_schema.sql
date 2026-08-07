/*
# Phase 4 — Dropshipper Dashboard Schema

## Purpose
Adds the complete data layer for the Dropshipper Dashboard: importing products
from approved factories into a personal catalog, managing retail customers and
their orders, tracking earnings (margin between retail price and factory cost),
and dropshipper employees with granular permissions. Dropshippers act as
intermediaries — they source products from factories, set their own retail
prices, and sell to customers without holding inventory.

## New Functions
- `public.get_dropshipper_id()` — SECURITY DEFINER. Returns the UUID of the
  dropshipper's company that the calling user owns OR is employed by. Defined
  AFTER all tables exist (mirrors get_factory_id / get_merchant_id pattern).

## New Tables

### `dropshipper_employees` — staff accounts linked to a dropshipper
- `id` (uuid PK)
- `dropshipper_id` (uuid FK -> profiles ON DELETE CASCADE)
- `employee_id` (uuid FK -> profiles ON DELETE CASCADE)
- `role` (text, default 'staff') — 'manager' | 'staff' | 'viewer'
- `permissions` (jsonb, default '{}') — {catalog, imports, orders, customers, earnings, analytics, employees, settings}
- `is_active` (boolean, default true)
- `invited_by` (uuid FK -> profiles, nullable)
- `created_at`, `updated_at`
- UNIQUE (dropshipper_id, employee_id)

### `dropshipper_settings` — per-dropshipper config (one row, UNIQUE)
- `id` (uuid PK)
- `dropshipper_id` (uuid FK -> profiles ON DELETE CASCADE, unique)
- `company_name_ar` (text, nullable), `logo_url` (text, nullable), `description` (text, nullable)
- `default_currency_id` (uuid FK -> currencies, nullable)
- `tax_number` (text, nullable), `commercial_reg` (text, nullable)
- `address` (text, nullable), `city_id`, `governorate_id`, `country_id` (FKs, nullable)
- `phone` (text, nullable), `website` (text, nullable)
- `notification_email` (text, nullable)
- `default_markup_percent` (numeric(5,2), default 20) — default retail markup over factory price.
- `auto_import` (boolean, default false) — auto-import new factory products.
- `created_at`, `updated_at`

### `dropshipper_catalog` — products the dropshipper has imported for resale
- `id` (uuid PK)
- `dropshipper_id` (uuid FK -> profiles ON DELETE CASCADE)
- `source_product_id` (uuid FK -> products ON DELETE CASCADE) — the factory product being resold.
- `factory_id` (uuid FK -> profiles ON DELETE CASCADE) — denormalized for quick filtering.
- `retail_price` (numeric(12,2)) — the dropshipper's selling price.
- `cost_price` (numeric(12,2), default 0) — snapshot of factory price at import time.
- `markup_percent` (numeric(5,2), default 0) — margin percentage applied.
- `is_active` (boolean, default true) — whether the dropshipper is currently selling this.
- `notes` (text, nullable)
- `created_at`, `updated_at`
- UNIQUE (dropshipper_id, source_product_id) — can't import the same product twice.

### `dropshipper_imports` — import history/batch log
- `id` (uuid PK)
- `dropshipper_id` (uuid FK -> profiles ON DELETE CASCADE)
- `factory_id` (uuid FK -> profiles ON DELETE CASCADE)
- `import_count` (integer, default 0) — number of products imported in this batch.
- `markup_percent` (numeric(5,2), default 20) — markup applied to this batch.
- `status` (text, default 'completed') — 'pending' | 'completed' | 'failed'.
- `notes` (text, nullable)
- `created_at`

### `dropshipper_customers` — retail customers managed by the dropshipper
- `id` (uuid PK)
- `dropshipper_id` (uuid FK -> profiles ON DELETE CASCADE)
- `name` (text), `email` (text, nullable), `phone` (text, nullable)
- `address` (text, nullable), `city_id` (uuid FK -> cities, nullable)
- `notes` (text, nullable)
- `total_orders` (integer, default 0) — denormalized count.
- `total_spent` (numeric(12,2), default 0) — denormalized lifetime value.
- `created_at`, `updated_at`

### `dropshipper_orders` — orders from the dropshipper's customers
- `id` (uuid PK)
- `order_number` (text) — human-readable, e.g. DO-001.
- `dropshipper_id` (uuid FK -> profiles ON DELETE CASCADE)
- `customer_id` (uuid FK -> dropshipper_customers ON DELETE SET NULL, nullable)
- `customer_name` (text) — snapshot in case customer record is deleted.
- `customer_email` (text, nullable), `customer_phone` (text, nullable)
- `shipping_address` (text, nullable)
- `status` (text, default 'pending') — 'pending' | 'confirmed' | 'processing' | 'shipped' | 'delivered' | 'cancelled'.
- `subtotal` (numeric(12,2), default 0) — total retail price.
- `total_cost` (numeric(12,2), default 0) — total cost from factory.
- `shipping_amount` (numeric(12,2), default 0)
- `total` (numeric(12,2), default 0) — amount customer pays.
- `earnings` (numeric(12,2), default 0) — profit = subtotal - total_cost.
- `currency_id` (uuid FK -> currencies, nullable)
- `notes` (text, nullable)
- `created_at`, `updated_at`
- UNIQUE (dropshipper_id, order_number)

### `dropshipper_order_items` — line items in a dropshipper order
- `id` (uuid PK)
- `order_id` (uuid FK -> dropshipper_orders ON DELETE CASCADE)
- `catalog_item_id` (uuid FK -> dropshipper_catalog ON DELETE SET NULL, nullable)
- `source_product_id` (uuid FK -> products ON DELETE SET NULL, nullable)
- `product_name` (text) — snapshot.
- `quantity` (integer, default 1)
- `retail_price` (numeric(12,2), default 0) — per-unit selling price.
- `cost_price` (numeric(12,2), default 0) — per-unit factory cost.
- `line_total` (numeric(12,2), default 0) — quantity * retail_price.
- `line_cost` (numeric(12,2), default 0) — quantity * cost_price.
- `line_earnings` (numeric(12,2), default 0) — line_total - line_cost.
- `created_at`

### `dropshipper_earnings` — earnings ledger entries
- `id` (uuid PK)
- `dropshipper_id` (uuid FK -> profiles ON DELETE CASCADE)
- `order_id` (uuid FK -> dropshipper_orders ON DELETE SET NULL, nullable)
- `amount` (numeric(12,2)) — earnings amount.
- `type` (text, default 'order') — 'order' | 'adjustment' | 'refund'.
- `description` (text, nullable)
- `created_at`

## Security (RLS)
- All dropshipper-scoped tables use `dropshipper_id = get_dropshipper_id()`.
- dropshipper_order_items scoped through parent order's dropshipper_id.
- Browse policies from Phase 3 (approved factories + active products) are reused
  — dropshippers can browse factory products the same way merchants can.

## Important Notes
1. Dropshippers import factory products into their catalog with a retail markup.
2. Each catalog item tracks the source product, cost price (snapshot), retail price,
   and markup percentage.
3. Orders track both retail total (what customer pays) and cost total (what factory
   charges), with earnings = subtotal - total_cost.
4. Earnings ledger records per-order earnings plus manual adjustments.
5. Customers are managed directly by the dropshipper (no self-service customer portal yet).
*/
-- ---------- dropshipper_employees ----------
CREATE TABLE IF NOT EXISTS public.dropshipper_employees (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dropshipper_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  employee_id   uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role          text NOT NULL DEFAULT 'staff' CHECK (role IN ('manager','staff','viewer')),
  permissions   jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active     boolean NOT NULL DEFAULT true,
  invited_by    uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (dropshipper_id, employee_id)
);
ALTER TABLE public.dropshipper_employees ENABLE ROW LEVEL SECURITY;

-- ---------- dropshipper_settings ----------
CREATE TABLE IF NOT EXISTS public.dropshipper_settings (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dropshipper_id         uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  company_name_ar        text,
  logo_url               text,
  description            text,
  default_currency_id    uuid REFERENCES public.currencies(id) ON DELETE SET NULL,
  tax_number             text,
  commercial_reg         text,
  address                text,
  city_id                uuid REFERENCES public.cities(id) ON DELETE SET NULL,
  governorate_id         uuid REFERENCES public.governorates(id) ON DELETE SET NULL,
  country_id             uuid REFERENCES public.countries(id) ON DELETE SET NULL,
  phone                  text,
  website                text,
  notification_email     text,
  default_markup_percent numeric(5,2) NOT NULL DEFAULT 20,
  auto_import            boolean NOT NULL DEFAULT false,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.dropshipper_settings ENABLE ROW LEVEL SECURITY;

-- ---------- dropshipper_catalog ----------
CREATE TABLE IF NOT EXISTS public.dropshipper_catalog (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dropshipper_id    uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  source_product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  factory_id        uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  retail_price      numeric(12,2) NOT NULL DEFAULT 0 CHECK (retail_price >= 0),
  cost_price        numeric(12,2) NOT NULL DEFAULT 0,
  markup_percent    numeric(5,2) NOT NULL DEFAULT 0,
  is_active         boolean NOT NULL DEFAULT true,
  notes             text,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now(),
  UNIQUE (dropshipper_id, source_product_id)
);
ALTER TABLE public.dropshipper_catalog ENABLE ROW LEVEL SECURITY;

-- ---------- dropshipper_imports ----------
CREATE TABLE IF NOT EXISTS public.dropshipper_imports (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dropshipper_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  factory_id     uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  import_count   integer NOT NULL DEFAULT 0,
  markup_percent numeric(5,2) NOT NULL DEFAULT 20,
  status         text NOT NULL DEFAULT 'completed' CHECK (status IN ('pending','completed','failed')),
  notes          text,
  created_at     timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.dropshipper_imports ENABLE ROW LEVEL SECURITY;

-- ---------- dropshipper_customers ----------
CREATE TABLE IF NOT EXISTS public.dropshipper_customers (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dropshipper_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name           text NOT NULL,
  email          text,
  phone          text,
  address        text,
  city_id        uuid REFERENCES public.cities(id) ON DELETE SET NULL,
  notes          text,
  total_orders   integer NOT NULL DEFAULT 0,
  total_spent    numeric(12,2) NOT NULL DEFAULT 0,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.dropshipper_customers ENABLE ROW LEVEL SECURITY;

-- ---------- dropshipper_orders ----------
CREATE TABLE IF NOT EXISTS public.dropshipper_orders (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number    text NOT NULL,
  dropshipper_id  uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  customer_id     uuid REFERENCES public.dropshipper_customers(id) ON DELETE SET NULL,
  customer_name   text NOT NULL,
  customer_email  text,
  customer_phone  text,
  shipping_address text,
  status          text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','processing','shipped','delivered','cancelled')),
  subtotal        numeric(12,2) NOT NULL DEFAULT 0,
  total_cost      numeric(12,2) NOT NULL DEFAULT 0,
  shipping_amount numeric(12,2) NOT NULL DEFAULT 0,
  total           numeric(12,2) NOT NULL DEFAULT 0,
  earnings        numeric(12,2) NOT NULL DEFAULT 0,
  currency_id     uuid REFERENCES public.currencies(id) ON DELETE SET NULL,
  notes           text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (dropshipper_id, order_number)
);
ALTER TABLE public.dropshipper_orders ENABLE ROW LEVEL SECURITY;

-- ---------- dropshipper_order_items ----------
CREATE TABLE IF NOT EXISTS public.dropshipper_order_items (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id         uuid NOT NULL REFERENCES public.dropshipper_orders(id) ON DELETE CASCADE,
  catalog_item_id  uuid REFERENCES public.dropshipper_catalog(id) ON DELETE SET NULL,
  source_product_id uuid REFERENCES public.products(id) ON DELETE SET NULL,
  product_name     text NOT NULL,
  quantity         integer NOT NULL DEFAULT 1,
  retail_price     numeric(12,2) NOT NULL DEFAULT 0,
  cost_price       numeric(12,2) NOT NULL DEFAULT 0,
  line_total       numeric(12,2) NOT NULL DEFAULT 0,
  line_cost        numeric(12,2) NOT NULL DEFAULT 0,
  line_earnings    numeric(12,2) NOT NULL DEFAULT 0,
  created_at       timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.dropshipper_order_items ENABLE ROW LEVEL SECURITY;

-- ---------- dropshipper_earnings ----------
CREATE TABLE IF NOT EXISTS public.dropshipper_earnings (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  dropshipper_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  order_id       uuid REFERENCES public.dropshipper_orders(id) ON DELETE SET NULL,
  amount         numeric(12,2) NOT NULL DEFAULT 0,
  type           text NOT NULL DEFAULT 'order' CHECK (type IN ('order','adjustment','refund')),
  description    text,
  created_at     timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.dropshipper_earnings ENABLE ROW LEVEL SECURITY;

-- ---------- helper: get_dropshipper_id (after tables exist) ----------
CREATE OR REPLACE FUNCTION public.get_dropshipper_id()
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT COALESCE(
    (SELECT id FROM public.profiles WHERE id = auth.uid() AND account_type = 'dropshipper'),
    (SELECT de.dropshipper_id FROM public.dropshipper_employees de
     WHERE de.employee_id = auth.uid() AND de.is_active = true LIMIT 1)
  );
$$;

-- ---------- indexes ----------
CREATE INDEX IF NOT EXISTS idx_dropshipper_employees_dropshipper ON public.dropshipper_employees(dropshipper_id);
CREATE INDEX IF NOT EXISTS idx_dropshipper_employees_employee ON public.dropshipper_employees(employee_id);
CREATE INDEX IF NOT EXISTS idx_dropshipper_catalog_dropshipper ON public.dropshipper_catalog(dropshipper_id);
CREATE INDEX IF NOT EXISTS idx_dropshipper_catalog_factory ON public.dropshipper_catalog(factory_id);
CREATE INDEX IF NOT EXISTS idx_dropshipper_customers_dropshipper ON public.dropshipper_customers(dropshipper_id);
CREATE INDEX IF NOT EXISTS idx_dropshipper_orders_dropshipper ON public.dropshipper_orders(dropshipper_id);
CREATE INDEX IF NOT EXISTS idx_dropshipper_orders_status ON public.dropshipper_orders(status);
CREATE INDEX IF NOT EXISTS idx_dropshipper_order_items_order ON public.dropshipper_order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_dropshipper_earnings_dropshipper ON public.dropshipper_earnings(dropshipper_id);

-- ---------- RLS: dropshipper-scoped tables ----------
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['dropshipper_employees','dropshipper_settings','dropshipper_catalog','dropshipper_imports','dropshipper_customers','dropshipper_orders','dropshipper_earnings'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I;', t || '_select', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR SELECT TO authenticated USING (dropshipper_id = public.get_dropshipper_id());', t || '_select', t);

    EXECUTE format('DROP POLICY IF EXISTS %I ON %I;', t || '_insert', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR INSERT TO authenticated WITH CHECK (dropshipper_id = public.get_dropshipper_id());', t || '_insert', t);

    EXECUTE format('DROP POLICY IF EXISTS %I ON %I;', t || '_update', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR UPDATE TO authenticated USING (dropshipper_id = public.get_dropshipper_id()) WITH CHECK (dropshipper_id = public.get_dropshipper_id());', t || '_update', t);

    EXECUTE format('DROP POLICY IF EXISTS %I ON %I;', t || '_delete', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR DELETE TO authenticated USING (dropshipper_id = public.get_dropshipper_id());', t || '_delete', t);
  END LOOP;
END $$;

-- ---------- RLS: dropshipper_order_items (scoped through parent order) ----------
DROP POLICY IF EXISTS "dropshipper_order_items_select" ON public.dropshipper_order_items;
CREATE POLICY "dropshipper_order_items_select"
  ON public.dropshipper_order_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.dropshipper_orders o WHERE o.id = order_id AND o.dropshipper_id = public.get_dropshipper_id()));

DROP POLICY IF EXISTS "dropshipper_order_items_insert" ON public.dropshipper_order_items;
CREATE POLICY "dropshipper_order_items_insert"
  ON public.dropshipper_order_items FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.dropshipper_orders o WHERE o.id = order_id AND o.dropshipper_id = public.get_dropshipper_id()));

DROP POLICY IF EXISTS "dropshipper_order_items_delete" ON public.dropshipper_order_items;
CREATE POLICY "dropshipper_order_items_delete"
  ON public.dropshipper_order_items FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.dropshipper_orders o WHERE o.id = order_id AND o.dropshipper_id = public.get_dropshipper_id()));
