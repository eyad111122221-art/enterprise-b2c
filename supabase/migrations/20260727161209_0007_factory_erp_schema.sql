/*
# Phase 2 — Factory ERP Schema

## Purpose
Adds the complete data layer for the Factory ERP Dashboard: products with
variants, inventory, factory orders, factory employees with granular
permissions, and factory-specific settings. Every table is factory-scoped via
a `factory_id` FK to `profiles` (the factory owner's profile row) and protected
by RLS policies that only allow the factory owner and their employees to access
the data.

## New Functions
- `public.get_factory_id()` — SECURITY DEFINER. Returns the UUID of the factory
  that the calling user owns OR is employed by. Created AFTER all tables exist.

## New Tables
- `products` — factory products with category, brand, pricing, status, tags
- `product_variants` — size/color/option combos per product
- `inventory` — stock levels per product or variant with low-stock thresholds
- `factory_orders` — orders received by the factory with buyer info and totals
- `factory_order_items` — line items in a factory order
- `factory_employees` — staff linked to a factory with role + permissions jsonb
- `factory_settings` — per-factory config (one row per factory, UNIQUE)

## Security (RLS)
All tables use `public.get_factory_id()` to scope access to the caller's
factory. Both the owner and active employees get row-level access. Employee
permission flags are an application-layer concern for finer UI control.

## Important Notes
1. get_factory_id() is defined AFTER factory_employees table exists.
2. Products can have variants; inventory is tracked per product or variant.
3. Factory orders include denormalized buyer info so they work pre-customer-module.
4. factory_settings has UNIQUE on factory_id — one row per factory.
*/
-- ---------- products ----------
CREATE TABLE IF NOT EXISTS public.products (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  factory_id   uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  category_id  uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  brand_id     uuid REFERENCES public.brands(id) ON DELETE SET NULL,
  sku          text,
  name         text NOT NULL,
  name_ar      text,
  description  text,
  unit_id      uuid REFERENCES public.product_units(id) ON DELETE SET NULL,
  base_price   numeric(12,2) NOT NULL DEFAULT 0 CHECK (base_price >= 0),
  cost_price   numeric(12,2) NOT NULL DEFAULT 0 CHECK (cost_price >= 0),
  currency_id  uuid REFERENCES public.currencies(id) ON DELETE SET NULL,
  status       text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','archived')),
  image_url    text,
  weight_kg    numeric(10,3),
  barcode      text,
  tags         jsonb NOT NULL DEFAULT '[]'::jsonb,
  is_active    boolean NOT NULL DEFAULT true,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (factory_id, sku)
);
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

-- ---------- product_variants ----------
CREATE TABLE IF NOT EXISTS public.product_variants (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id      uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  sku             text,
  name            text NOT NULL,
  price_adjustment numeric(12,2) NOT NULL DEFAULT 0,
  weight_kg       numeric(10,3),
  attributes      jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active       boolean NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;

-- ---------- inventory ----------
CREATE TABLE IF NOT EXISTS public.inventory (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  factory_id          uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id          uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  variant_id          uuid REFERENCES public.product_variants(id) ON DELETE CASCADE,
  quantity            integer NOT NULL DEFAULT 0,
  reserved            integer NOT NULL DEFAULT 0,
  low_stock_threshold integer NOT NULL DEFAULT 10,
  location            text,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  UNIQUE (product_id, variant_id)
);
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;

-- ---------- factory_orders ----------
CREATE TABLE IF NOT EXISTS public.factory_orders (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  factory_id      uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  order_number    text NOT NULL,
  buyer_name      text,
  buyer_email     text,
  buyer_phone     text,
  buyer_type      text NOT NULL DEFAULT 'merchant' CHECK (buyer_type IN ('merchant','customer','dropshipper','wholesaler')),
  status          text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','processing','shipped','delivered','cancelled')),
  subtotal        numeric(12,2) NOT NULL DEFAULT 0,
  tax_amount      numeric(12,2) NOT NULL DEFAULT 0,
  shipping_amount numeric(12,2) NOT NULL DEFAULT 0,
  total           numeric(12,2) NOT NULL DEFAULT 0,
  currency_id     uuid REFERENCES public.currencies(id) ON DELETE SET NULL,
  notes           text,
  shipping_address text,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  UNIQUE (factory_id, order_number)
);
ALTER TABLE public.factory_orders ENABLE ROW LEVEL SECURITY;

-- ---------- factory_order_items ----------
CREATE TABLE IF NOT EXISTS public.factory_order_items (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id     uuid NOT NULL REFERENCES public.factory_orders(id) ON DELETE CASCADE,
  product_id   uuid REFERENCES public.products(id) ON DELETE SET NULL,
  variant_id   uuid REFERENCES public.product_variants(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  quantity     integer NOT NULL DEFAULT 1,
  unit_price   numeric(12,2) NOT NULL DEFAULT 0,
  line_total   numeric(12,2) NOT NULL DEFAULT 0,
  created_at   timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.factory_order_items ENABLE ROW LEVEL SECURITY;

-- ---------- factory_employees ----------
CREATE TABLE IF NOT EXISTS public.factory_employees (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  factory_id  uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role        text NOT NULL DEFAULT 'staff' CHECK (role IN ('manager','staff','viewer')),
  permissions jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active   boolean NOT NULL DEFAULT true,
  invited_by  uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (factory_id, employee_id)
);
ALTER TABLE public.factory_employees ENABLE ROW LEVEL SECURITY;

-- ---------- factory_settings ----------
CREATE TABLE IF NOT EXISTS public.factory_settings (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  factory_id           uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  company_name_ar      text,
  logo_url             text,
  description          text,
  default_currency_id  uuid REFERENCES public.currencies(id) ON DELETE SET NULL,
  tax_number           text,
  commercial_reg       text,
  address              text,
  city_id              uuid REFERENCES public.cities(id) ON DELETE SET NULL,
  governorate_id       uuid REFERENCES public.governorates(id) ON DELETE SET NULL,
  country_id           uuid REFERENCES public.countries(id) ON DELETE SET NULL,
  phone                text,
  website              text,
  notification_email   text,
  min_order_value      numeric(12,2) NOT NULL DEFAULT 0,
  auto_accept_orders   boolean NOT NULL DEFAULT false,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.factory_settings ENABLE ROW LEVEL SECURITY;

-- ---------- helper: get the calling user's factory_id (defined after tables exist) ----------
CREATE OR REPLACE FUNCTION public.get_factory_id()
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT COALESCE(
    (SELECT id FROM public.profiles WHERE id = auth.uid() AND account_type = 'factory'),
    (SELECT fe.factory_id FROM public.factory_employees fe
     WHERE fe.employee_id = auth.uid() AND fe.is_active = true LIMIT 1)
  );
$$;

-- ---------- indexes ----------
CREATE INDEX IF NOT EXISTS idx_products_factory ON public.products(factory_id);
CREATE INDEX IF NOT EXISTS idx_products_status ON public.products(status);
CREATE INDEX IF NOT EXISTS idx_product_variants_product ON public.product_variants(product_id);
CREATE INDEX IF NOT EXISTS idx_inventory_factory ON public.inventory(factory_id);
CREATE INDEX IF NOT EXISTS idx_inventory_product ON public.inventory(product_id);
CREATE INDEX IF NOT EXISTS idx_factory_orders_factory ON public.factory_orders(factory_id);
CREATE INDEX IF NOT EXISTS idx_factory_orders_status ON public.factory_orders(status);
CREATE INDEX IF NOT EXISTS idx_factory_order_items_order ON public.factory_order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_factory_employees_factory ON public.factory_employees(factory_id);
CREATE INDEX IF NOT EXISTS idx_factory_employees_employee ON public.factory_employees(employee_id);

-- ---------- RLS: factory-scoped tables ----------
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['products','inventory','factory_orders','factory_employees','factory_settings'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I;', t || '_select', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR SELECT TO authenticated USING (factory_id = public.get_factory_id());', t || '_select', t);

    EXECUTE format('DROP POLICY IF EXISTS %I ON %I;', t || '_insert', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR INSERT TO authenticated WITH CHECK (factory_id = public.get_factory_id());', t || '_insert', t);

    EXECUTE format('DROP POLICY IF EXISTS %I ON %I;', t || '_update', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR UPDATE TO authenticated USING (factory_id = public.get_factory_id()) WITH CHECK (factory_id = public.get_factory_id());', t || '_update', t);

    EXECUTE format('DROP POLICY IF EXISTS %I ON %I;', t || '_delete', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR DELETE TO authenticated USING (factory_id = public.get_factory_id());', t || '_delete', t);
  END LOOP;
END $$;

-- product_variants: scoped through parent product's factory_id
DROP POLICY IF EXISTS "product_variants_select" ON public.product_variants;
CREATE POLICY "product_variants_select"
  ON public.product_variants FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND p.factory_id = public.get_factory_id()));

DROP POLICY IF EXISTS "product_variants_insert" ON public.product_variants;
CREATE POLICY "product_variants_insert"
  ON public.product_variants FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND p.factory_id = public.get_factory_id()));

DROP POLICY IF EXISTS "product_variants_update" ON public.product_variants;
CREATE POLICY "product_variants_update"
  ON public.product_variants FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND p.factory_id = public.get_factory_id()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND p.factory_id = public.get_factory_id()));

DROP POLICY IF EXISTS "product_variants_delete" ON public.product_variants;
CREATE POLICY "product_variants_delete"
  ON public.product_variants FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.products p WHERE p.id = product_id AND p.factory_id = public.get_factory_id()));

-- factory_order_items: scoped through parent order's factory_id
DROP POLICY IF EXISTS "factory_order_items_select" ON public.factory_order_items;
CREATE POLICY "factory_order_items_select"
  ON public.factory_order_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.factory_orders o WHERE o.id = order_id AND o.factory_id = public.get_factory_id()));

DROP POLICY IF EXISTS "factory_order_items_insert" ON public.factory_order_items;
CREATE POLICY "factory_order_items_insert"
  ON public.factory_order_items FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.factory_orders o WHERE o.id = order_id AND o.factory_id = public.get_factory_id()));

DROP POLICY IF EXISTS "factory_order_items_delete" ON public.factory_order_items;
CREATE POLICY "factory_order_items_delete"
  ON public.factory_order_items FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.factory_orders o WHERE o.id = order_id AND o.factory_id = public.get_factory_id()));
