/*
# Marketing Schema Part 1 — Campaigns, Email Templates, Email Logs, SMS Templates, SMS Logs, Push Notifications
*/

-- ===== marketing_campaigns =====
CREATE TABLE IF NOT EXISTS marketing_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  name_ar text,
  type text NOT NULL DEFAULT 'email' CHECK (type IN ('email','sms','push','social','multi_channel')),
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','scheduled','active','paused','completed','cancelled')),
  goal text NOT NULL DEFAULT 'awareness' CHECK (goal IN ('awareness','conversion','retention','engagement','acquisition','upsell')),
  channel text,
  audience_segment_id uuid,
  budget numeric(14,2) NOT NULL DEFAULT 0,
  spent numeric(14,2) NOT NULL DEFAULT 0,
  start_date timestamptz,
  end_date timestamptz,
  sent_count int NOT NULL DEFAULT 0,
  open_count int NOT NULL DEFAULT 0,
  click_count int NOT NULL DEFAULT 0,
  conversion_count int NOT NULL DEFAULT 0,
  revenue_attributed numeric(14,2) NOT NULL DEFAULT 0,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE marketing_campaigns ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_marketing_campaigns" ON marketing_campaigns;
CREATE POLICY "select_marketing_campaigns" ON marketing_campaigns FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_marketing_campaigns" ON marketing_campaigns;
CREATE POLICY "insert_marketing_campaigns" ON marketing_campaigns FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "update_marketing_campaigns" ON marketing_campaigns;
CREATE POLICY "update_marketing_campaigns" ON marketing_campaigns FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_marketing_campaigns" ON marketing_campaigns;
CREATE POLICY "delete_marketing_campaigns" ON marketing_campaigns FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_marketing_campaigns_status ON marketing_campaigns (status);
CREATE INDEX IF NOT EXISTS idx_marketing_campaigns_type ON marketing_campaigns (type);
CREATE INDEX IF NOT EXISTS idx_marketing_campaigns_dates ON marketing_campaigns (start_date, end_date);

-- ===== marketing_email_templates =====
CREATE TABLE IF NOT EXISTS marketing_email_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  name_ar text,
  subject text NOT NULL,
  body_html text NOT NULL DEFAULT '',
  body_text text,
  variables text[] NOT NULL DEFAULT '{}',
  category text NOT NULL DEFAULT 'general' CHECK (category IN ('general','promotional','transactional','newsletter','welcome','abandoned_cart','reorder','loyalty','referral')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE marketing_email_templates ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_marketing_email_templates" ON marketing_email_templates;
CREATE POLICY "select_marketing_email_templates" ON marketing_email_templates FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_marketing_email_templates" ON marketing_email_templates;
CREATE POLICY "insert_marketing_email_templates" ON marketing_email_templates FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "update_marketing_email_templates" ON marketing_email_templates;
CREATE POLICY "update_marketing_email_templates" ON marketing_email_templates FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_marketing_email_templates" ON marketing_email_templates;
CREATE POLICY "delete_marketing_email_templates" ON marketing_email_templates FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_marketing_email_templates_category ON marketing_email_templates (category);
CREATE INDEX IF NOT EXISTS idx_marketing_email_templates_active ON marketing_email_templates (is_active);

-- ===== marketing_email_logs =====
CREATE TABLE IF NOT EXISTS marketing_email_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid REFERENCES marketing_campaigns(id) ON DELETE CASCADE,
  template_id uuid REFERENCES marketing_email_templates(id) ON DELETE SET NULL,
  recipient_email text NOT NULL,
  recipient_id uuid,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sent','delivered','bounced','opened','clicked','failed')),
  subject text,
  sent_at timestamptz,
  opened_at timestamptz,
  clicked_at timestamptz,
  bounce_reason text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE marketing_email_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_marketing_email_logs" ON marketing_email_logs;
CREATE POLICY "select_marketing_email_logs" ON marketing_email_logs FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_marketing_email_logs" ON marketing_email_logs;
CREATE POLICY "insert_marketing_email_logs" ON marketing_email_logs FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "delete_marketing_email_logs" ON marketing_email_logs;
CREATE POLICY "delete_marketing_email_logs" ON marketing_email_logs FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_marketing_email_logs_campaign ON marketing_email_logs (campaign_id);
CREATE INDEX IF NOT EXISTS idx_marketing_email_logs_status ON marketing_email_logs (status);
CREATE INDEX IF NOT EXISTS idx_marketing_email_logs_recipient ON marketing_email_logs (recipient_email);

-- ===== marketing_sms_templates =====
CREATE TABLE IF NOT EXISTS marketing_sms_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  name_ar text,
  body text NOT NULL,
  variables text[] NOT NULL DEFAULT '{}',
  category text NOT NULL DEFAULT 'general' CHECK (category IN ('general','promotional','transactional','otp','reminder','loyalty','referral')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE marketing_sms_templates ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_marketing_sms_templates" ON marketing_sms_templates;
CREATE POLICY "select_marketing_sms_templates" ON marketing_sms_templates FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_marketing_sms_templates" ON marketing_sms_templates;
CREATE POLICY "insert_marketing_sms_templates" ON marketing_sms_templates FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "update_marketing_sms_templates" ON marketing_sms_templates;
CREATE POLICY "update_marketing_sms_templates" ON marketing_sms_templates FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_marketing_sms_templates" ON marketing_sms_templates;
CREATE POLICY "delete_marketing_sms_templates" ON marketing_sms_templates FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));

-- ===== marketing_sms_logs =====
CREATE TABLE IF NOT EXISTS marketing_sms_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid REFERENCES marketing_campaigns(id) ON DELETE CASCADE,
  template_id uuid REFERENCES marketing_sms_templates(id) ON DELETE SET NULL,
  recipient_phone text NOT NULL,
  recipient_id uuid,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sent','delivered','failed')),
  body text,
  sent_at timestamptz,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE marketing_sms_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_marketing_sms_logs" ON marketing_sms_logs;
CREATE POLICY "select_marketing_sms_logs" ON marketing_sms_logs FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_marketing_sms_logs" ON marketing_sms_logs;
CREATE POLICY "insert_marketing_sms_logs" ON marketing_sms_logs FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "delete_marketing_sms_logs" ON marketing_sms_logs;
CREATE POLICY "delete_marketing_sms_logs" ON marketing_sms_logs FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_marketing_sms_logs_campaign ON marketing_sms_logs (campaign_id);
CREATE INDEX IF NOT EXISTS idx_marketing_sms_logs_status ON marketing_sms_logs (status);

-- ===== marketing_push_notifications =====
CREATE TABLE IF NOT EXISTS marketing_push_notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid REFERENCES marketing_campaigns(id) ON DELETE CASCADE,
  title text NOT NULL,
  title_ar text,
  body text NOT NULL,
  body_ar text,
  target_segment_id uuid,
  target_platform text NOT NULL DEFAULT 'all' CHECK (target_platform IN ('all','web','ios','android')),
  scheduled_at timestamptz,
  sent_count int NOT NULL DEFAULT 0,
  delivered_count int NOT NULL DEFAULT 0,
  clicked_count int NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','scheduled','sent','failed')),
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE marketing_push_notifications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_marketing_push" ON marketing_push_notifications;
CREATE POLICY "select_marketing_push" ON marketing_push_notifications FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_marketing_push" ON marketing_push_notifications;
CREATE POLICY "insert_marketing_push" ON marketing_push_notifications FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "update_marketing_push" ON marketing_push_notifications;
CREATE POLICY "update_marketing_push" ON marketing_push_notifications FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_marketing_push" ON marketing_push_notifications;
CREATE POLICY "delete_marketing_push" ON marketing_push_notifications FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_marketing_push_status ON marketing_push_notifications (status);
