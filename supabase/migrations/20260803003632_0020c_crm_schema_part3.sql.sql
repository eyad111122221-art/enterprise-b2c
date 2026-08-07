/*
# CRM Platform Schema Part 3 — Customer Health, Tickets, Ticket Messages, Segments, Activity Timeline, Seeds
*/
CREATE TABLE IF NOT EXISTS crm_customer_health (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES crm_companies(id) ON DELETE CASCADE,
  health_score int NOT NULL DEFAULT 50 CHECK (health_score >= 0 AND health_score <= 100),
  churn_risk text NOT NULL DEFAULT 'low' CHECK (churn_risk IN ('low','medium','high','critical')),
  renewal_date date,
  renewal_value numeric(14,2) NOT NULL DEFAULT 0,
  satisfaction_score int CHECK (satisfaction_score >= 1 AND satisfaction_score <= 5),
  nps_score int CHECK (nps_score >= 0 AND nps_score <= 10),
  last_contacted_at timestamptz,
  last_order_at timestamptz,
  notes text,
  factors jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE crm_customer_health ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_crm_customer_health" ON crm_customer_health;
CREATE POLICY "select_crm_customer_health" ON crm_customer_health FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM crm_companies c WHERE c.id = crm_customer_health.company_id AND (c.assigned_to = auth.uid() OR c.profile_id = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','crm_agent')))));
DROP POLICY IF EXISTS "insert_crm_customer_health" ON crm_customer_health;
CREATE POLICY "insert_crm_customer_health" ON crm_customer_health FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','crm_agent')));
DROP POLICY IF EXISTS "update_crm_customer_health" ON crm_customer_health;
CREATE POLICY "update_crm_customer_health" ON crm_customer_health FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','crm_agent'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_crm_customer_health" ON crm_customer_health;
CREATE POLICY "delete_crm_customer_health" ON crm_customer_health FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE UNIQUE INDEX IF NOT EXISTS idx_crm_customer_health_company ON crm_customer_health (company_id);

CREATE TABLE IF NOT EXISTS crm_tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject text NOT NULL,
  description text,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open','in_progress','waiting_on_customer','resolved','closed','escalated')),
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('low','medium','high','urgent')),
  category text NOT NULL DEFAULT 'general' CHECK (category IN ('general','billing','technical','shipping','product','account','complaint')),
  assigned_to uuid,
  company_id uuid REFERENCES crm_companies(id) ON DELETE SET NULL,
  user_id uuid,
  sla_due_at timestamptz,
  first_response_at timestamptz,
  resolved_at timestamptz,
  escalation_level int NOT NULL DEFAULT 0,
  satisfaction_score int CHECK (satisfaction_score >= 1 AND satisfaction_score <= 5),
  tags text[] NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE crm_tickets ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_crm_tickets" ON crm_tickets;
CREATE POLICY "select_crm_tickets" ON crm_tickets FOR SELECT TO authenticated USING (user_id = auth.uid() OR assigned_to = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','crm_agent')));
DROP POLICY IF EXISTS "insert_crm_tickets" ON crm_tickets;
CREATE POLICY "insert_crm_tickets" ON crm_tickets FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "update_crm_tickets" ON crm_tickets;
CREATE POLICY "update_crm_tickets" ON crm_tickets FOR UPDATE TO authenticated USING (user_id = auth.uid() OR assigned_to = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','crm_agent'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_crm_tickets" ON crm_tickets;
CREATE POLICY "delete_crm_tickets" ON crm_tickets FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_crm_tickets_status ON crm_tickets (status);
CREATE INDEX IF NOT EXISTS idx_crm_tickets_assigned ON crm_tickets (assigned_to);
CREATE INDEX IF NOT EXISTS idx_crm_tickets_user ON crm_tickets (user_id);
CREATE INDEX IF NOT EXISTS idx_crm_tickets_sla ON crm_tickets (sla_due_at);
CREATE INDEX IF NOT EXISTS idx_crm_tickets_company ON crm_tickets (company_id);

CREATE TABLE IF NOT EXISTS crm_ticket_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES crm_tickets(id) ON DELETE CASCADE,
  author_id uuid NOT NULL DEFAULT auth.uid(),
  content text NOT NULL,
  is_internal boolean NOT NULL DEFAULT false,
  attachments jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE crm_ticket_messages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_crm_ticket_messages" ON crm_ticket_messages;
CREATE POLICY "select_crm_ticket_messages" ON crm_ticket_messages FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM crm_tickets t WHERE t.id = crm_ticket_messages.ticket_id AND (t.user_id = auth.uid() OR t.assigned_to = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','crm_agent')))));
DROP POLICY IF EXISTS "insert_crm_ticket_messages" ON crm_ticket_messages;
CREATE POLICY "insert_crm_ticket_messages" ON crm_ticket_messages FOR INSERT TO authenticated WITH CHECK (auth.uid() = author_id);
DROP POLICY IF EXISTS "update_crm_ticket_messages" ON crm_ticket_messages;
CREATE POLICY "update_crm_ticket_messages" ON crm_ticket_messages FOR UPDATE TO authenticated USING (author_id = auth.uid()) WITH CHECK (author_id = auth.uid());
DROP POLICY IF EXISTS "delete_crm_ticket_messages" ON crm_ticket_messages;
CREATE POLICY "delete_crm_ticket_messages" ON crm_ticket_messages FOR DELETE TO authenticated USING (author_id = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_crm_ticket_messages_ticket ON crm_ticket_messages (ticket_id, created_at);

CREATE TABLE IF NOT EXISTS crm_segments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  name_ar text,
  description text,
  color text NOT NULL DEFAULT 'primary',
  criteria jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE crm_segments ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_crm_segments" ON crm_segments;
CREATE POLICY "select_crm_segments" ON crm_segments FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_crm_segments" ON crm_segments;
CREATE POLICY "insert_crm_segments" ON crm_segments FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "update_crm_segments" ON crm_segments;
CREATE POLICY "update_crm_segments" ON crm_segments FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_crm_segments" ON crm_segments;
CREATE POLICY "delete_crm_segments" ON crm_segments FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));

CREATE TABLE IF NOT EXISTS crm_activity_timeline (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type text NOT NULL CHECK (entity_type IN ('lead','company','deal','ticket','task','meeting','note')),
  entity_id uuid NOT NULL,
  actor_id uuid,
  activity_type text NOT NULL,
  description text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE crm_activity_timeline ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_crm_activity_timeline" ON crm_activity_timeline;
CREATE POLICY "select_crm_activity_timeline" ON crm_activity_timeline FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_crm_activity_timeline" ON crm_activity_timeline;
CREATE POLICY "insert_crm_activity_timeline" ON crm_activity_timeline FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "delete_crm_activity_timeline" ON crm_activity_timeline;
CREATE POLICY "delete_crm_activity_timeline" ON crm_activity_timeline FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_crm_activity_entity ON crm_activity_timeline (entity_type, entity_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_crm_activity_actor ON crm_activity_timeline (actor_id);

-- Seeds
INSERT INTO crm_lead_sources (name, name_ar) VALUES
  ('Website', 'الموقع الإلكتروني'),
  ('Referral', 'إحالة'),
  ('Social Media', 'وسائل التواصل'),
  ('Google Ads', 'إعلانات جوجل'),
  ('Facebook Ads', 'إعلانات فيسبوك'),
  ('Direct', 'مباشر'),
  ('Email Campaign', 'حملة بريد إلكتروني'),
  ('Event', 'فعالية'),
  ('Partner', 'شريك'),
  ('Other', 'أخرى')
ON CONFLICT DO NOTHING;

INSERT INTO crm_pipeline_stages (name, name_ar, probability, sort_order, is_won, is_lost, color) VALUES
  ('New', 'جديد', 10, 1, false, false, 'secondary'),
  ('Qualified', 'مؤهل', 25, 2, false, false, 'primary'),
  ('Proposal', 'عرض', 50, 3, false, false, 'accent'),
  ('Negotiation', 'تفاوض', 75, 4, false, false, 'warning'),
  ('Won', 'تمت', 100, 5, true, false, 'success'),
  ('Lost', 'خسارة', 0, 6, false, true, 'error')
ON CONFLICT DO NOTHING;

INSERT INTO crm_segments (name, name_ar, description, color, criteria) VALUES
  ('VIP Customers', 'عملاء VIP', 'High-value customers with significant order history', 'primary', '{"minRevenue": 50000}'::jsonb),
  ('At Risk', 'في خطر', 'Customers showing churn indicators', 'error', '{"churnRisk": ["high","critical"]}'::jsonb),
  ('New Customers', 'عملاء جدد', 'Customers who joined in the last 30 days', 'success', '{"maxAge": 30}'::jsonb),
  ('Inactive', 'غير نشط', 'No activity in 60+ days', 'warning', '{"inactiveDays": 60}'::jsonb),
  ('Growing', 'في نمو', 'Customers with increasing order frequency', 'accent', '{"trend": "growing"}'::jsonb)
ON CONFLICT DO NOTHING;

INSERT INTO feature_flags (key, label, description, is_enabled, rollout_percentage, target_roles) VALUES
  ('crm_leads', 'CRM Leads', 'Enable lead management module', true, 100, '{}'),
  ('crm_pipeline', 'CRM Pipeline', 'Enable sales pipeline kanban', true, 100, '{}'),
  ('crm_tasks', 'CRM Tasks', 'Enable task management', true, 100, '{}'),
  ('crm_meetings', 'CRM Meetings', 'Enable meeting scheduling', true, 100, '{}'),
  ('crm_customer_success', 'CRM Customer Success', 'Enable health scores and churn tracking', true, 100, '{}'),
  ('crm_tickets', 'CRM Tickets', 'Enable support ticket system', true, 100, '{}'),
  ('crm_analytics', 'CRM Analytics', 'Enable CRM analytics dashboards', true, 100, '{}')
ON CONFLICT DO NOTHING;
