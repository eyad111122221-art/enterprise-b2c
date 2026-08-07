/*
# Phase 3 — Merchant Dashboard Schema (retry with same filename)

Fixes the RLS: merchant_employees, merchant_settings, and merchant_favorites
only have merchant_id (no factory_id), so their SELECT policy should not
reference factory_id. The other tables (rfqs, merchant_orders, merchant_invoices,
merchant_messages) have both merchant_id and factory_id so both sides can read.
*/
-- ---------- merchant_employees ----------
CREATE TABLE IF NOT EXISTS public.merchant_employees (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role        text NOT NULL DEFAULT 'staff' CHECK (role IN ('manager','staff','viewer')),
  permissions jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active   boolean NOT NULL DEFAULT true,
  invited_by  uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (merchant_id, employee_id)
);
ALTER TABLE public.merchant_employees ENABLE ROW LEVEL SECURITY;

-- ---------- merchant_settings ----------
CREATE TABLE IF NOT EXISTS public.merchant_settings (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id           uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  company_name_ar       text,
  logo_url              text,
  description           text,
  default_currency_id   uuid REFERENCES public.currencies(id) ON DELETE SET NULL,
  tax_number            text,
  commercial_reg        text,
  address               text,
  city_id               uuid REFERENCES public.cities(id) ON DELETE SET NULL,
  governorate_id        uuid REFERENCES public.governorates(id) ON DELETE SET NULL,
  country_id            uuid REFERENCES public.countries(id) ON DELETE SET NULL,
  phone                 text,
  website               text,
  notification_email    text,
  default_payment_terms text,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.merchant_settings ENABLE ROW LEVEL SECURITY;

-- ---------- merchant_favorites ----------
CREATE TABLE IF NOT EXISTS public.merchant_favorites (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  factory_id  uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (merchant_id, factory_id)
);
ALTER TABLE public.merchant_favorites ENABLE ROW LEVEL SECURITY;

-- ---------- rfqs ----------
CREATE TABLE IF NOT EXISTS public.rfqs (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rfq_number             text NOT NULL,
  merchant_id            uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  factory_id             uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status                 text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','sent','responded','accepted','rejected','expired','cancelled')),
  title                  text NOT NULL,
  description            text,
  expected_delivery_date date,
  currency_id            uuid REFERENCES public.currencies(id) ON DELETE SET NULL,
  notes                  text,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  UNIQUE (merchant_id, rfq_number)
);
ALTER TABLE public.rfqs ENABLE ROW LEVEL SECURITY;

-- ---------- rfq_items ----------
CREATE TABLE IF NOT EXISTS public.rfq_items (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rfq_id         uuid NOT NULL REFERENCES public.rfqs(id) ON DELETE CASCADE,
  product_id     uuid REFERENCES public.products(id) ON DELETE SET NULL,
  product_name   text NOT NULL,
  quantity       integer NOT NULL DEFAULT 1,
  unit_id        uuid REFERENCES public.product_units(id) ON DELETE SET NULL,
  specifications text,
  target_price   numeric(12,2),
  created_at     timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.rfq_items ENABLE ROW LEVEL SECURITY;

-- ---------- rfq_responses ----------
CREATE TABLE IF NOT EXISTS public.rfq_responses (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rfq_id        uuid NOT NULL UNIQUE REFERENCES public.rfqs(id) ON DELETE CASCADE,
  factory_id    uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status        text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','accepted','declined')),
  total_price   numeric(12,2) NOT NULL DEFAULT 0,
  delivery_days integer,
  valid_until   date,
  notes         text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.rfq_responses ENABLE ROW LEVEL SECURITY;

-- ---------- rfq_response_items ----------
CREATE TABLE IF NOT EXISTS public.rfq_response_items (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  response_id uuid NOT NULL REFERENCES public.rfq_responses(id) ON DELETE CASCADE,
  rfq_item_id uuid NOT NULL REFERENCES public.rfq_items(id) ON DELETE CASCADE,
  unit_price  numeric(12,2) NOT NULL DEFAULT 0,
  line_total  numeric(12,2) NOT NULL DEFAULT 0,
  notes       text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.rfq_response_items ENABLE ROW LEVEL SECURITY;

-- ---------- merchant_orders ----------
CREATE TABLE IF NOT EXISTS public.merchant_orders (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number     text NOT NULL,
  merchant_id      uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  factory_id       uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  status           text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','processing','shipped','delivered','cancelled')),
  subtotal         numeric(12,2) NOT NULL DEFAULT 0,
  tax_amount       numeric(12,2) NOT NULL DEFAULT 0,
  shipping_amount  numeric(12,2) NOT NULL DEFAULT 0,
  total            numeric(12,2) NOT NULL DEFAULT 0,
  currency_id      uuid REFERENCES public.currencies(id) ON DELETE SET NULL,
  shipping_address text,
  notes            text,
  rfq_id           uuid REFERENCES public.rfqs(id) ON DELETE SET NULL,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (merchant_id, order_number)
);
ALTER TABLE public.merchant_orders ENABLE ROW LEVEL SECURITY;

-- ---------- merchant_order_items ----------
CREATE TABLE IF NOT EXISTS public.merchant_order_items (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id     uuid NOT NULL REFERENCES public.merchant_orders(id) ON DELETE CASCADE,
  product_id   uuid REFERENCES public.products(id) ON DELETE SET NULL,
  product_name text NOT NULL,
  quantity     integer NOT NULL DEFAULT 1,
  unit_price   numeric(12,2) NOT NULL DEFAULT 0,
  line_total   numeric(12,2) NOT NULL DEFAULT 0,
  created_at   timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.merchant_order_items ENABLE ROW LEVEL SECURITY;

-- ---------- merchant_invoices ----------
CREATE TABLE IF NOT EXISTS public.merchant_invoices (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number text NOT NULL,
  merchant_id    uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  factory_id     uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  order_id       uuid REFERENCES public.merchant_orders(id) ON DELETE SET NULL,
  status         text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','sent','paid','overdue','cancelled')),
  subtotal       numeric(12,2) NOT NULL DEFAULT 0,
  tax_amount     numeric(12,2) NOT NULL DEFAULT 0,
  total          numeric(12,2) NOT NULL DEFAULT 0,
  currency_id    uuid REFERENCES public.currencies(id) ON DELETE SET NULL,
  issue_date     date,
  due_date       date,
  paid_date      date,
  notes          text,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  UNIQUE (merchant_id, invoice_number)
);
ALTER TABLE public.merchant_invoices ENABLE ROW LEVEL SECURITY;

-- ---------- merchant_messages ----------
CREATE TABLE IF NOT EXISTS public.merchant_messages (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  merchant_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  factory_id  uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  sender_type text NOT NULL CHECK (sender_type IN ('merchant','factory')),
  sender_id   uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject     text,
  body        text NOT NULL,
  read_at     timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.merchant_messages ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_merchant_messages_thread ON public.merchant_messages(merchant_id, factory_id, created_at DESC);

-- ---------- helper: get_merchant_id (after tables exist) ----------
CREATE OR REPLACE FUNCTION public.get_merchant_id()
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT COALESCE(
    (SELECT id FROM public.profiles WHERE id = auth.uid() AND account_type = 'merchant'),
    (SELECT me.merchant_id FROM public.merchant_employees me
     WHERE me.employee_id = auth.uid() AND me.is_active = true LIMIT 1)
  );
$$;

-- ---------- indexes ----------
CREATE INDEX IF NOT EXISTS idx_merchant_employees_merchant ON public.merchant_employees(merchant_id);
CREATE INDEX IF NOT EXISTS idx_merchant_employees_employee ON public.merchant_employees(employee_id);
CREATE INDEX IF NOT EXISTS idx_merchant_favorites_merchant ON public.merchant_favorites(merchant_id);
CREATE INDEX IF NOT EXISTS idx_rfqs_merchant ON public.rfqs(merchant_id);
CREATE INDEX IF NOT EXISTS idx_rfqs_factory ON public.rfqs(factory_id);
CREATE INDEX IF NOT EXISTS idx_rfqs_status ON public.rfqs(status);
CREATE INDEX IF NOT EXISTS idx_rfq_items_rfq ON public.rfq_items(rfq_id);
CREATE INDEX IF NOT EXISTS idx_merchant_orders_merchant ON public.merchant_orders(merchant_id);
CREATE INDEX IF NOT EXISTS idx_merchant_orders_factory ON public.merchant_orders(factory_id);
CREATE INDEX IF NOT EXISTS idx_merchant_orders_status ON public.merchant_orders(status);
CREATE INDEX IF NOT EXISTS idx_merchant_order_items_order ON public.merchant_order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_merchant_invoices_merchant ON public.merchant_invoices(merchant_id);
CREATE INDEX IF NOT EXISTS idx_merchant_invoices_status ON public.merchant_invoices(status);

-- ---------- RLS: merchant-only tables (merchant_id only, no factory_id) ----------
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['merchant_employees','merchant_settings','merchant_favorites'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I;', t || '_select', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR SELECT TO authenticated USING (merchant_id = public.get_merchant_id());', t || '_select', t);

    EXECUTE format('DROP POLICY IF EXISTS %I ON %I;', t || '_insert', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR INSERT TO authenticated WITH CHECK (merchant_id = public.get_merchant_id());', t || '_insert', t);

    EXECUTE format('DROP POLICY IF EXISTS %I ON %I;', t || '_update', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR UPDATE TO authenticated USING (merchant_id = public.get_merchant_id()) WITH CHECK (merchant_id = public.get_merchant_id());', t || '_update', t);

    EXECUTE format('DROP POLICY IF EXISTS %I ON %I;', t || '_delete', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR DELETE TO authenticated USING (merchant_id = public.get_merchant_id());', t || '_delete', t);
  END LOOP;
END $$;

-- ---------- RLS: merchant+factory tables (both can read, merchant can write) ----------
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['rfqs','merchant_orders','merchant_invoices','merchant_messages'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I;', t || '_select', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR SELECT TO authenticated USING (merchant_id = public.get_merchant_id() OR factory_id = public.get_factory_id());', t || '_select', t);

    EXECUTE format('DROP POLICY IF EXISTS %I ON %I;', t || '_insert', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR INSERT TO authenticated WITH CHECK (merchant_id = public.get_merchant_id());', t || '_insert', t);

    EXECUTE format('DROP POLICY IF EXISTS %I ON %I;', t || '_update', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR UPDATE TO authenticated USING (merchant_id = public.get_merchant_id()) WITH CHECK (merchant_id = public.get_merchant_id());', t || '_update', t);

    EXECUTE format('DROP POLICY IF EXISTS %I ON %I;', t || '_delete', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR DELETE TO authenticated USING (merchant_id = public.get_merchant_id());', t || '_delete', t);
  END LOOP;
END $$;

-- ---------- RLS: rfq_items ----------
DROP POLICY IF EXISTS "rfq_items_select" ON public.rfq_items;
CREATE POLICY "rfq_items_select"
  ON public.rfq_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.rfqs r WHERE r.id = rfq_id AND (r.merchant_id = public.get_merchant_id() OR r.factory_id = public.get_factory_id())));

DROP POLICY IF EXISTS "rfq_items_insert" ON public.rfq_items;
CREATE POLICY "rfq_items_insert"
  ON public.rfq_items FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.rfqs r WHERE r.id = rfq_id AND r.merchant_id = public.get_merchant_id()));

DROP POLICY IF EXISTS "rfq_items_delete" ON public.rfq_items;
CREATE POLICY "rfq_items_delete"
  ON public.rfq_items FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.rfqs r WHERE r.id = rfq_id AND r.merchant_id = public.get_merchant_id()));

-- ---------- RLS: rfq_responses ----------
DROP POLICY IF EXISTS "rfq_responses_select" ON public.rfq_responses;
CREATE POLICY "rfq_responses_select"
  ON public.rfq_responses FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.rfqs r WHERE r.id = rfq_id AND (r.merchant_id = public.get_merchant_id() OR r.factory_id = public.get_factory_id())));

DROP POLICY IF EXISTS "rfq_responses_insert" ON public.rfq_responses;
CREATE POLICY "rfq_responses_insert"
  ON public.rfq_responses FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.rfqs r WHERE r.id = rfq_id AND r.factory_id = public.get_factory_id()));

DROP POLICY IF EXISTS "rfq_responses_update" ON public.rfq_responses;
CREATE POLICY "rfq_responses_update"
  ON public.rfq_responses FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.rfqs r WHERE r.id = rfq_id AND (r.factory_id = public.get_factory_id() OR r.merchant_id = public.get_merchant_id())))
  WITH CHECK (EXISTS (SELECT 1 FROM public.rfqs r WHERE r.id = rfq_id AND (r.factory_id = public.get_factory_id() OR r.merchant_id = public.get_merchant_id())));

-- ---------- RLS: rfq_response_items ----------
DROP POLICY IF EXISTS "rfq_response_items_select" ON public.rfq_response_items;
CREATE POLICY "rfq_response_items_select"
  ON public.rfq_response_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.rfq_responses rr
    JOIN public.rfqs r ON r.id = rr.rfq_id
    WHERE rr.id = response_id AND (r.merchant_id = public.get_merchant_id() OR r.factory_id = public.get_factory_id())));

DROP POLICY IF EXISTS "rfq_response_items_insert" ON public.rfq_response_items;
CREATE POLICY "rfq_response_items_insert"
  ON public.rfq_response_items FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.rfq_responses rr
    JOIN public.rfqs r ON r.id = rr.rfq_id
    WHERE rr.id = response_id AND r.factory_id = public.get_factory_id()));

-- ---------- RLS: merchant_order_items ----------
DROP POLICY IF EXISTS "merchant_order_items_select" ON public.merchant_order_items;
CREATE POLICY "merchant_order_items_select"
  ON public.merchant_order_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.merchant_orders o WHERE o.id = order_id AND (o.merchant_id = public.get_merchant_id() OR o.factory_id = public.get_factory_id())));

DROP POLICY IF EXISTS "merchant_order_items_insert" ON public.merchant_order_items;
CREATE POLICY "merchant_order_items_insert"
  ON public.merchant_order_items FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.merchant_orders o WHERE o.id = order_id AND o.merchant_id = public.get_merchant_id()));

DROP POLICY IF EXISTS "merchant_order_items_delete" ON public.merchant_order_items;
CREATE POLICY "merchant_order_items_delete"
  ON public.merchant_order_items FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.merchant_orders o WHERE o.id = order_id AND o.merchant_id = public.get_merchant_id()));

-- ---------- RLS: browse policies ----------
DROP POLICY IF EXISTS "profiles_browse_approved_factories" ON public.profiles;
CREATE POLICY "profiles_browse_approved_factories"
  ON public.profiles FOR SELECT TO authenticated
  USING (account_type = 'factory' AND approval_status = 'approved');

DROP POLICY IF EXISTS "products_browse_active" ON public.products;
CREATE POLICY "products_browse_active"
  ON public.products FOR SELECT TO authenticated
  USING (
    is_active = true AND status = 'active' AND
    EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = products.factory_id
      AND p.account_type = 'factory'
      AND p.approval_status = 'approved'
    )
  );
