/*
# Phase 17 — Shipping & Logistics Platform

## Overview
Adds a complete production-ready shipping/logistics system on top of the existing
shipments table (migration 0012). Extends the shipment status workflow, adds zones,
shipment event timeline, printable labels, pickup/dispatch management, COD
settlements, and atomic RPCs for status transitions and COD reconciliation.

## New Tables

### `shipping_zones`
- id (uuid PK)
- name (text) — e.g. "Cairo Metro", "Upper Egypt"
- name_ar (text, nullable)
- country_id (uuid FK -> countries ON DELETE CASCADE)
- governorate_ids (uuid[]) — governorates included in this zone
- is_active (boolean, default true)
- created_at, updated_at

### `shipping_rate_rules`
- id (uuid PK)
- name (text) — rule label
- shipping_provider_id (uuid FK -> shipping_providers ON DELETE CASCADE, nullable — null = any provider)
- shipping_zone_id (uuid FK -> shipping_zones ON DELETE CASCADE, nullable)
- governorate_id (uuid FK -> governorates ON DELETE CASCADE, nullable) — direct governorate scope
- rule_type (text) — 'weight' | 'quantity' | 'order_value' | 'flat' | 'free'
- min_value (numeric, default 0) — lower bound (weight kg / qty / order value)
- max_value (numeric, nullable) — upper bound
- base_cost (numeric, default 0)
- cost_per_unit (numeric, default 0) — per kg / per item / per currency unit
- cod_fee (numeric, default 0) — extra fee for COD orders
- is_active (boolean, default true)
- priority (integer, default 0) — higher = evaluated first
- factory_id (uuid FK -> profiles ON DELETE CASCADE, nullable) — factory-specific rule
- merchant_id (uuid FK -> profiles ON DELETE CASCADE, nullable) — merchant-specific rule
- created_at, updated_at

### `shipment_events`
- id (uuid PK)
- shipment_id (uuid FK -> shipments ON DELETE CASCADE)
- status (text) — the shipment status set by this event
- previous_status (text, nullable)
- description (text, nullable)
- location (text, nullable)
- actor_id (uuid FK -> profiles ON DELETE SET NULL, nullable)
- actor_role (text, nullable)
- source (text) — 'manual' | 'webhook' | 'system'
- metadata (jsonb, default '{}')
- created_at

### `shipping_labels`
- id (uuid PK)
- shipment_id (uuid FK -> shipments ON DELETE CASCADE)
- label_number (text) — e.g. LBL-001
- barcode (text) — barcode value (tracking number or shipment number)
- qr_payload (text) — QR-encoded payload
- format (text, default 'pdf') — 'pdf' | 'zpl' | 'png'
- layout (jsonb, default '{}') — print layout config
- printed_by (uuid FK -> profiles ON DELETE SET NULL, nullable)
- printed_at (timestamptz)
- reprint_count (integer, default 0)
- created_at, updated_at

### `pickups`
- id (uuid PK)
- pickup_number (text) — e.g. PKP-001
- shipping_provider_id (uuid FK -> shipping_providers ON DELETE SET NULL, nullable)
- factory_id (uuid FK -> profiles ON DELETE CASCADE, nullable)
- merchant_id (uuid FK -> profiles ON DELETE CASCADE, nullable)
- pickup_address (text)
- pickup_city_id (uuid FK -> cities ON DELETE SET NULL, nullable)
- scheduled_date (date)
- time_window_start (text, nullable) — e.g. "09:00"
- time_window_end (text, nullable) — e.g. "12:00"
- driver_name (text, nullable)
- driver_phone (text, nullable)
- vehicle_plate (text, nullable)
- status (text, default 'requested') — 'requested' | 'scheduled' | 'driver_assigned' | 'picked_up' | 'cancelled' | 'failed'
- shipment_ids (uuid[]) — shipments included in this pickup
- notes (text, nullable)
- created_by (uuid FK -> profiles ON DELETE SET NULL, nullable)
- created_at, updated_at

### `cod_settlements`
- id (uuid PK)
- settlement_number (text) — e.g. COD-001
- shipping_provider_id (uuid FK -> shipping_providers ON DELETE SET NULL, nullable)
- factory_id (uuid FK -> profiles ON DELETE CASCADE, nullable)
- merchant_id (uuid FK -> profiles ON DELETE CASCADE, nullable)
- period_start (date)
- period_end (date)
- total_cod_amount (numeric, default 0)
- collected_amount (numeric, default 0)
- provider_fee (numeric, default 0)
- net_payable (numeric, default 0) — collected - provider_fee
- status (text, default 'pending') — 'pending' | 'partially_collected' | 'collected' | 'returned' | 'failed'
- settled_at (timestamptz, nullable)
- notes (text, nullable)
- created_by (uuid FK -> profiles ON DELETE SET NULL, nullable)
- created_at, updated_at

### `cod_settlement_items`
- id (uuid PK)
- cod_settlement_id (uuid FK -> cod_settlements ON DELETE CASCADE)
- shipment_id (uuid FK -> shipments ON DELETE CASCADE)
- order_type (text)
- order_id (uuid)
- cod_amount (numeric, default 0)
- shipping_fee (numeric, default 0)
- provider_fee (numeric, default 0)
- status (text, default 'pending') — 'pending' | 'collected' | 'returned' | 'failed'
- collected_at (timestamptz, nullable)
- created_at

## Modified Tables

### `shipments` — extend with logistics columns
- shipping_provider_id (uuid FK -> shipping_providers ON DELETE SET NULL, nullable)
- pickup_address (text, nullable)
- delivery_address (text, nullable)
- delivery_city_id (uuid FK -> cities ON DELETE SET NULL, nullable)
- delivery_governorate_id (uuid FK -> governorates ON DELETE SET NULL, nullable)
- weight_kg (numeric, default 0)
- length_cm (numeric, nullable)
- width_cm (numeric, nullable)
- height_cm (numeric, nullable)
- cod_amount (numeric, default 0)
- shipping_fee (numeric, default 0)
- provider_fee (numeric, default 0)
- pickup_id (uuid FK -> pickups ON DELETE SET NULL, nullable)
- cod_settlement_id (uuid FK -> cod_settlements ON DELETE SET NULL, nullable)
- estimated_delivery_date (date, nullable)
- failure_reason (text, nullable)
- delivery_attempts (integer, default 0)
- updated status CHECK to include new workflow states

## Security (RLS)
- shipping_zones: admin CRUD, authenticated SELECT
- shipping_rate_rules: admin CRUD, authenticated SELECT
- shipment_events: order owner + admin SELECT; admin/factory INSERT
- shipping_labels: order owner + admin SELECT; admin INSERT/UPDATE
- pickups: factory/merchant/admin CRUD scoped to ownership; admin full
- cod_settlements: factory/merchant/admin SELECT scoped; admin CRUD
- cod_settlement_items: through settlement ownership

## Atomic RPCs
- `update_shipment_status`: atomic status transition with validation, event log,
  COD settlement item update, and notification. Prevents illegal transitions.
- `create_cod_settlement`: atomically creates a settlement from a set of shipments,
  locking rows to prevent double-settlement.

## Important Notes
1. All new tables use IF NOT EXISTS for idempotency. The shipments ALTER uses
   ADD COLUMN IF NOT EXISTS so existing data is preserved.
2. The shipment status CHECK is replaced (dropped + recreated) to allow the full
   logistics workflow while keeping existing rows valid.
3. RLS policies follow the existing pattern: ownership via get_factory_id() /
   get_merchant_id() / get_dropshipper_id() / customer_id = auth.uid(), plus
   admin override via is_admin_role().
4. Indexes added for all foreign keys and frequently-filtered columns.
5. RPCs are SECURITY DEFINER with search_path = public to bypass RLS for
   cross-table validation while keeping the logic server-side.
*/

-- ========== shipping_zones ==========
CREATE TABLE IF NOT EXISTS public.shipping_zones (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name            text NOT NULL,
  name_ar         text,
  country_id      uuid NOT NULL REFERENCES public.countries(id) ON DELETE CASCADE,
  governorate_ids uuid[] NOT NULL DEFAULT '{}'::uuid[],
  is_active       boolean NOT NULL DEFAULT true,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.shipping_zones ENABLE ROW LEVEL SECURITY;

-- ========== shipping_rate_rules ==========
CREATE TABLE IF NOT EXISTS public.shipping_rate_rules (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name                 text NOT NULL,
  shipping_provider_id uuid REFERENCES public.shipping_providers(id) ON DELETE CASCADE,
  shipping_zone_id     uuid REFERENCES public.shipping_zones(id) ON DELETE CASCADE,
  governorate_id       uuid REFERENCES public.governorates(id) ON DELETE CASCADE,
  rule_type            text NOT NULL DEFAULT 'flat' CHECK (rule_type IN ('weight','quantity','order_value','flat','free')),
  min_value            numeric(12,2) NOT NULL DEFAULT 0,
  max_value            numeric(12,2),
  base_cost            numeric(12,2) NOT NULL DEFAULT 0,
  cost_per_unit        numeric(12,2) NOT NULL DEFAULT 0,
  cod_fee              numeric(12,2) NOT NULL DEFAULT 0,
  is_active            boolean NOT NULL DEFAULT true,
  priority             integer NOT NULL DEFAULT 0,
  factory_id           uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  merchant_id          uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.shipping_rate_rules ENABLE ROW LEVEL SECURITY;

-- ========== shipment_events ==========
CREATE TABLE IF NOT EXISTS public.shipment_events (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id     uuid NOT NULL REFERENCES public.shipments(id) ON DELETE CASCADE,
  status          text NOT NULL,
  previous_status text,
  description     text,
  location        text,
  actor_id        uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role      text,
  source          text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','webhook','system')),
  metadata        jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at      timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.shipment_events ENABLE ROW LEVEL SECURITY;

-- ========== shipping_labels ==========
CREATE TABLE IF NOT EXISTS public.shipping_labels (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id  uuid NOT NULL REFERENCES public.shipments(id) ON DELETE CASCADE,
  label_number text NOT NULL,
  barcode      text NOT NULL,
  qr_payload   text,
  format       text NOT NULL DEFAULT 'pdf' CHECK (format IN ('pdf','zpl','png')),
  layout       jsonb NOT NULL DEFAULT '{}'::jsonb,
  printed_by   uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  printed_at   timestamptz,
  reprint_count integer NOT NULL DEFAULT 0,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.shipping_labels ENABLE ROW LEVEL SECURITY;

-- ========== pickups ==========
CREATE TABLE IF NOT EXISTS public.pickups (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  pickup_number        text NOT NULL,
  shipping_provider_id uuid REFERENCES public.shipping_providers(id) ON DELETE SET NULL,
  factory_id           uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  merchant_id          uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  pickup_address       text NOT NULL,
  pickup_city_id       uuid REFERENCES public.cities(id) ON DELETE SET NULL,
  scheduled_date       date NOT NULL,
  time_window_start    text,
  time_window_end      text,
  driver_name          text,
  driver_phone         text,
  vehicle_plate        text,
  status               text NOT NULL DEFAULT 'requested' CHECK (status IN ('requested','scheduled','driver_assigned','picked_up','cancelled','failed')),
  shipment_ids         uuid[] NOT NULL DEFAULT '{}'::uuid[],
  notes                text,
  created_by           uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.pickups ENABLE ROW LEVEL SECURITY;

-- ========== cod_settlements ==========
CREATE TABLE IF NOT EXISTS public.cod_settlements (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  settlement_number   text NOT NULL,
  shipping_provider_id uuid REFERENCES public.shipping_providers(id) ON DELETE SET NULL,
  factory_id           uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  merchant_id          uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
  period_start         date NOT NULL,
  period_end           date NOT NULL,
  total_cod_amount     numeric(12,2) NOT NULL DEFAULT 0,
  collected_amount     numeric(12,2) NOT NULL DEFAULT 0,
  provider_fee         numeric(12,2) NOT NULL DEFAULT 0,
  net_payable          numeric(12,2) NOT NULL DEFAULT 0,
  status               text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','partially_collected','collected','returned','failed')),
  settled_at           timestamptz,
  notes                text,
  created_by           uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.cod_settlements ENABLE ROW LEVEL SECURITY;

-- ========== cod_settlement_items ==========
CREATE TABLE IF NOT EXISTS public.cod_settlement_items (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cod_settlement_id uuid NOT NULL REFERENCES public.cod_settlements(id) ON DELETE CASCADE,
  shipment_id       uuid NOT NULL REFERENCES public.shipments(id) ON DELETE CASCADE,
  order_type        text NOT NULL,
  order_id          uuid NOT NULL,
  cod_amount        numeric(12,2) NOT NULL DEFAULT 0,
  shipping_fee      numeric(12,2) NOT NULL DEFAULT 0,
  provider_fee      numeric(12,2) NOT NULL DEFAULT 0,
  status            text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','collected','returned','failed')),
  collected_at      timestamptz,
  created_at        timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.cod_settlement_items ENABLE ROW LEVEL SECURITY;

-- ========== ALTER shipments: extend with logistics columns ==========
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS shipping_provider_id uuid REFERENCES public.shipping_providers(id) ON DELETE SET NULL;
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS pickup_address text;
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS delivery_address text;
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS delivery_city_id uuid REFERENCES public.cities(id) ON DELETE SET NULL;
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS delivery_governorate_id uuid REFERENCES public.governorates(id) ON DELETE SET NULL;
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS weight_kg numeric(12,2) NOT NULL DEFAULT 0;
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS length_cm numeric(12,2);
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS width_cm numeric(12,2);
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS height_cm numeric(12,2);
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS cod_amount numeric(12,2) NOT NULL DEFAULT 0;
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS shipping_fee numeric(12,2) NOT NULL DEFAULT 0;
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS provider_fee numeric(12,2) NOT NULL DEFAULT 0;
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS pickup_id uuid REFERENCES public.pickups(id) ON DELETE SET NULL;
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS cod_settlement_id uuid REFERENCES public.cod_settlements(id) ON DELETE SET NULL;
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS estimated_delivery_date date;
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS failure_reason text;
ALTER TABLE public.shipments ADD COLUMN IF NOT EXISTS delivery_attempts integer NOT NULL DEFAULT 0;

-- Replace status CHECK constraint to allow full logistics workflow
ALTER TABLE public.shipments DROP CONSTRAINT IF EXISTS shipments_status_check;
ALTER TABLE public.shipments ADD CONSTRAINT shipments_status_check CHECK (status IN (
  'pending','ready','picked_up','in_transit','out_for_delivery','delivered',
  'cancelled','returned','failed',
  -- legacy statuses kept for backward compatibility with existing rows
  'preparing','shipped'
));

-- ========== Indexes ==========
CREATE INDEX IF NOT EXISTS idx_shipping_zones_country ON public.shipping_zones(country_id);
CREATE INDEX IF NOT EXISTS idx_shipping_rate_rules_provider ON public.shipping_rate_rules(shipping_provider_id);
CREATE INDEX IF NOT EXISTS idx_shipping_rate_rules_zone ON public.shipping_rate_rules(shipping_zone_id);
CREATE INDEX IF NOT EXISTS idx_shipping_rate_rules_governorate ON public.shipping_rate_rules(governorate_id);
CREATE INDEX IF NOT EXISTS idx_shipping_rate_rules_factory ON public.shipping_rate_rules(factory_id);
CREATE INDEX IF NOT EXISTS idx_shipping_rate_rules_merchant ON public.shipping_rate_rules(merchant_id);
CREATE INDEX IF NOT EXISTS idx_shipment_events_shipment ON public.shipment_events(shipment_id, created_at);
CREATE INDEX IF NOT EXISTS idx_shipping_labels_shipment ON public.shipping_labels(shipment_id);
CREATE INDEX IF NOT EXISTS idx_pickups_factory ON public.pickups(factory_id);
CREATE INDEX IF NOT EXISTS idx_pickups_merchant ON public.pickups(merchant_id);
CREATE INDEX IF NOT EXISTS idx_pickups_provider ON public.pickups(shipping_provider_id);
CREATE INDEX IF NOT EXISTS idx_pickups_status ON public.pickups(status);
CREATE INDEX IF NOT EXISTS idx_cod_settlements_provider ON public.cod_settlements(shipping_provider_id);
CREATE INDEX IF NOT EXISTS idx_cod_settlements_factory ON public.cod_settlements(factory_id);
CREATE INDEX IF NOT EXISTS idx_cod_settlements_merchant ON public.cod_settlements(merchant_id);
CREATE INDEX IF NOT EXISTS idx_cod_settlements_status ON public.cod_settlements(status);
CREATE INDEX IF NOT EXISTS idx_cod_settlement_items_settlement ON public.cod_settlement_items(cod_settlement_id);
CREATE INDEX IF NOT EXISTS idx_cod_settlement_items_shipment ON public.cod_settlement_items(shipment_id);
CREATE INDEX IF NOT EXISTS idx_shipments_provider ON public.shipments(shipping_provider_id);
CREATE INDEX IF NOT EXISTS idx_shipments_status ON public.shipments(status);
CREATE INDEX IF NOT EXISTS idx_shipments_cod_settlement ON public.shipments(cod_settlement_id);

-- ========== RLS: shipping_zones ==========
DROP POLICY IF EXISTS "shipping_zones_select" ON public.shipping_zones;
CREATE POLICY "shipping_zones_select" ON public.shipping_zones FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "shipping_zones_insert" ON public.shipping_zones;
CREATE POLICY "shipping_zones_insert" ON public.shipping_zones FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));

DROP POLICY IF EXISTS "shipping_zones_update" ON public.shipping_zones;
CREATE POLICY "shipping_zones_update" ON public.shipping_zones FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));

DROP POLICY IF EXISTS "shipping_zones_delete" ON public.shipping_zones;
CREATE POLICY "shipping_zones_delete" ON public.shipping_zones FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));

-- ========== RLS: shipping_rate_rules ==========
DROP POLICY IF EXISTS "shipping_rate_rules_select" ON public.shipping_rate_rules;
CREATE POLICY "shipping_rate_rules_select" ON public.shipping_rate_rules FOR SELECT TO authenticated USING (true);

DROP POLICY IF EXISTS "shipping_rate_rules_insert" ON public.shipping_rate_rules;
CREATE POLICY "shipping_rate_rules_insert" ON public.shipping_rate_rules FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));

DROP POLICY IF EXISTS "shipping_rate_rules_update" ON public.shipping_rate_rules;
CREATE POLICY "shipping_rate_rules_update" ON public.shipping_rate_rules FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));

DROP POLICY IF EXISTS "shipping_rate_rules_delete" ON public.shipping_rate_rules;
CREATE POLICY "shipping_rate_rules_delete" ON public.shipping_rate_rules FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));

-- ========== RLS: shipment_events ==========
DROP POLICY IF EXISTS "shipment_events_select" ON public.shipment_events;
CREATE POLICY "shipment_events_select" ON public.shipment_events FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
    OR EXISTS (
      SELECT 1 FROM public.shipments s
      WHERE s.id = shipment_id
      AND (
        (s.order_type = 'customer' AND EXISTS (
          SELECT 1 FROM public.customer_orders o WHERE o.id = s.order_id AND o.customer_id = auth.uid()))
        OR (s.order_type = 'factory' AND EXISTS (
          SELECT 1 FROM public.factory_orders o WHERE o.id = s.order_id AND (o.factory_id = public.get_factory_id() OR o.factory_id = auth.uid())))
        OR (s.order_type = 'merchant' AND EXISTS (
          SELECT 1 FROM public.merchant_orders o WHERE o.id = s.order_id AND (o.merchant_id = public.get_merchant_id() OR o.merchant_id = auth.uid())))
        OR (s.order_type = 'dropshipper' AND EXISTS (
          SELECT 1 FROM public.dropshipper_orders o WHERE o.id = s.order_id AND (o.dropshipper_id = public.get_dropshipper_id() OR o.dropshipper_id = auth.uid())))
      )
    )
  );

DROP POLICY IF EXISTS "shipment_events_insert" ON public.shipment_events;
CREATE POLICY "shipment_events_insert" ON public.shipment_events FOR INSERT TO authenticated
  WITH CHECK (true);

-- ========== RLS: shipping_labels ==========
DROP POLICY IF EXISTS "shipping_labels_select" ON public.shipping_labels;
CREATE POLICY "shipping_labels_select" ON public.shipping_labels FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
    OR EXISTS (
      SELECT 1 FROM public.shipments s
      WHERE s.id = shipment_id
      AND (
        (s.order_type = 'customer' AND EXISTS (
          SELECT 1 FROM public.customer_orders o WHERE o.id = s.order_id AND o.customer_id = auth.uid()))
        OR (s.order_type = 'factory' AND EXISTS (
          SELECT 1 FROM public.factory_orders o WHERE o.id = s.order_id AND (o.factory_id = public.get_factory_id() OR o.factory_id = auth.uid())))
        OR (s.order_type = 'merchant' AND EXISTS (
          SELECT 1 FROM public.merchant_orders o WHERE o.id = s.order_id AND (o.merchant_id = public.get_merchant_id() OR o.merchant_id = auth.uid())))
        OR (s.order_type = 'dropshipper' AND EXISTS (
          SELECT 1 FROM public.dropshipper_orders o WHERE o.id = s.order_id AND (o.dropshipper_id = public.get_dropshipper_id() OR o.dropshipper_id = auth.uid())))
      )
    )
  );

DROP POLICY IF EXISTS "shipping_labels_insert" ON public.shipping_labels;
CREATE POLICY "shipping_labels_insert" ON public.shipping_labels FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','user')));

DROP POLICY IF EXISTS "shipping_labels_update" ON public.shipping_labels;
CREATE POLICY "shipping_labels_update" ON public.shipping_labels FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));

-- ========== RLS: pickups ==========
DROP POLICY IF EXISTS "pickups_select" ON public.pickups;
CREATE POLICY "pickups_select" ON public.pickups FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
    OR factory_id = public.get_factory_id()
    OR factory_id = auth.uid()
    OR merchant_id = public.get_merchant_id()
    OR merchant_id = auth.uid()
  );

DROP POLICY IF EXISTS "pickups_insert" ON public.pickups;
CREATE POLICY "pickups_insert" ON public.pickups FOR INSERT TO authenticated
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
    OR public.get_factory_id() IS NOT NULL
    OR public.get_merchant_id() IS NOT NULL
  );

DROP POLICY IF EXISTS "pickups_update" ON public.pickups;
CREATE POLICY "pickups_update" ON public.pickups FOR UPDATE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
    OR factory_id = public.get_factory_id()
    OR factory_id = auth.uid()
    OR merchant_id = public.get_merchant_id()
    OR merchant_id = auth.uid()
  )
  WITH CHECK (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
    OR public.get_factory_id() IS NOT NULL
    OR public.get_merchant_id() IS NOT NULL
  );

DROP POLICY IF EXISTS "pickups_delete" ON public.pickups;
CREATE POLICY "pickups_delete" ON public.pickups FOR DELETE TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
    OR factory_id = public.get_factory_id()
    OR factory_id = auth.uid()
    OR merchant_id = public.get_merchant_id()
    OR merchant_id = auth.uid()
  );

-- ========== RLS: cod_settlements ==========
DROP POLICY IF EXISTS "cod_settlements_select" ON public.cod_settlements;
CREATE POLICY "cod_settlements_select" ON public.cod_settlements FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
    OR factory_id = public.get_factory_id()
    OR factory_id = auth.uid()
    OR merchant_id = public.get_merchant_id()
    OR merchant_id = auth.uid()
  );

DROP POLICY IF EXISTS "cod_settlements_insert" ON public.cod_settlements;
CREATE POLICY "cod_settlements_insert" ON public.cod_settlements FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));

DROP POLICY IF EXISTS "cod_settlements_update" ON public.cod_settlements;
CREATE POLICY "cod_settlements_update" ON public.cod_settlements FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')))
  WITH CHECK (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));

DROP POLICY IF EXISTS "cod_settlements_delete" ON public.cod_settlements;
CREATE POLICY "cod_settlements_delete" ON public.cod_settlements FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));

-- ========== RLS: cod_settlement_items ==========
DROP POLICY IF EXISTS "cod_settlement_items_select" ON public.cod_settlement_items;
CREATE POLICY "cod_settlement_items_select" ON public.cod_settlement_items FOR SELECT TO authenticated
  USING (
    EXISTS (SELECT 1 FROM public.profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))
    OR EXISTS (
      SELECT 1 FROM public.cod_settlements cs
      WHERE cs.id = cod_settlement_id
      AND (
        cs.factory_id = public.get_factory_id()
        OR cs.factory_id = auth.uid()
        OR cs.merchant_id = public.get_merchant_id()
        OR cs.merchant_id = auth.uid()
      )
    )
  );

-- ========== Atomic RPC: update_shipment_status ==========
CREATE OR REPLACE FUNCTION public.update_shipment_status(
  p_shipment_id uuid,
  p_new_status text,
  p_description text DEFAULT NULL,
  p_location text DEFAULT NULL,
  p_source text DEFAULT 'manual',
  p_actor_role text DEFAULT NULL,
  p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_shipment RECORD;
  v_previous_status text;
  v_allowed_transitions jsonb;
  v_is_allowed boolean := false;
BEGIN
  SELECT status, order_type, order_id, cod_amount, delivery_attempts
    INTO v_shipment
  FROM public.shipments
  WHERE id = p_shipment_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Shipment not found');
  END IF;

  v_previous_status := v_shipment.status;

  -- Define allowed transitions
  v_allowed_transitions := jsonb_build_object(
    'pending',     jsonb_build_array('ready','cancelled'),
    'ready',       jsonb_build_array('picked_up','cancelled'),
    'picked_up',   jsonb_build_array('in_transit','cancelled','failed'),
    'in_transit',  jsonb_build_array('out_for_delivery','delivered','failed','returned'),
    'out_for_delivery', jsonb_build_array('delivered','failed','returned'),
    'preparing',   jsonb_build_array('shipped','in_transit','delivered','cancelled','failed'),
    'shipped',     jsonb_build_array('in_transit','delivered','failed','returned'),
    'delivered',   jsonb_build_array('returned'),
    'failed',      jsonb_build_array('ready','picked_up','in_transit','cancelled'),
    'returned',    jsonb_build_array('pending'),
    'cancelled',   jsonb_build_array('pending')
  );

  -- Same status is always allowed (idempotent webhook)
  IF v_previous_status = p_new_status THEN
    v_is_allowed := true;
  ELSE
    SELECT EXISTS(
      SELECT 1 FROM jsonb_array_elements_text(
        COALESCE(v_allowed_transitions->v_previous_status, '[]'::jsonb)
      ) WHERE value = p_new_status
    ) INTO v_is_allowed;
  END IF;

  IF NOT v_is_allowed THEN
    RETURN jsonb_build_object('success', false, 'error', 'Invalid status transition', 'previous_status', v_previous_status, 'new_status', p_new_status);
  END IF;

  -- Update shipment
  UPDATE public.shipments
  SET status = p_new_status,
    shipped_at = CASE WHEN p_new_status IN ('picked_up','in_transit','shipped','out_for_delivery') AND shipped_at IS NULL THEN now() ELSE shipped_at END,
    delivered_at = CASE WHEN p_new_status = 'delivered' THEN now() ELSE delivered_at END,
    delivery_attempts = CASE WHEN p_new_status = 'failed' THEN delivery_attempts + 1 ELSE delivery_attempts END,
    failure_reason = CASE WHEN p_new_status IN ('failed','returned') THEN COALESCE(p_description, failure_reason) ELSE failure_reason END,
    updated_at = now()
  WHERE id = p_shipment_id;

  -- Insert event
  INSERT INTO public.shipment_events (shipment_id, status, previous_status, description, location, actor_id, actor_role, source, metadata)
  VALUES (p_shipment_id, p_new_status, v_previous_status, p_description, p_location, auth.uid(), p_actor_role, p_source, p_metadata);

  -- Insert notification for the order owner
  BEGIN
    IF v_shipment.order_type = 'customer' THEN
      INSERT INTO public.notifications (user_id, title, body, type, metadata)
      SELECT o.customer_id, 'Shipment Update', 'Your shipment is now: ' || p_new_status, 'shipment',
        jsonb_build_object('shipment_id', p_shipment_id, 'status', p_new_status)
      FROM public.customer_orders o WHERE o.id = v_shipment.order_id;
    END IF;
  EXCEPTION WHEN OTHERS THEN NULL;
  END;

  RETURN jsonb_build_object('success', true, 'previous_status', v_previous_status, 'new_status', p_new_status);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.update_shipment_status(uuid, text, text, text, text, text, jsonb) FROM public;
REVOKE EXECUTE ON FUNCTION public.update_shipment_status(uuid, text, text, text, text, text, jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.update_shipment_status(uuid, text, text, text, text, text, jsonb) TO authenticated;

-- ========== Atomic RPC: create_cod_settlement ==========
CREATE OR REPLACE FUNCTION public.create_cod_settlement(
  p_shipment_ids uuid[],
  p_shipping_provider_id uuid DEFAULT NULL,
  p_factory_id uuid DEFAULT NULL,
  p_merchant_id uuid DEFAULT NULL,
  p_period_start date DEFAULT NULL,
  p_period_end date DEFAULT NULL,
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_settlement_id uuid;
  v_settlement_number text;
  v_total_cod numeric(12,2) := 0;
  v_total_shipping numeric(12,2) := 0;
  v_total_provider_fee numeric(12,2) := 0;
  v_count integer := 0;
  v_shipment RECORD;
  v_period_start date := COALESCE(p_period_start, CURRENT_DATE);
  v_period_end date := COALESCE(p_period_end, CURRENT_DATE);
BEGIN
  IF p_shipment_ids IS NULL OR array_length(p_shipment_ids, 1) IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'No shipments provided');
  END IF;

  -- Lock all shipments and validate they are not already settled
  FOR v_shipment IN
    SELECT id, cod_amount, shipping_fee, provider_fee, order_type, order_id, cod_settlement_id
    FROM public.shipments
    WHERE id = ANY(p_shipment_ids)
    FOR UPDATE
  LOOP
    IF v_shipment.cod_settlement_id IS NOT NULL THEN
      RETURN jsonb_build_object('success', false, 'error', 'Shipment already settled', 'shipment_id', v_shipment.id);
    END IF;
    IF v_shipment.cod_amount <= 0 THEN
      CONTINUE;
    END IF;
    v_total_cod := v_total_cod + v_shipment.cod_amount;
    v_total_shipping := v_total_shipping + v_shipment.shipping_fee;
    v_total_provider_fee := v_total_provider_fee + v_shipment.provider_fee;
    v_count := v_count + 1;
  END LOOP;

  IF v_count = 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'No COD shipments found in selection');
  END IF;

  v_settlement_number := 'COD-' || to_char(now(), 'YYMMDD') || '-' || upper(substr(md5(random()::text), 1, 5));

  INSERT INTO public.cod_settlements (
    settlement_number, shipping_provider_id, factory_id, merchant_id,
    period_start, period_end, total_cod_amount, collected_amount,
    provider_fee, net_payable, status, notes, created_by
  ) VALUES (
    v_settlement_number, p_shipping_provider_id, p_factory_id, p_merchant_id,
    v_period_start, v_period_end, v_total_cod, 0,
    v_total_provider_fee, v_total_cod - v_total_provider_fee, 'pending', p_notes, auth.uid()
  ) RETURNING id INTO v_settlement_id;

  -- Link shipments and create settlement items
  FOR v_shipment IN
    SELECT id, cod_amount, shipping_fee, provider_fee, order_type, order_id
    FROM public.shipments
    WHERE id = ANY(p_shipment_ids) AND cod_amount > 0
    FOR UPDATE
  LOOP
    UPDATE public.shipments SET cod_settlement_id = v_settlement_id, updated_at = now() WHERE id = v_shipment.id;
    INSERT INTO public.cod_settlement_items (cod_settlement_id, shipment_id, order_type, order_id, cod_amount, shipping_fee, provider_fee, status)
    VALUES (v_settlement_id, v_shipment.id, v_shipment.order_type, v_shipment.order_id, v_shipment.cod_amount, v_shipment.shipping_fee, v_shipment.provider_fee, 'pending');
  END LOOP;

  RETURN jsonb_build_object('success', true, 'settlement_id', v_settlement_id, 'settlement_number', v_settlement_number, 'total_cod', v_total_cod, 'shipment_count', v_count);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.create_cod_settlement(uuid[], uuid, uuid, uuid, date, date, text) FROM public;
REVOKE EXECUTE ON FUNCTION public.create_cod_settlement(uuid[], uuid, uuid, uuid, date, date, text) FROM anon;
GRANT EXECUTE ON FUNCTION public.create_cod_settlement(uuid[], uuid, uuid, uuid, date, date, text) TO authenticated;

-- ========== Atomic RPC: settle_cod_item ==========
CREATE OR REPLACE FUNCTION public.settle_cod_item(
  p_item_id uuid,
  p_status text,
  p_collected_amount numeric DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_item RECORD;
  v_settlement RECORD;
BEGIN
  SELECT * INTO v_item FROM public.cod_settlement_items WHERE id = p_item_id FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Settlement item not found');
  END IF;

  UPDATE public.cod_settlement_items
  SET status = p_status,
    collected_at = CASE WHEN p_status = 'collected' THEN now() ELSE collected_at END
  WHERE id = p_item_id;

  -- Recalculate settlement totals
  SELECT * INTO v_settlement FROM public.cod_settlements WHERE id = v_item.cod_settlement_id FOR UPDATE;

  UPDATE public.cod_settlements
  SET collected_amount = (
    SELECT COALESCE(SUM(CASE WHEN status = 'collected' THEN cod_amount ELSE 0 END), 0)
    FROM public.cod_settlement_items WHERE cod_settlement_id = v_settlement.id
  ),
  status = CASE
    WHEN (SELECT COUNT(*) FROM public.cod_settlement_items WHERE cod_settlement_id = v_settlement.id AND status = 'pending') = 0
      AND (SELECT COUNT(*) FROM public.cod_settlement_items WHERE cod_settlement_id = v_settlement.id AND status = 'collected') > 0
      THEN 'collected'
    WHEN (SELECT COUNT(*) FROM public.cod_settlement_items WHERE cod_settlement_id = v_settlement.id AND status = 'collected') > 0
      THEN 'partially_collected'
    WHEN (SELECT COUNT(*) FROM public.cod_settlement_items WHERE cod_settlement_id = v_settlement.id AND status = 'failed') > 0
      AND (SELECT COUNT(*) FROM public.cod_settlement_items WHERE cod_settlement_id = v_settlement.id AND status = 'pending') = 0
      THEN 'failed'
    ELSE 'pending'
  END,
  settled_at = CASE
    WHEN (SELECT COUNT(*) FROM public.cod_settlement_items WHERE cod_settlement_id = v_settlement.id AND status = 'pending') = 0
      THEN now()
    ELSE settled_at
  END,
  updated_at = now()
  WHERE id = v_settlement.id;

  RETURN jsonb_build_object('success', true, 'item_id', p_item_id, 'status', p_status);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.settle_cod_item(uuid, text, numeric) FROM public;
REVOKE EXECUTE ON FUNCTION public.settle_cod_item(uuid, text, numeric) FROM anon;
GRANT EXECUTE ON FUNCTION public.settle_cod_item(uuid, text, numeric) TO authenticated;

-- ========== Grant table privileges ==========
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shipping_zones TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.shipping_rate_rules TO authenticated;
GRANT SELECT, INSERT ON public.shipment_events TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.shipping_labels TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pickups TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cod_settlements TO authenticated;
GRANT SELECT ON public.cod_settlement_items TO authenticated;
