/*
# ERP Schema Part 3 — Quality Control, Accounting (Journal Entries, Cost Centers), ERP feature flags, Seeds
*/

-- ===== erp_inspection_plans =====
CREATE TABLE IF NOT EXISTS erp_inspection_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  name_ar text,
  product_id uuid,
  inspection_type text NOT NULL DEFAULT 'incoming' CHECK (inspection_type IN ('incoming','in_process','final')),
  sample_size int NOT NULL DEFAULT 1,
  criteria jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE erp_inspection_plans ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_erp_inspection_plans" ON erp_inspection_plans;
CREATE POLICY "select_erp_inspection_plans" ON erp_inspection_plans FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_erp_inspection_plans" ON erp_inspection_plans;
CREATE POLICY "insert_erp_inspection_plans" ON erp_inspection_plans FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory')));
DROP POLICY IF EXISTS "update_erp_inspection_plans" ON erp_inspection_plans;
CREATE POLICY "update_erp_inspection_plans" ON erp_inspection_plans FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_erp_inspection_plans" ON erp_inspection_plans;
CREATE POLICY "delete_erp_inspection_plans" ON erp_inspection_plans FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));

-- ===== erp_inspections =====
CREATE TABLE IF NOT EXISTS erp_inspections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspection_number text NOT NULL UNIQUE,
  plan_id uuid REFERENCES erp_inspection_plans(id) ON DELETE SET NULL,
  product_id uuid NOT NULL,
  batch_number text,
  inspection_type text NOT NULL DEFAULT 'incoming' CHECK (inspection_type IN ('incoming','in_process','final')),
  quantity_inspected numeric(14,2) NOT NULL DEFAULT 0,
  quantity_passed numeric(14,2) NOT NULL DEFAULT 0,
  quantity_failed numeric(14,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','passed','failed','conditional')),
  inspector_id uuid,
  inspection_date date NOT NULL DEFAULT CURRENT_DATE,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE erp_inspections ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_erp_inspections" ON erp_inspections;
CREATE POLICY "select_erp_inspections" ON erp_inspections FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_erp_inspections" ON erp_inspections;
CREATE POLICY "insert_erp_inspections" ON erp_inspections FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory')));
DROP POLICY IF EXISTS "update_erp_inspections" ON erp_inspections;
CREATE POLICY "update_erp_inspections" ON erp_inspections FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_erp_inspections" ON erp_inspections;
CREATE POLICY "delete_erp_inspections" ON erp_inspections FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_erp_inspections_status ON erp_inspections (status);
CREATE INDEX IF NOT EXISTS idx_erp_inspections_product ON erp_inspections (product_id);

-- ===== erp_defects =====
CREATE TABLE IF NOT EXISTS erp_defects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspection_id uuid REFERENCES erp_inspections(id) ON DELETE CASCADE,
  product_id uuid NOT NULL,
  defect_type text NOT NULL,
  severity text NOT NULL DEFAULT 'medium' CHECK (severity IN ('low','medium','high','critical')),
  quantity numeric(14,2) NOT NULL DEFAULT 0,
  description text,
  corrective_action text,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','resolved','closed')),
  reported_by uuid,
  resolved_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE erp_defects ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_erp_defects" ON erp_defects;
CREATE POLICY "select_erp_defects" ON erp_defects FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_erp_defects" ON erp_defects;
CREATE POLICY "insert_erp_defects" ON erp_defects FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory')));
DROP POLICY IF EXISTS "update_erp_defects" ON erp_defects;
CREATE POLICY "update_erp_defects" ON erp_defects FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_erp_defects" ON erp_defects;
CREATE POLICY "delete_erp_defects" ON erp_defects FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_erp_defects_status ON erp_defects (status);
CREATE INDEX IF NOT EXISTS idx_erp_defects_severity ON erp_defects (severity);

-- ===== erp_cost_centers =====
CREATE TABLE IF NOT EXISTS erp_cost_centers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL,
  name text NOT NULL,
  name_ar text,
  parent_id uuid REFERENCES erp_cost_centers(id) ON DELETE SET NULL,
  type text NOT NULL DEFAULT 'cost' CHECK (type IN ('cost','profit','investment')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE erp_cost_centers ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_erp_cost_centers" ON erp_cost_centers;
CREATE POLICY "select_erp_cost_centers" ON erp_cost_centers FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_erp_cost_centers" ON erp_cost_centers;
CREATE POLICY "insert_erp_cost_centers" ON erp_cost_centers FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory')));
DROP POLICY IF EXISTS "update_erp_cost_centers" ON erp_cost_centers;
CREATE POLICY "update_erp_cost_centers" ON erp_cost_centers FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_erp_cost_centers" ON erp_cost_centers;
CREATE POLICY "delete_erp_cost_centers" ON erp_cost_centers FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));

-- ===== erp_journal_entries =====
CREATE TABLE IF NOT EXISTS erp_journal_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_number text NOT NULL UNIQUE,
  entry_date date NOT NULL DEFAULT CURRENT_DATE,
  description text,
  reference_type text,
  reference_id uuid,
  cost_center_id uuid REFERENCES erp_cost_centers(id) ON DELETE SET NULL,
  total_debit numeric(14,2) NOT NULL DEFAULT 0,
  total_credit numeric(14,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','posted','reversed')),
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE erp_journal_entries ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_erp_journal_entries" ON erp_journal_entries;
CREATE POLICY "select_erp_journal_entries" ON erp_journal_entries FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_erp_journal_entries" ON erp_journal_entries;
CREATE POLICY "insert_erp_journal_entries" ON erp_journal_entries FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory')));
DROP POLICY IF EXISTS "update_erp_journal_entries" ON erp_journal_entries;
CREATE POLICY "update_erp_journal_entries" ON erp_journal_entries FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_erp_journal_entries" ON erp_journal_entries;
CREATE POLICY "delete_erp_journal_entries" ON erp_journal_entries FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_erp_journal_entries_date ON erp_journal_entries (entry_date DESC);
CREATE INDEX IF NOT EXISTS idx_erp_journal_entries_status ON erp_journal_entries (status);

-- ===== erp_journal_lines =====
CREATE TABLE IF NOT EXISTS erp_journal_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  journal_entry_id uuid NOT NULL REFERENCES erp_journal_entries(id) ON DELETE CASCADE,
  account_code text NOT NULL,
  account_name text NOT NULL,
  debit numeric(14,2) NOT NULL DEFAULT 0,
  credit numeric(14,2) NOT NULL DEFAULT 0,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE erp_journal_lines ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_erp_journal_lines" ON erp_journal_lines;
CREATE POLICY "select_erp_journal_lines" ON erp_journal_lines FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_erp_journal_lines" ON erp_journal_lines;
CREATE POLICY "insert_erp_journal_lines" ON erp_journal_lines FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','factory')));
DROP POLICY IF EXISTS "delete_erp_journal_lines" ON erp_journal_lines;
CREATE POLICY "delete_erp_journal_lines" ON erp_journal_lines FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_erp_journal_lines_entry ON erp_journal_lines (journal_entry_id);

-- ===== Seeds =====
INSERT INTO erp_cost_centers (code, name, name_ar, type) VALUES
  ('CC-1000', 'Manufacturing', 'التصنيع', 'cost'),
  ('CC-2000', 'Warehouse & Logistics', 'المخازن والخدمات اللوجستية', 'cost'),
  ('CC-3000', 'Procurement', 'المشتريات', 'cost'),
  ('CC-4000', 'Quality Control', 'مراقبة الجودة', 'cost'),
  ('PC-1000', 'Product Sales', 'مبيعات المنتجات', 'profit'),
  ('PC-2000', 'Contract Manufacturing', 'التصنيع التعاقدي', 'profit')
ON CONFLICT DO NOTHING;

INSERT INTO feature_flags (key, label, description, is_enabled, rollout_percentage, target_roles) VALUES
  ('erp_inventory', 'ERP Inventory', 'Enable warehouse and stock management', true, 100, '{}'),
  ('erp_purchasing', 'ERP Purchasing', 'Enable suppliers and purchase orders', true, 100, '{}'),
  ('erp_manufacturing', 'ERP Manufacturing', 'Enable BOMs, production orders, work centers', true, 100, '{}'),
  ('erp_quality', 'ERP Quality Control', 'Enable inspection plans and defect tracking', true, 100, '{}'),
  ('erp_accounting', 'ERP Accounting', 'Enable journal entries and cost centers', true, 100, '{}'),
  ('erp_reports', 'ERP Reports', 'Enable ERP analytics and reporting', true, 100, '{}')
ON CONFLICT DO NOTHING;
