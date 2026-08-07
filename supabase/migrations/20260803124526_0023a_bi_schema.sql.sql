/*
# BI Schema — Daily/Monthly/Yearly Summaries, Snapshots, Scheduled Reports, Alerts, Forecasts, AI Insights, Scorecards
*/

-- ===== bi_daily_summaries =====
CREATE TABLE IF NOT EXISTS bi_daily_summaries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  summary_date date NOT NULL,
  country text NOT NULL DEFAULT 'Egypt',
  total_orders int NOT NULL DEFAULT 0,
  total_revenue numeric(14,2) NOT NULL DEFAULT 0,
  total_profit numeric(14,2) NOT NULL DEFAULT 0,
  total_gmv numeric(14,2) NOT NULL DEFAULT 0,
  new_customers int NOT NULL DEFAULT 0,
  new_merchants int NOT NULL DEFAULT 0,
  new_factories int NOT NULL DEFAULT 0,
  new_dropshippers int NOT NULL DEFAULT 0,
  active_listings int NOT NULL DEFAULT 0,
  units_sold int NOT NULL DEFAULT 0,
  avg_order_value numeric(14,2) NOT NULL DEFAULT 0,
  refund_count int NOT NULL DEFAULT 0,
  refund_amount numeric(14,2) NOT NULL DEFAULT 0,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (summary_date, country)
);
ALTER TABLE bi_daily_summaries ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_bi_daily" ON bi_daily_summaries;
CREATE POLICY "select_bi_daily" ON bi_daily_summaries FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_bi_daily" ON bi_daily_summaries;
CREATE POLICY "insert_bi_daily" ON bi_daily_summaries FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "update_bi_daily" ON bi_daily_summaries;
CREATE POLICY "update_bi_daily" ON bi_daily_summaries FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_bi_daily" ON bi_daily_summaries;
CREATE POLICY "delete_bi_daily" ON bi_daily_summaries FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_bi_daily_date ON bi_daily_summaries (summary_date DESC);
CREATE INDEX IF NOT EXISTS idx_bi_daily_country ON bi_daily_summaries (country);

-- ===== bi_monthly_summaries =====
CREATE TABLE IF NOT EXISTS bi_monthly_summaries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  year int NOT NULL,
  month int NOT NULL CHECK (month >= 1 AND month <= 12),
  country text NOT NULL DEFAULT 'Egypt',
  total_orders int NOT NULL DEFAULT 0,
  total_revenue numeric(14,2) NOT NULL DEFAULT 0,
  total_profit numeric(14,2) NOT NULL DEFAULT 0,
  total_gmv numeric(14,2) NOT NULL DEFAULT 0,
  new_customers int NOT NULL DEFAULT 0,
  new_merchants int NOT NULL DEFAULT 0,
  new_factories int NOT NULL DEFAULT 0,
  new_dropshippers int NOT NULL DEFAULT 0,
  units_sold int NOT NULL DEFAULT 0,
  avg_order_value numeric(14,2) NOT NULL DEFAULT 0,
  refund_count int NOT NULL DEFAULT 0,
  refund_amount numeric(14,2) NOT NULL DEFAULT 0,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (year, month, country)
);
ALTER TABLE bi_monthly_summaries ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_bi_monthly" ON bi_monthly_summaries;
CREATE POLICY "select_bi_monthly" ON bi_monthly_summaries FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_bi_monthly" ON bi_monthly_summaries;
CREATE POLICY "insert_bi_monthly" ON bi_monthly_summaries FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "update_bi_monthly" ON bi_monthly_summaries;
CREATE POLICY "update_bi_monthly" ON bi_monthly_summaries FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_bi_monthly" ON bi_monthly_summaries;
CREATE POLICY "delete_bi_monthly" ON bi_monthly_summaries FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_bi_monthly_year_month ON bi_monthly_summaries (year DESC, month DESC);
CREATE INDEX IF NOT EXISTS idx_bi_monthly_country ON bi_monthly_summaries (country);

-- ===== bi_yearly_summaries =====
CREATE TABLE IF NOT EXISTS bi_yearly_summaries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  year int NOT NULL,
  country text NOT NULL DEFAULT 'Egypt',
  total_orders int NOT NULL DEFAULT 0,
  total_revenue numeric(14,2) NOT NULL DEFAULT 0,
  total_profit numeric(14,2) NOT NULL DEFAULT 0,
  total_gmv numeric(14,2) NOT NULL DEFAULT 0,
  new_customers int NOT NULL DEFAULT 0,
  new_merchants int NOT NULL DEFAULT 0,
  new_factories int NOT NULL DEFAULT 0,
  new_dropshippers int NOT NULL DEFAULT 0,
  units_sold int NOT NULL DEFAULT 0,
  avg_order_value numeric(14,2) NOT NULL DEFAULT 0,
  refund_count int NOT NULL DEFAULT 0,
  refund_amount numeric(14,2) NOT NULL DEFAULT 0,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (year, country)
);
ALTER TABLE bi_yearly_summaries ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_bi_yearly" ON bi_yearly_summaries;
CREATE POLICY "select_bi_yearly" ON bi_yearly_summaries FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_bi_yearly" ON bi_yearly_summaries;
CREATE POLICY "insert_bi_yearly" ON bi_yearly_summaries FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "update_bi_yearly" ON bi_yearly_summaries;
CREATE POLICY "update_bi_yearly" ON bi_yearly_summaries FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_bi_yearly" ON bi_yearly_summaries;
CREATE POLICY "delete_bi_yearly" ON bi_yearly_summaries FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_bi_yearly_year ON bi_yearly_summaries (year DESC);

-- ===== bi_snapshots =====
CREATE TABLE IF NOT EXISTS bi_snapshots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  snapshot_type text NOT NULL CHECK (snapshot_type IN ('daily','monthly','quarterly','yearly','ad_hoc')),
  entity_type text NOT NULL CHECK (entity_type IN ('platform','marketplace','orders','inventory','manufacturing','crm','marketing','erp','finance','ai')),
  metrics jsonb NOT NULL DEFAULT '{}'::jsonb,
  dimensions jsonb NOT NULL DEFAULT '{}'::jsonb,
  snapshot_date date NOT NULL DEFAULT CURRENT_DATE,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE bi_snapshots ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_bi_snapshots" ON bi_snapshots;
CREATE POLICY "select_bi_snapshots" ON bi_snapshots FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_bi_snapshots" ON bi_snapshots;
CREATE POLICY "insert_bi_snapshots" ON bi_snapshots FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "delete_bi_snapshots" ON bi_snapshots;
CREATE POLICY "delete_bi_snapshots" ON bi_snapshots FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_bi_snapshots_type ON bi_snapshots (snapshot_type);
CREATE INDEX IF NOT EXISTS idx_bi_snapshots_entity ON bi_snapshots (entity_type);
CREATE INDEX IF NOT EXISTS idx_bi_snapshots_date ON bi_snapshots (snapshot_date DESC);

-- ===== bi_scheduled_reports =====
CREATE TABLE IF NOT EXISTS bi_scheduled_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  name_ar text,
  report_type text NOT NULL CHECK (report_type IN ('sales','revenue','profit','inventory','manufacturing','crm','marketing','ai','erp','finance','executive')),
  frequency text NOT NULL CHECK (frequency IN ('daily','weekly','monthly','quarterly')),
  format text NOT NULL DEFAULT 'pdf' CHECK (format IN ('pdf','excel','csv')),
  recipients text[] NOT NULL DEFAULT '{}',
  filters jsonb NOT NULL DEFAULT '{}'::jsonb,
  next_run_at timestamptz,
  last_run_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE bi_scheduled_reports ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_bi_reports" ON bi_scheduled_reports;
CREATE POLICY "select_bi_reports" ON bi_scheduled_reports FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_bi_reports" ON bi_scheduled_reports;
CREATE POLICY "insert_bi_reports" ON bi_scheduled_reports FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "update_bi_reports" ON bi_scheduled_reports;
CREATE POLICY "update_bi_reports" ON bi_scheduled_reports FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_bi_reports" ON bi_scheduled_reports;
CREATE POLICY "delete_bi_reports" ON bi_scheduled_reports FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_bi_reports_active ON bi_scheduled_reports (is_active);
CREATE INDEX IF NOT EXISTS idx_bi_reports_next ON bi_scheduled_reports (next_run_at);

-- ===== bi_alerts =====
CREATE TABLE IF NOT EXISTS bi_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  alert_type text NOT NULL CHECK (alert_type IN ('revenue_drop','sales_spike','low_inventory','high_churn','failed_payments','goal_missed','goal_achieved','threshold_breach')),
  severity text NOT NULL DEFAULT 'medium' CHECK (severity IN ('low','medium','high','critical')),
  title text NOT NULL,
  message text NOT NULL,
  metric_value numeric(14,2) NOT NULL DEFAULT 0,
  threshold_value numeric(14,2) NOT NULL DEFAULT 0,
  entity_type text,
  entity_id uuid,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','acknowledged','resolved','dismissed')),
  acknowledged_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE bi_alerts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_bi_alerts" ON bi_alerts;
CREATE POLICY "select_bi_alerts" ON bi_alerts FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_bi_alerts" ON bi_alerts;
CREATE POLICY "insert_bi_alerts" ON bi_alerts FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "update_bi_alerts" ON bi_alerts;
CREATE POLICY "update_bi_alerts" ON bi_alerts FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_bi_alerts" ON bi_alerts;
CREATE POLICY "delete_bi_alerts" ON bi_alerts FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_bi_alerts_status ON bi_alerts (status);
CREATE INDEX IF NOT EXISTS idx_bi_alerts_severity ON bi_alerts (severity);
CREATE INDEX IF NOT EXISTS idx_bi_alerts_type ON bi_alerts (alert_type);

-- ===== bi_forecasts =====
CREATE TABLE IF NOT EXISTS bi_forecasts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  metric text NOT NULL CHECK (metric IN ('revenue','sales','inventory','customer_growth','churn','orders','gmv','profit')),
  period text NOT NULL CHECK (period IN ('daily','weekly','monthly','quarterly')),
  target_date date NOT NULL,
  predicted_value numeric(14,2) NOT NULL DEFAULT 0,
  confidence_lower numeric(14,2) NOT NULL DEFAULT 0,
  confidence_upper numeric(14,2) NOT NULL DEFAULT 0,
  confidence_score numeric(5,2) NOT NULL DEFAULT 0 CHECK (confidence_score >= 0 AND confidence_score <= 100),
  model_version text NOT NULL DEFAULT 'v1',
  factors jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE bi_forecasts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_bi_forecasts" ON bi_forecasts;
CREATE POLICY "select_bi_forecasts" ON bi_forecasts FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_bi_forecasts" ON bi_forecasts;
CREATE POLICY "insert_bi_forecasts" ON bi_forecasts FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "update_bi_forecasts" ON bi_forecasts;
CREATE POLICY "update_bi_forecasts" ON bi_forecasts FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_bi_forecasts" ON bi_forecasts;
CREATE POLICY "delete_bi_forecasts" ON bi_forecasts FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_bi_forecasts_metric ON bi_forecasts (metric);
CREATE INDEX IF NOT EXISTS idx_bi_forecasts_date ON bi_forecasts (target_date DESC);

-- ===== bi_ai_insights =====
CREATE TABLE IF NOT EXISTS bi_ai_insights (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  insight_type text NOT NULL CHECK (insight_type IN ('executive_summary','recommendation','trend','risk','opportunity','anomaly')),
  title text NOT NULL,
  title_ar text,
  description text NOT NULL,
  description_ar text,
  severity text NOT NULL DEFAULT 'info' CHECK (severity IN ('info','low','medium','high','critical')),
  category text NOT NULL DEFAULT 'general' CHECK (category IN ('general','sales','revenue','inventory','manufacturing','crm','marketing','erp','finance','ai','customer')),
  confidence_score numeric(5,2) NOT NULL DEFAULT 0 CHECK (confidence_score >= 0 AND confidence_score <= 100),
  related_entity_type text,
  related_entity_id uuid,
  action_items jsonb NOT NULL DEFAULT '[]'::jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','viewed','actioned','dismissed')),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE bi_ai_insights ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_bi_insights" ON bi_ai_insights;
CREATE POLICY "select_bi_insights" ON bi_ai_insights FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_bi_insights" ON bi_ai_insights;
CREATE POLICY "insert_bi_insights" ON bi_ai_insights FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "update_bi_insights" ON bi_ai_insights;
CREATE POLICY "update_bi_insights" ON bi_ai_insights FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_bi_insights" ON bi_ai_insights;
CREATE POLICY "delete_bi_insights" ON bi_ai_insights FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_bi_insights_type ON bi_ai_insights (insight_type);
CREATE INDEX IF NOT EXISTS idx_bi_insights_status ON bi_ai_insights (status);
CREATE INDEX IF NOT EXISTS idx_bi_insights_category ON bi_ai_insights (category);

-- ===== bi_scorecards =====
CREATE TABLE IF NOT EXISTS bi_scorecards (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  name_ar text,
  metric text NOT NULL,
  target_value numeric(14,2) NOT NULL DEFAULT 0,
  actual_value numeric(14,2) NOT NULL DEFAULT 0,
  unit text NOT NULL DEFAULT 'count',
  period text NOT NULL DEFAULT 'monthly' CHECK (period IN ('daily','weekly','monthly','quarterly','yearly')),
  status text NOT NULL DEFAULT 'on_track' CHECK (status IN ('on_track','at_risk','behind','exceeded','achieved')),
  owner_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE bi_scorecards ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_bi_scorecards" ON bi_scorecards;
CREATE POLICY "select_bi_scorecards" ON bi_scorecards FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_bi_scorecards" ON bi_scorecards;
CREATE POLICY "insert_bi_scorecards" ON bi_scorecards FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "update_bi_scorecards" ON bi_scorecards;
CREATE POLICY "update_bi_scorecards" ON bi_scorecards FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_bi_scorecards" ON bi_scorecards;
CREATE POLICY "delete_bi_scorecards" ON bi_scorecards FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_bi_scorecards_status ON bi_scorecards (status);

-- ===== Seeds =====
INSERT INTO feature_flags (key, label, description, is_enabled, rollout_percentage, target_roles) VALUES
  ('bi_executive', 'BI Executive Dashboard', 'Enable executive KPI dashboard', true, 100, '{}'),
  ('bi_reports', 'BI Reports', 'Enable cross-module reporting', true, 100, '{}'),
  ('bi_forecasting', 'BI Forecasting', 'Enable revenue and growth forecasting', true, 100, '{}'),
  ('bi_ai_insights', 'BI AI Insights', 'Enable AI-powered executive insights', true, 100, '{}'),
  ('bi_scheduled_reports', 'BI Scheduled Reports', 'Enable automated report scheduling', true, 100, '{}'),
  ('bi_alerts', 'BI Alerts', 'Enable business alert notifications', true, 100, '{}'),
  ('bi_scorecards', 'BI Scorecards', 'Enable KPI scorecards and goal tracking', true, 100, '{}')
ON CONFLICT DO NOTHING;

INSERT INTO bi_scorecards (name, name_ar, metric, target_value, actual_value, unit, period, status) VALUES
  ('Monthly Revenue', 'الإيرادات الشهرية', 'revenue', 500000, 0, 'EGP', 'monthly', 'on_track'),
  ('Monthly Orders', 'الطلبات الشهرية', 'orders', 10000, 0, 'count', 'monthly', 'on_track'),
  ('New Customers', 'عملاء جدد', 'new_customers', 5000, 0, 'count', 'monthly', 'on_track'),
  ('Customer Retention', 'الاحتفاظ بالعملاء', 'retention', 85, 0, 'percent', 'monthly', 'on_track'),
  ('Average Order Value', 'متوسط قيمة الطلب', 'aov', 500, 0, 'EGP', 'monthly', 'on_track'),
  ('GMV Growth', 'نمو إجمالي قيمة السلع', 'gmv_growth', 15, 0, 'percent', 'monthly', 'on_track')
ON CONFLICT DO NOTHING;
