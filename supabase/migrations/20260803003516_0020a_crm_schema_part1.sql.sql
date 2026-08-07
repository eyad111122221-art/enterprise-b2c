/*
# CRM Platform Schema Part 1 — Lead Sources, Leads, Lead Notes, Lead Activities, Companies, Contact Persons
*/
CREATE TABLE IF NOT EXISTS crm_lead_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  name_ar text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE crm_lead_sources ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_crm_lead_sources" ON crm_lead_sources;
CREATE POLICY "select_crm_lead_sources" ON crm_lead_sources FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_crm_lead_sources" ON crm_lead_sources;
CREATE POLICY "insert_crm_lead_sources" ON crm_lead_sources FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "update_crm_lead_sources" ON crm_lead_sources;
CREATE POLICY "update_crm_lead_sources" ON crm_lead_sources FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "delete_crm_lead_sources" ON crm_lead_sources;
CREATE POLICY "delete_crm_lead_sources" ON crm_lead_sources FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));

CREATE TABLE IF NOT EXISTS crm_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name text NOT NULL,
  last_name text NOT NULL,
  email text,
  phone text,
  company_name text,
  source_id uuid REFERENCES crm_lead_sources(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','qualified','proposal','negotiation','won','lost','converted')),
  score int NOT NULL DEFAULT 0 CHECK (score >= 0 AND score <= 100),
  assigned_to uuid,
  estimated_value numeric(14,2) NOT NULL DEFAULT 0,
  expected_close_date date,
  converted_customer_id uuid,
  notes text,
  tags text[] NOT NULL DEFAULT '{}',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  last_activity_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE crm_leads ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_crm_leads" ON crm_leads;
CREATE POLICY "select_crm_leads" ON crm_leads FOR SELECT TO authenticated USING (assigned_to = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','crm_agent')));
DROP POLICY IF EXISTS "insert_crm_leads" ON crm_leads;
CREATE POLICY "insert_crm_leads" ON crm_leads FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','crm_agent','merchant','factory','dropshipper')));
DROP POLICY IF EXISTS "update_crm_leads" ON crm_leads;
CREATE POLICY "update_crm_leads" ON crm_leads FOR UPDATE TO authenticated USING (assigned_to = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','crm_agent'))) WITH CHECK (assigned_to = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','crm_agent')));
DROP POLICY IF EXISTS "delete_crm_leads" ON crm_leads;
CREATE POLICY "delete_crm_leads" ON crm_leads FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_crm_leads_status ON crm_leads (status);
CREATE INDEX IF NOT EXISTS idx_crm_leads_assigned ON crm_leads (assigned_to);
CREATE INDEX IF NOT EXISTS idx_crm_leads_source ON crm_leads (source_id);
CREATE INDEX IF NOT EXISTS idx_crm_leads_created ON crm_leads (created_at DESC);

CREATE TABLE IF NOT EXISTS crm_lead_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL REFERENCES crm_leads(id) ON DELETE CASCADE,
  author_id uuid NOT NULL DEFAULT auth.uid(),
  content text NOT NULL,
  is_internal boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE crm_lead_notes ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_crm_lead_notes" ON crm_lead_notes;
CREATE POLICY "select_crm_lead_notes" ON crm_lead_notes FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM crm_leads l WHERE l.id = crm_lead_notes.lead_id AND (l.assigned_to = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','crm_agent')))));
DROP POLICY IF EXISTS "insert_crm_lead_notes" ON crm_lead_notes;
CREATE POLICY "insert_crm_lead_notes" ON crm_lead_notes FOR INSERT TO authenticated WITH CHECK (auth.uid() = author_id);
DROP POLICY IF EXISTS "delete_crm_lead_notes" ON crm_lead_notes;
CREATE POLICY "delete_crm_lead_notes" ON crm_lead_notes FOR DELETE TO authenticated USING (author_id = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_crm_lead_notes_lead ON crm_lead_notes (lead_id, created_at DESC);

CREATE TABLE IF NOT EXISTS crm_lead_activities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL REFERENCES crm_leads(id) ON DELETE CASCADE,
  actor_id uuid,
  activity_type text NOT NULL CHECK (activity_type IN ('call','email','meeting','note','status_change','assignment','score_change','conversion','created','other')),
  description text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE crm_lead_activities ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_crm_lead_activities" ON crm_lead_activities;
CREATE POLICY "select_crm_lead_activities" ON crm_lead_activities FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM crm_leads l WHERE l.id = crm_lead_activities.lead_id AND (l.assigned_to = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','crm_agent')))));
DROP POLICY IF EXISTS "insert_crm_lead_activities" ON crm_lead_activities;
CREATE POLICY "insert_crm_lead_activities" ON crm_lead_activities FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "delete_crm_lead_activities" ON crm_lead_activities;
CREATE POLICY "delete_crm_lead_activities" ON crm_lead_activities FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_crm_lead_activities_lead ON crm_lead_activities (lead_id, created_at DESC);

CREATE TABLE IF NOT EXISTS crm_companies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_type text NOT NULL CHECK (company_type IN ('factory','merchant','dropshipper')),
  profile_id uuid,
  name text NOT NULL,
  industry text,
  website text,
  phone text,
  email text,
  address text,
  city text,
  country text,
  account_status text NOT NULL DEFAULT 'active' CHECK (account_status IN ('prospect','active','inactive','suspended','churned')),
  annual_revenue numeric(14,2) NOT NULL DEFAULT 0,
  employee_count int NOT NULL DEFAULT 0,
  tags text[] NOT NULL DEFAULT '{}',
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  assigned_to uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE crm_companies ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_crm_companies" ON crm_companies;
CREATE POLICY "select_crm_companies" ON crm_companies FOR SELECT TO authenticated USING (assigned_to = auth.uid() OR profile_id = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','crm_agent')));
DROP POLICY IF EXISTS "insert_crm_companies" ON crm_companies;
CREATE POLICY "insert_crm_companies" ON crm_companies FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','crm_agent')));
DROP POLICY IF EXISTS "update_crm_companies" ON crm_companies;
CREATE POLICY "update_crm_companies" ON crm_companies FOR UPDATE TO authenticated USING (assigned_to = auth.uid() OR profile_id = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','crm_agent'))) WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','crm_agent')));
DROP POLICY IF EXISTS "delete_crm_companies" ON crm_companies;
CREATE POLICY "delete_crm_companies" ON crm_companies FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_crm_companies_type ON crm_companies (company_type);
CREATE INDEX IF NOT EXISTS idx_crm_companies_status ON crm_companies (account_status);
CREATE INDEX IF NOT EXISTS idx_crm_companies_assigned ON crm_companies (assigned_to);

CREATE TABLE IF NOT EXISTS crm_contact_persons (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  company_id uuid NOT NULL REFERENCES crm_companies(id) ON DELETE CASCADE,
  first_name text NOT NULL,
  last_name text NOT NULL,
  title text,
  email text,
  phone text,
  is_primary boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE crm_contact_persons ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_crm_contact_persons" ON crm_contact_persons;
CREATE POLICY "select_crm_contact_persons" ON crm_contact_persons FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM crm_companies c WHERE c.id = crm_contact_persons.company_id AND (c.assigned_to = auth.uid() OR c.profile_id = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','crm_agent')))));
DROP POLICY IF EXISTS "insert_crm_contact_persons" ON crm_contact_persons;
CREATE POLICY "insert_crm_contact_persons" ON crm_contact_persons FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM crm_companies c WHERE c.id = crm_contact_persons.company_id AND (c.assigned_to = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','crm_agent')))));
DROP POLICY IF EXISTS "update_crm_contact_persons" ON crm_contact_persons;
CREATE POLICY "update_crm_contact_persons" ON crm_contact_persons FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM crm_companies c WHERE c.id = crm_contact_persons.company_id AND (c.assigned_to = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','crm_agent'))))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_crm_contact_persons" ON crm_contact_persons;
CREATE POLICY "delete_crm_contact_persons" ON crm_contact_persons FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM crm_companies c WHERE c.id = crm_contact_persons.company_id AND (c.assigned_to = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin','crm_agent')))));
CREATE INDEX IF NOT EXISTS idx_crm_contact_persons_company ON crm_contact_persons (company_id);
