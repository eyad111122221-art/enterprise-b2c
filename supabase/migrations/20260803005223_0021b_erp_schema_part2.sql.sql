/*
# ERP Schema Part 2 — Goods Receipts, Supplier Invoices, Supplier Payments, BOMs, Work Centers, Routing, Production Orders, Work Orders
*/
CREATE TABLE IF NOT EXISTS erp_goods_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_number text NOT NULL UNIQUE,
  po_id uuid NOT NULL REFERENCES erp_purchase_orders(id) ON DELETE CASCADE,
  warehouse_id uuid NOT NULL REFERENCES erp_warehouses(id) ON DELETE RESTRICT,
  receipt_date date NOT NULL DEFAULT CURRENT_DATE,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','partial','completed','cancelled')),
  notes text,
  received_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE erp_goods_receipts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_erp_goods_receipts" ON erp_goods_receipts;
CREATE POLICY "select_erp_goods_receipts" ON erp_goods_receipts FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_erp_goods_receipts" ON erp_goods_receipts;
CREATE POLICY "insert_erp_goods_receipts" ON erp_goods_receipts FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory')));
DROP POLICY IF EXISTS "update_erp_goods_receipts" ON erp_goods_receipts;
CREATE POLICY "update_erp_goods_receipts" ON erp_goods_receipts FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_erp_goods_receipts" ON erp_goods_receipts;
CREATE POLICY "delete_erp_goods_receipts" ON erp_goods_receipts FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_erp_goods_receipts_po ON erp_goods_receipts (po_id);
CREATE INDEX IF NOT EXISTS idx_erp_goods_receipts_wh ON erp_goods_receipts (warehouse_id);

CREATE TABLE IF NOT EXISTS erp_goods_receipt_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  receipt_id uuid NOT NULL REFERENCES erp_goods_receipts(id) ON DELETE CASCADE,
  po_item_id uuid REFERENCES erp_purchase_order_items(id) ON DELETE SET NULL,
  product_id uuid NOT NULL,
  variant_id uuid,
  quantity_ordered numeric(14,2) NOT NULL DEFAULT 0,
  quantity_received numeric(14,2) NOT NULL DEFAULT 0,
  batch_number text,
  expiration_date date,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE erp_goods_receipt_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_erp_goods_receipt_items" ON erp_goods_receipt_items;
CREATE POLICY "select_erp_goods_receipt_items" ON erp_goods_receipt_items FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_erp_goods_receipt_items" ON erp_goods_receipt_items;
CREATE POLICY "insert_erp_goods_receipt_items" ON erp_goods_receipt_items FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory')));
DROP POLICY IF EXISTS "update_erp_goods_receipt_items" ON erp_goods_receipt_items;
CREATE POLICY "update_erp_goods_receipt_items" ON erp_goods_receipt_items FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_erp_goods_receipt_items" ON erp_goods_receipt_items;
CREATE POLICY "delete_erp_goods_receipt_items" ON erp_goods_receipt_items FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_erp_gr_items_receipt ON erp_goods_receipt_items (receipt_id);

CREATE TABLE IF NOT EXISTS erp_supplier_invoices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_number text NOT NULL UNIQUE,
  supplier_id uuid NOT NULL REFERENCES erp_suppliers(id) ON DELETE RESTRICT,
  po_id uuid REFERENCES erp_purchase_orders(id) ON DELETE SET NULL,
  invoice_date date NOT NULL DEFAULT CURRENT_DATE,
  due_date date,
  subtotal numeric(14,2) NOT NULL DEFAULT 0,
  tax_amount numeric(14,2) NOT NULL DEFAULT 0,
  total numeric(14,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'unpaid' CHECK (status IN ('unpaid','partial','paid','overdue','disputed')),
  amount_paid numeric(14,2) NOT NULL DEFAULT 0,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE erp_supplier_invoices ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_erp_supplier_invoices" ON erp_supplier_invoices;
CREATE POLICY "select_erp_supplier_invoices" ON erp_supplier_invoices FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_erp_supplier_invoices" ON erp_supplier_invoices;
CREATE POLICY "insert_erp_supplier_invoices" ON erp_supplier_invoices FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory')));
DROP POLICY IF EXISTS "update_erp_supplier_invoices" ON erp_supplier_invoices;
CREATE POLICY "update_erp_supplier_invoices" ON erp_supplier_invoices FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_erp_supplier_invoices" ON erp_supplier_invoices;
CREATE POLICY "delete_erp_supplier_invoices" ON erp_supplier_invoices FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_erp_supplier_invoices_status ON erp_supplier_invoices (status);
CREATE INDEX IF NOT EXISTS idx_erp_supplier_invoices_supplier ON erp_supplier_invoices (supplier_id);

CREATE TABLE IF NOT EXISTS erp_supplier_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_number text NOT NULL UNIQUE,
  supplier_id uuid NOT NULL REFERENCES erp_suppliers(id) ON DELETE RESTRICT,
  invoice_id uuid REFERENCES erp_supplier_invoices(id) ON DELETE SET NULL,
  amount numeric(14,2) NOT NULL DEFAULT 0,
  payment_method text NOT NULL DEFAULT 'bank_transfer' CHECK (payment_method IN ('bank_transfer','cash','cheque','wallet','card')),
  payment_date date NOT NULL DEFAULT CURRENT_DATE,
  reference text,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE erp_supplier_payments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_erp_supplier_payments" ON erp_supplier_payments;
CREATE POLICY "select_erp_supplier_payments" ON erp_supplier_payments FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_erp_supplier_payments" ON erp_supplier_payments;
CREATE POLICY "insert_erp_supplier_payments" ON erp_supplier_payments FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory')));
DROP POLICY IF EXISTS "delete_erp_supplier_payments" ON erp_supplier_payments;
CREATE POLICY "delete_erp_supplier_payments" ON erp_supplier_payments FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_erp_supplier_payments_supplier ON erp_supplier_payments (supplier_id);
CREATE INDEX IF NOT EXISTS idx_erp_supplier_payments_invoice ON erp_supplier_payments (invoice_id);

CREATE TABLE IF NOT EXISTS erp_boms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL,
  name text NOT NULL,
  description text,
  is_active boolean NOT NULL DEFAULT true,
  total_cost numeric(14,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE erp_boms ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_erp_boms" ON erp_boms;
CREATE POLICY "select_erp_boms" ON erp_boms FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_erp_boms" ON erp_boms;
CREATE POLICY "insert_erp_boms" ON erp_boms FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory')));
DROP POLICY IF EXISTS "update_erp_boms" ON erp_boms;
CREATE POLICY "update_erp_boms" ON erp_boms FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_erp_boms" ON erp_boms;
CREATE POLICY "delete_erp_boms" ON erp_boms FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_erp_boms_product ON erp_boms (product_id);

CREATE TABLE IF NOT EXISTS erp_bom_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bom_id uuid NOT NULL REFERENCES erp_boms(id) ON DELETE CASCADE,
  component_product_id uuid NOT NULL,
  quantity numeric(14,2) NOT NULL DEFAULT 1,
  unit_cost numeric(14,2) NOT NULL DEFAULT 0,
  line_cost numeric(14,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE erp_bom_items ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_erp_bom_items" ON erp_bom_items;
CREATE POLICY "select_erp_bom_items" ON erp_bom_items FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_erp_bom_items" ON erp_bom_items;
CREATE POLICY "insert_erp_bom_items" ON erp_bom_items FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory')));
DROP POLICY IF EXISTS "update_erp_bom_items" ON erp_bom_items;
CREATE POLICY "update_erp_bom_items" ON erp_bom_items FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_erp_bom_items" ON erp_bom_items;
CREATE POLICY "delete_erp_bom_items" ON erp_bom_items FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_erp_bom_items_bom ON erp_bom_items (bom_id);

CREATE TABLE IF NOT EXISTS erp_work_centers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL,
  name text NOT NULL,
  name_ar text,
  machine_type text,
  capacity_per_hour numeric(14,2) NOT NULL DEFAULT 0,
  hourly_rate numeric(14,2) NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  last_maintenance_at timestamptz,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE erp_work_centers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_erp_work_centers" ON erp_work_centers;
CREATE POLICY "select_erp_work_centers" ON erp_work_centers FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_erp_work_centers" ON erp_work_centers;
CREATE POLICY "insert_erp_work_centers" ON erp_work_centers FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory')));
DROP POLICY IF EXISTS "update_erp_work_centers" ON erp_work_centers;
CREATE POLICY "update_erp_work_centers" ON erp_work_centers FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_erp_work_centers" ON erp_work_centers;
CREATE POLICY "delete_erp_work_centers" ON erp_work_centers FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_erp_work_centers_active ON erp_work_centers (is_active);

CREATE TABLE IF NOT EXISTS erp_routings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL,
  name text NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  total_time numeric(14,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE erp_routings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_erp_routings" ON erp_routings;
CREATE POLICY "select_erp_routings" ON erp_routings FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_erp_routings" ON erp_routings;
CREATE POLICY "insert_erp_routings" ON erp_routings FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory')));
DROP POLICY IF EXISTS "update_erp_routings" ON erp_routings;
CREATE POLICY "update_erp_routings" ON erp_routings FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_erp_routings" ON erp_routings;
CREATE POLICY "delete_erp_routings" ON erp_routings FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_erp_routings_product ON erp_routings (product_id);

CREATE TABLE IF NOT EXISTS erp_routing_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  routing_id uuid NOT NULL REFERENCES erp_routings(id) ON DELETE CASCADE,
  work_center_id uuid REFERENCES erp_work_centers(id) ON DELETE SET NULL,
  step_number int NOT NULL DEFAULT 1,
  name text NOT NULL,
  setup_time numeric(14,2) NOT NULL DEFAULT 0,
  run_time numeric(14,2) NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE erp_routing_steps ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_erp_routing_steps" ON erp_routing_steps;
CREATE POLICY "select_erp_routing_steps" ON erp_routing_steps FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_erp_routing_steps" ON erp_routing_steps;
CREATE POLICY "insert_erp_routing_steps" ON erp_routing_steps FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory')));
DROP POLICY IF EXISTS "update_erp_routing_steps" ON erp_routing_steps;
CREATE POLICY "update_erp_routing_steps" ON erp_routing_steps FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_erp_routing_steps" ON erp_routing_steps;
CREATE POLICY "delete_erp_routing_steps" ON erp_routing_steps FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_erp_routing_steps_routing ON erp_routing_steps (routing_id);

CREATE TABLE IF NOT EXISTS erp_production_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  production_number text NOT NULL UNIQUE,
  product_id uuid NOT NULL,
  bom_id uuid REFERENCES erp_boms(id) ON DELETE SET NULL,
  routing_id uuid REFERENCES erp_routings(id) ON DELETE SET NULL,
  quantity numeric(14,2) NOT NULL DEFAULT 0,
  completed_quantity numeric(14,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'planned' CHECK (status IN ('planned','released','in_progress','completed','cancelled')),
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('low','medium','high','urgent')),
  planned_start date,
  planned_end date,
  actual_start timestamptz,
  actual_end timestamptz,
  material_cost numeric(14,2) NOT NULL DEFAULT 0,
  labor_cost numeric(14,2) NOT NULL DEFAULT 0,
  overhead_cost numeric(14,2) NOT NULL DEFAULT 0,
  total_cost numeric(14,2) NOT NULL DEFAULT 0,
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE erp_production_orders ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_erp_production_orders" ON erp_production_orders;
CREATE POLICY "select_erp_production_orders" ON erp_production_orders FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_erp_production_orders" ON erp_production_orders;
CREATE POLICY "insert_erp_production_orders" ON erp_production_orders FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory')));
DROP POLICY IF EXISTS "update_erp_production_orders" ON erp_production_orders;
CREATE POLICY "update_erp_production_orders" ON erp_production_orders FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_erp_production_orders" ON erp_production_orders;
CREATE POLICY "delete_erp_production_orders" ON erp_production_orders FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_erp_production_orders_status ON erp_production_orders (status);
CREATE INDEX IF NOT EXISTS idx_erp_production_orders_product ON erp_production_orders (product_id);

CREATE TABLE IF NOT EXISTS erp_work_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  production_order_id uuid NOT NULL REFERENCES erp_production_orders(id) ON DELETE CASCADE,
  work_center_id uuid REFERENCES erp_work_centers(id) ON DELETE SET NULL,
  routing_step_id uuid REFERENCES erp_routing_steps(id) ON DELETE SET NULL,
  step_number int NOT NULL DEFAULT 1,
  name text NOT NULL,
  quantity numeric(14,2) NOT NULL DEFAULT 0,
  completed_quantity numeric(14,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','in_progress','completed','skipped')),
  start_time timestamptz,
  end_time timestamptz,
  operator_id uuid,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE erp_work_orders ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_erp_work_orders" ON erp_work_orders;
CREATE POLICY "select_erp_work_orders" ON erp_work_orders FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_erp_work_orders" ON erp_work_orders;
CREATE POLICY "insert_erp_work_orders" ON erp_work_orders FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory')));
DROP POLICY IF EXISTS "update_erp_work_orders" ON erp_work_orders;
CREATE POLICY "update_erp_work_orders" ON erp_work_orders FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_erp_work_orders" ON erp_work_orders;
CREATE POLICY "delete_erp_work_orders" ON erp_work_orders FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_erp_work_orders_production ON erp_work_orders (production_order_id);
CREATE INDEX IF NOT EXISTS idx_erp_work_orders_status ON erp_work_orders (status);
