/*
# CRM Platform Schema Part 2 — Contracts, Pipeline Stages, Pipeline Deals, Tasks, Notes, Meetings
*/
CREATE TABLE IF NOT EXISTS crm_contracts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES crm_companies(id) ON DELETE CASCADE,
  title text NOT NULL,
  contract_type text NOT NULL DEFAULT 'service',
  value numeric(14,2) NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','expired','terminated','renewed')),
  start_date date,
  end_date date,
  terms text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE crm_contracts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_crm_contracts" ON crm_contracts;
CREATE POLICY "select_crm_contracts" ON crm_contracts FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM crm_companies c WHERE c.id = crm_contracts.company_id AND (c.assigned_to = auth.uid() OR c.profile_id = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','crm_agent')))));
DROP POLICY IF EXISTS "insert_crm_contracts" ON crm_contracts;
CREATE POLICY "insert_crm_contracts" ON crm_contracts FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','crm_agent')));
DROP POLICY IF EXISTS "update_crm_contracts" ON crm_contracts;
CREATE POLICY "update_crm_contracts" ON crm_contracts FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','crm_agent'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_crm_contracts" ON crm_contracts;
CREATE POLICY "delete_crm_contracts" ON crm_contracts FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_crm_contracts_company ON crm_contracts (company_id);
CREATE INDEX IF NOT EXISTS idx_crm_contracts_status ON crm_contracts (status);

CREATE TABLE IF NOT EXISTS crm_pipeline_stages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  name_ar text,
  probability int NOT NULL DEFAULT 0 CHECK (probability >= 0 AND probability <= 100),
  sort_order int NOT NULL DEFAULT 0,
  is_won boolean NOT NULL DEFAULT false,
  is_lost boolean NOT NULL DEFAULT false,
  color text NOT NULL DEFAULT 'secondary',
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE crm_pipeline_stages ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_crm_pipeline_stages" ON crm_pipeline_stages;
CREATE POLICY "select_crm_pipeline_stages" ON crm_pipeline_stages FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_crm_pipeline_stages" ON crm_pipeline_stages;
CREATE POLICY "insert_crm_pipeline_stages" ON crm_pipeline_stages FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "update_crm_pipeline_stages" ON crm_pipeline_stages;
CREATE POLICY "update_crm_pipeline_stages" ON crm_pipeline_stages FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_crm_pipeline_stages" ON crm_pipeline_stages;
CREATE POLICY "delete_crm_pipeline_stages" ON crm_pipeline_stages FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));

CREATE TABLE IF NOT EXISTS crm_pipeline_deals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  company_id uuid REFERENCES crm_companies(id) ON DELETE SET NULL,
  lead_id uuid REFERENCES crm_leads(id) ON DELETE SET NULL,
  stage_id uuid NOT NULL REFERENCES crm_pipeline_stages(id) ON DELETE RESTRICT,
  value numeric(14,2) NOT NULL DEFAULT 0,
  probability int NOT NULL DEFAULT 0,
  expected_close_date date,
  assigned_to uuid,
  contact_person_id uuid REFERENCES crm_contact_persons(id) ON DELETE SET NULL,
  description text,
  is_archived boolean NOT NULL DEFAULT false,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE crm_pipeline_deals ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_crm_pipeline_deals" ON crm_pipeline_deals;
CREATE POLICY "select_crm_pipeline_deals" ON crm_pipeline_deals FOR SELECT TO authenticated USING (assigned_to = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','crm_agent')));
DROP POLICY IF EXISTS "insert_crm_pipeline_deals" ON crm_pipeline_deals;
CREATE POLICY "insert_crm_pipeline_deals" ON crm_pipeline_deals FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','crm_agent')));
DROP POLICY IF EXISTS "update_crm_pipeline_deals" ON crm_pipeline_deals;
CREATE POLICY "update_crm_pipeline_deals" ON crm_pipeline_deals FOR UPDATE TO authenticated USING (assigned_to = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','crm_agent'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_crm_pipeline_deals" ON crm_pipeline_deals;
CREATE POLICY "delete_crm_pipeline_deals" ON crm_pipeline_deals FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_crm_pipeline_deals_stage ON crm_pipeline_deals (stage_id);
CREATE INDEX IF NOT EXISTS idx_crm_pipeline_deals_assigned ON crm_pipeline_deals (assigned_to);
CREATE INDEX IF NOT EXISTS idx_crm_pipeline_deals_company ON crm_pipeline_deals (company_id);

CREATE TABLE IF NOT EXISTS crm_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  task_type text NOT NULL DEFAULT 'general' CHECK (task_type IN ('call','email','meeting','follow_up','demo','general','custom')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','in_progress','completed','cancelled')),
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('low','medium','high','urgent')),
  due_date timestamptz,
  completed_at timestamptz,
  assigned_to uuid NOT NULL DEFAULT auth.uid(),
  created_by uuid,
  lead_id uuid REFERENCES crm_leads(id) ON DELETE CASCADE,
  deal_id uuid REFERENCES crm_pipeline_deals(id) ON DELETE CASCADE,
  company_id uuid REFERENCES crm_companies(id) ON DELETE CASCADE,
  ticket_id uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE crm_tasks ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_crm_tasks" ON crm_tasks;
CREATE POLICY "select_crm_tasks" ON crm_tasks FOR SELECT TO authenticated USING (assigned_to = auth.uid() OR created_by = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','crm_agent')));
DROP POLICY IF EXISTS "insert_crm_tasks" ON crm_tasks;
CREATE POLICY "insert_crm_tasks" ON crm_tasks FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "update_crm_tasks" ON crm_tasks;
CREATE POLICY "update_crm_tasks" ON crm_tasks FOR UPDATE TO authenticated USING (assigned_to = auth.uid() OR created_by = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','crm_agent'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_crm_tasks" ON crm_tasks;
CREATE POLICY "delete_crm_tasks" ON crm_tasks FOR DELETE TO authenticated USING (assigned_to = auth.uid() OR created_by = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_crm_tasks_assigned ON crm_tasks (assigned_to);
CREATE INDEX IF NOT EXISTS idx_crm_tasks_status ON crm_tasks (status);
CREATE INDEX IF NOT EXISTS idx_crm_tasks_due ON crm_tasks (due_date);
CREATE INDEX IF NOT EXISTS idx_crm_tasks_lead ON crm_tasks (lead_id);
CREATE INDEX IF NOT EXISTS idx_crm_tasks_deal ON crm_tasks (deal_id);

CREATE TABLE IF NOT EXISTS crm_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content text NOT NULL,
  is_internal boolean NOT NULL DEFAULT true,
  author_id uuid NOT NULL DEFAULT auth.uid(),
  lead_id uuid REFERENCES crm_leads(id) ON DELETE CASCADE,
  deal_id uuid REFERENCES crm_pipeline_deals(id) ON DELETE CASCADE,
  company_id uuid REFERENCES crm_companies(id) ON DELETE CASCADE,
  ticket_id uuid,
  mentions text[] NOT NULL DEFAULT '{}',
  attachments jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE crm_notes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_crm_notes" ON crm_notes;
CREATE POLICY "select_crm_notes" ON crm_notes FOR SELECT TO authenticated USING (author_id = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','crm_agent')));
DROP POLICY IF EXISTS "insert_crm_notes" ON crm_notes;
CREATE POLICY "insert_crm_notes" ON crm_notes FOR INSERT TO authenticated WITH CHECK (auth.uid() = author_id);
DROP POLICY IF EXISTS "update_crm_notes" ON crm_notes;
CREATE POLICY "update_crm_notes" ON crm_notes FOR UPDATE TO authenticated USING (author_id = auth.uid()) WITH CHECK (author_id = auth.uid());
DROP POLICY IF EXISTS "delete_crm_notes" ON crm_notes;
CREATE POLICY "delete_crm_notes" ON crm_notes FOR DELETE TO authenticated USING (author_id = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_crm_notes_lead ON crm_notes (lead_id);
CREATE INDEX IF NOT EXISTS idx_crm_notes_deal ON crm_notes (deal_id);
CREATE INDEX IF NOT EXISTS idx_crm_notes_company ON crm_notes (company_id);

CREATE TABLE IF NOT EXISTS crm_meetings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  meeting_type text NOT NULL DEFAULT 'general' CHECK (meeting_type IN ('discovery','demo','negotiation','follow_up','standup','general')),
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','completed','cancelled','no_show')),
  start_time timestamptz NOT NULL,
  end_time timestamptz NOT NULL,
  location text,
  meeting_link text,
  assigned_to uuid NOT NULL DEFAULT auth.uid(),
  lead_id uuid REFERENCES crm_leads(id) ON DELETE CASCADE,
  deal_id uuid REFERENCES crm_pipeline_deals(id) ON DELETE CASCADE,
  company_id uuid REFERENCES crm_companies(id) ON DELETE CASCADE,
  attendees jsonb NOT NULL DEFAULT '[]'::jsonb,
  follow_up_task_id uuid,
  outcome text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE crm_meetings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_crm_meetings" ON crm_meetings;
CREATE POLICY "select_crm_meetings" ON crm_meetings FOR SELECT TO authenticated USING (assigned_to = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','crm_agent')));
DROP POLICY IF EXISTS "insert_crm_meetings" ON crm_meetings;
CREATE POLICY "insert_crm_meetings" ON crm_meetings FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "update_crm_meetings" ON crm_meetings;
CREATE POLICY "update_crm_meetings" ON crm_meetings FOR UPDATE TO authenticated USING (assigned_to = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','crm_agent'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_crm_meetings" ON crm_meetings;
CREATE POLICY "delete_crm_meetings" ON crm_meetings FOR DELETE TO authenticated USING (assigned_to = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_crm_meetings_assigned ON crm_meetings (assigned_to);
CREATE INDEX IF NOT EXISTS idx_crm_meetings_start ON crm_meetings (start_time);
CREATE INDEX IF NOT EXISTS idx_crm_meetings_lead ON crm_meetings (lead_id);
CREATE INDEX IF NOT EXISTS idx_crm_meetings_deal ON crm_meetings (deal_id);
