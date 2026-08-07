/*
# ERP Schema Part 1 — Warehouses, Stock Transfers, Stock Adjustments, Stock Movements, Suppliers, Purchase Requests, Purchase Orders
*/

-- ===== erp_warehouses =====
CREATE TABLE IF NOT EXISTS erp_warehouses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  factory_id uuid,
  code text NOT NULL,
  name text NOT NULL,
  name_ar text,
  address text,
  city text,
  country text NOT NULL DEFAULT 'Egypt',
  phone text,
  is_active boolean NOT NULL DEFAULT true,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE erp_warehouses ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_erp_warehouses" ON erp_warehouses;
CREATE POLICY "select_erp_warehouses" ON erp_warehouses FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_erp_warehouses" ON erp_warehouses;
CREATE POLICY "insert_erp_warehouses" ON erp_warehouses FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory')));
DROP POLICY IF EXISTS "update_erp_warehouses" ON erp_warehouses;
CREATE POLICY "update_erp_warehouses" ON erp_warehouses FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_erp_warehouses" ON erp_warehouses;
CREATE POLICY "delete_erp_warehouses" ON erp_warehouses FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_erp_warehouses_factory ON erp_warehouses (factory_id);
CREATE INDEX IF NOT EXISTS idx_erp_warehouses_active ON erp_warehouses (is_active);

-- ===== erp_warehouse_locations =====
CREATE TABLE IF NOT EXISTS erp_warehouse_locations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  warehouse_id uuid NOT NULL REFERENCES erp_warehouses(id) ON DELETE CASCADE,
  code text NOT NULL,
  zone text,
  aisle text,
  rack text,
  bin text,
  capacity numeric(14,2) NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE erp_warehouse_locations ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_erp_warehouse_locations" ON erp_warehouse_locations;
CREATE POLICY "select_erp_warehouse_locations" ON erp_warehouse_locations FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_erp_warehouse_locations" ON erp_warehouse_locations;
CREATE POLICY "insert_erp_warehouse_locations" ON erp_warehouse_locations FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory')));
DROP POLICY IF EXISTS "update_erp_warehouse_locations" ON erp_warehouse_locations;
CREATE POLICY "update_erp_warehouse_locations" ON erp_warehouse_locations FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_erp_warehouse_locations" ON erp_warehouse_locations;
CREATE POLICY "delete_erp_warehouse_locations" ON erp_warehouse_locations FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory')));
CREATE INDEX IF NOT EXISTS idx_erp_warehouse_locations_wh ON erp_warehouse_locations (warehouse_id);

-- ===== erp_stock_levels =====
CREATE TABLE IF NOT EXISTS erp_stock_levels (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL,
  variant_id uuid,
  warehouse_id uuid NOT NULL REFERENCES erp_warehouses(id) ON DELETE CASCADE,
  location_id uuid REFERENCES erp_warehouse_locations(id) ON DELETE SET NULL,
  quantity numeric(14,2) NOT NULL DEFAULT 0,
  reserved_quantity numeric(14,2) NOT NULL DEFAULT 0,
  batch_number text,
  serial_numbers text[] NOT NULL DEFAULT '{}',
  expiration_date date,
  low_stock_threshold numeric(14,2) NOT NULL DEFAULT 0,
  unit_cost numeric(14,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE erp_stock_levels ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_erp_stock_levels" ON erp_stock_levels;
CREATE POLICY "select_erp_stock_levels" ON erp_stock_levels FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_erp_stock_levels" ON erp_stock_levels;
CREATE POLICY "insert_erp_stock_levels" ON erp_stock_levels FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory','merchant')));
DROP POLICY IF EXISTS "update_erp_stock_levels" ON erp_stock_levels;
CREATE POLICY "update_erp_stock_levels" ON erp_stock_levels FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory','merchant'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_erp_stock_levels" ON erp_stock_levels;
CREATE POLICY "delete_erp_stock_levels" ON erp_stock_levels FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_erp_stock_levels_product ON erp_stock_levels (product_id);
CREATE INDEX IF NOT EXISTS idx_erp_stock_levels_warehouse ON erp_stock_levels (warehouse_id);
CREATE INDEX IF NOT EXISTS idx_erp_stock_levels_batch ON erp_stock_levels (batch_number);
CREATE INDEX IF NOT EXISTS idx_erp_stock_levels_expiration ON erp_stock_levels (expiration_date);

-- ===== erp_stock_transfers =====
CREATE TABLE IF NOT EXISTS erp_stock_transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  transfer_number text NOT NULL UNIQUE,
  from_warehouse_id uuid NOT NULL REFERENCES erp_warehouses(id) ON DELETE RESTRICT,
  to_warehouse_id uuid NOT NULL REFERENCES erp_warehouses(id) ON DELETE RESTRICT,
  product_id uuid NOT NULL,
  variant_id uuid,
  quantity numeric(14,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','in_transit','received','cancelled')),
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE erp_stock_transfers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_erp_stock_transfers" ON erp_stock_transfers;
CREATE POLICY "select_erp_stock_transfers" ON erp_stock_transfers FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_erp_stock_transfers" ON erp_stock_transfers;
CREATE POLICY "insert_erp_stock_transfers" ON erp_stock_transfers FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory')));
DROP POLICY IF EXISTS "update_erp_stock_transfers" ON erp_stock_transfers;
CREATE POLICY "update_erp_stock_transfers" ON erp_stock_transfers FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_erp_stock_transfers" ON erp_stock_transfers;
CREATE POLICY "delete_erp_stock_transfers" ON erp_stock_transfers FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_erp_stock_transfers_status ON erp_stock_transfers (status);
CREATE INDEX IF NOT EXISTS idx_erp_stock_transfers_from ON erp_stock_transfers (from_warehouse_id);
CREATE INDEX IF NOT EXISTS idx_erp_stock_transfers_to ON erp_stock_transfers (to_warehouse_id);

-- ===== erp_stock_adjustments =====
CREATE TABLE IF NOT EXISTS erp_stock_adjustments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  adjustment_number text NOT NULL UNIQUE,
  product_id uuid NOT NULL,
  variant_id uuid,
  warehouse_id uuid NOT NULL REFERENCES erp_warehouses(id) ON DELETE RESTRICT,
  adjustment_type text NOT NULL CHECK (adjustment_type IN ('set','add','remove','damage','loss','correction')),
  quantity_before numeric(14,2) NOT NULL DEFAULT 0,
  quantity_after numeric(14,2) NOT NULL DEFAULT 0,
  reason text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE erp_stock_adjustments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_erp_stock_adjustments" ON erp_stock_adjustments;
CREATE POLICY "select_erp_stock_adjustments" ON erp_stock_adjustments FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_erp_stock_adjustments" ON erp_stock_adjustments;
CREATE POLICY "insert_erp_stock_adjustments" ON erp_stock_adjustments FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory','merchant')));
DROP POLICY IF EXISTS "delete_erp_stock_adjustments" ON erp_stock_adjustments;
CREATE POLICY "delete_erp_stock_adjustments" ON erp_stock_adjustments FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_erp_stock_adjustments_product ON erp_stock_adjustments (product_id);
CREATE INDEX IF NOT EXISTS idx_erp_stock_adjustments_warehouse ON erp_stock_adjustments (warehouse_id);

-- ===== erp_stock_movements =====
CREATE TABLE IF NOT EXISTS erp_stock_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL,
  variant_id uuid,
  warehouse_id uuid NOT NULL REFERENCES erp_warehouses(id) ON DELETE RESTRICT,
  movement_type text NOT NULL CHECK (movement_type IN ('in','out','transfer_in','transfer_out','adjustment','reservation','release')),
  quantity numeric(14,2) NOT NULL DEFAULT 0,
  reference_type text,
  reference_id uuid,
  batch_number text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE erp_stock_movements ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_erp_stock_movements" ON erp_stock_movements;
CREATE POLICY "select_erp_movements_sel" ON erp_stock_movements FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "select_erp_movements_sel" ON erp_stock_movements;
CREATE POLICY "select_erp_stock_movements" ON erp_stock_movements FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_erp_stock_movements" ON erp_stock_movements;
CREATE POLICY "insert_erp_stock_movements" ON erp_stock_movements FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory','merchant')));
DROP POLICY IF EXISTS "delete_erp_stock_movements" ON erp_stock_movements;
CREATE POLICY "delete_erp_stock_movements" ON erp_stock_movements FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_erp_stock_movements_product ON erp_stock_movements (product_id);
CREATE INDEX IF NOT EXISTS idx_erp_stock_movements_warehouse ON erp_stock_movements (warehouse_id);
CREATE INDEX IF NOT EXISTS idx_erp_stock_movements_created ON erp_stock_movements (created_at DESC);

-- ===== erp_suppliers =====
CREATE TABLE IF NOT EXISTS erp_suppliers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL,
  name text NOT NULL,
  name_ar text,
  contact_person text,
  email text,
  phone text,
  address text,
  city text,
  country text NOT NULL DEFAULT 'Egypt',
  payment_terms text NOT NULL DEFAULT 'net30',
  tax_id text,
  rating int NOT NULL DEFAULT 3 CHECK (rating >= 1 AND rating <= 5),
  is_active boolean NOT NULL DEFAULT true,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE erp_suppliers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_erp_suppliers" ON erp_suppliers;
CREATE POLICY "select_erp_suppliers" ON erp_suppliers FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_erp_suppliers" ON erp_suppliers;
CREATE POLICY "insert_erp_suppliers" ON erp_suppliers FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory')));
DROP POLICY IF EXISTS "update_erp_suppliers" ON erp_suppliers;
CREATE POLICY "update_erp_suppliers" ON erp_suppliers FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_erp_suppliers" ON erp_suppliers;
CREATE POLICY "delete_erp_suppliers" ON erp_suppliers FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_erp_suppliers_active ON erp_suppliers (is_active);

-- ===== erp_purchase_requests =====
CREATE TABLE IF NOT EXISTS erp_purchase_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  request_number text NOT NULL UNIQUE,
  supplier_id uuid REFERENCES erp_suppliers(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','submitted','approved','rejected','converted')),
  notes text,
  requested_by uuid,
  approved_by uuid,
  total_value numeric(14,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE erp_purchase_requests ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_erp_purchase_requests" ON erp_purchase_requests;
CREATE POLICY "select_erp_purchase_requests" ON erp_purchase_requests FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_erp_purchase_requests" ON erp_purchase_requests;
CREATE POLICY "insert_erp_purchase_requests" ON erp_purchase_requests FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory')));
DROP POLICY IF EXISTS "update_erp_purchase_requests" ON erp_purchase_requests;
CREATE POLICY "update_erp_purchase_requests" ON erp_purchase_requests FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_erp_purchase_requests" ON erp_purchase_requests;
CREATE POLICY "delete_erp_purchase_requests" ON erp_purchase_requests FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_erp_purchase_requests_status ON erp_purchase_requests (status);
CREATE INDEX IF NOT EXISTS idx_erp_purchase_requests_supplier ON erp_purchase_requests (supplier_id);

-- ===== erp_purchase_orders =====
CREATE TABLE IF NOT EXISTS erp_purchase_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  po_number text NOT NULL UNIQUE,
  supplier_id uuid NOT NULL REFERENCES erp_suppliers(id) ON DELETE RESTRICT,
  request_id uuid REFERENCES erp_purchase_requests(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','sent','partially_received','received','cancelled','closed')),
  order_date date NOT NULL DEFAULT CURRENT_DATE,
  expected_date date,
  received_date date,
  subtotal numeric(14,2) NOT NULL DEFAULT 0,
  tax_amount numeric(14,2) NOT NULL DEFAULT 0,
  total numeric(14,2) NOT NULL DEFAULT 0,
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE erp_purchase_orders ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_erp_purchase_orders" ON erp_purchase_orders;
CREATE POLICY "select_erp_purchase_orders" ON erp_purchase_orders FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_erp_purchase_orders" ON erp_purchase_orders;
CREATE POLICY "insert_erp_purchase_orders" ON erp_purchase_orders FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory')));
DROP POLICY IF EXISTS "update_erp_purchase_orders" ON erp_purchase_orders;
CREATE POLICY "update_erp_purchase_orders" ON erp_purchase_orders FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_erp_purchase_orders" ON erp_purchase_orders;
CREATE POLICY "delete_erp_purchase_orders" ON erp_purchase_orders FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_erp_purchase_orders_status ON erp_purchase_orders (status);
CREATE INDEX IF NOT EXISTS idx_erp_purchase_orders_supplier ON erp_purchase_orders (supplier_id);

-- ===== erp_purchase_order_items =====
CREATE TABLE IF NOT EXISTS erp_purchase_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  po_id uuid NOT NULL REFERENCES erp_purchase_orders(id) ON DELETE CASCADE,
  product_id uuid NOT NULL,
  variant_id uuid,
  quantity numeric(14,2) NOT NULL DEFAULT 0,
  received_quantity numeric(14,2) NOT NULL DEFAULT 0,
  unit_cost numeric(14,2) NOT NULL DEFAULT 0,
  line_total numeric(14,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE erp_purchase_order_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_erp_purchase_order_items" ON erp_purchase_order_items;
CREATE POLICY "select_erp_purchase_order_items" ON erp_purchase_order_items FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_erp_purchase_order_items" ON erp_purchase_order_items;
CREATE POLICY "insert_erp_purchase_order_items" ON erp_purchase_order_items FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory')));
DROP POLICY IF EXISTS "update_erp_purchase_order_items" ON erp_purchase_order_items;
CREATE POLICY "update_erp_purchase_order_items" ON erp_purchase_order_items FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_erp_purchase_order_items" ON erp_purchase_order_items;
CREATE POLICY "delete_erp_purchase_order_items" ON erp_purchase_order_items FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_erp_po_items_po ON erp_purchase_order_items (po_id);
CREATE INDEX IF NOT EXISTS idx_erp_po_items_product ON erp_purchase_order_items (product_id);
