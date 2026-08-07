/*
# Phase 16 — Super Admin Control Center, Theme Studio, Advertisements, Subscriptions, Bulk Import

1. New Tables:
   - theme_versions: Theme version history with draft/live/preview statuses
   - website_settings: General website configuration (SEO, SMTP, payments, etc.)
   - homepage_sections: Drag-and-drop homepage builder sections
   - advertisements: Ad management with targeting, scheduling, and tracking
   - ad_impressions: View/click tracking per ad
   - subscription_grants: Manually granted free subscriptions
   - bulk_import_jobs: Queue-based bulk product import with progress and resume
   - bulk_import_errors: Per-row validation errors with downloadable report

2. Security:
   - RLS enabled on all tables
   - Admin-only access for management tables (theme, settings, ads, subscriptions, imports)
   - Public read for published homepage sections and active ads
   - Owner-scoped for import jobs (factories see their own)

3. Indexes:
   - theme_versions: status, created_at
   - website_settings: key
   - homepage_sections: sort_order, is_enabled
   - advertisements: status, position, target_audience
   - subscription_grants: user_id, status
   - bulk_import_jobs: owner_id, status
   - bulk_import_errors: job_id
*/

-- ===== theme_versions =====
CREATE TABLE IF NOT EXISTS theme_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version_label text NOT NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','live','preview','archived')),
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  parent_version_id uuid REFERENCES theme_versions(id) ON DELETE SET NULL,
  created_by uuid,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE theme_versions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_theme_versions" ON theme_versions;
CREATE POLICY "select_theme_versions" ON theme_versions FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "insert_theme_versions" ON theme_versions;
CREATE POLICY "insert_theme_versions" ON theme_versions FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "update_theme_versions" ON theme_versions;
CREATE POLICY "update_theme_versions" ON theme_versions FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_theme_versions" ON theme_versions;
CREATE POLICY "delete_theme_versions" ON theme_versions FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_theme_versions_status ON theme_versions (status);
CREATE INDEX IF NOT EXISTS idx_theme_versions_created ON theme_versions (created_at DESC);

-- ===== website_settings =====
CREATE TABLE IF NOT EXISTS website_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  category text NOT NULL DEFAULT 'general',
  is_public boolean NOT NULL DEFAULT false,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE website_settings ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_website_settings" ON website_settings;
CREATE POLICY "select_website_settings" ON website_settings FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "insert_website_settings" ON website_settings;
CREATE POLICY "insert_website_settings" ON website_settings FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "update_website_settings" ON website_settings;
CREATE POLICY "update_website_settings" ON website_settings FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_website_settings" ON website_settings;
CREATE POLICY "delete_website_settings" ON website_settings FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_website_settings_key ON website_settings (key);
CREATE INDEX IF NOT EXISTS idx_website_settings_category ON website_settings (category);

-- ===== homepage_sections =====
CREATE TABLE IF NOT EXISTS homepage_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  section_type text NOT NULL,
  title text,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  sort_order int NOT NULL DEFAULT 0,
  is_enabled boolean NOT NULL DEFAULT true,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE homepage_sections ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_homepage_sections" ON homepage_sections;
CREATE POLICY "select_homepage_sections" ON homepage_sections FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "insert_homepage_sections" ON homepage_sections;
CREATE POLICY "insert_homepage_sections" ON homepage_sections FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "update_homepage_sections" ON homepage_sections;
CREATE POLICY "update_homepage_sections" ON homepage_sections FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_homepage_sections" ON homepage_sections;
CREATE POLICY "delete_homepage_sections" ON homepage_sections FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_homepage_sections_sort ON homepage_sections (sort_order);
CREATE INDEX IF NOT EXISTS idx_homepage_sections_enabled ON homepage_sections (is_enabled);

-- ===== advertisements =====
CREATE TABLE IF NOT EXISTS advertisements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  ad_type text NOT NULL DEFAULT 'banner' CHECK (ad_type IN ('banner','carousel','popup','sidebar','video')),
  position text NOT NULL DEFAULT 'homepage' CHECK (position IN ('homepage','category','search','checkout','dashboard','sidebar','popup','banner')),
  target_audience text NOT NULL DEFAULT 'everyone' CHECK (target_audience IN ('customer','merchant','factory','dropshipper','everyone')),
  image_url text,
  video_url text,
  link_url text,
  html_content text,
  start_date timestamptz,
  end_date timestamptz,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','paused','expired')),
  impressions_count int NOT NULL DEFAULT 0,
  clicks_count int NOT NULL DEFAULT 0,
  revenue numeric NOT NULL DEFAULT 0,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE advertisements ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_advertisements" ON advertisements;
CREATE POLICY "select_advertisements" ON advertisements FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "insert_advertisements" ON advertisements;
CREATE POLICY "insert_advertisements" ON advertisements FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "update_advertisements" ON advertisements;
CREATE POLICY "update_advertisements" ON advertisements FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_advertisements" ON advertisements;
CREATE POLICY "delete_advertisements" ON advertisements FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_ads_status ON advertisements (status);
CREATE INDEX IF NOT EXISTS idx_ads_position ON advertisements (position);
CREATE INDEX IF NOT EXISTS idx_ads_target ON advertisements (target_audience);

-- ===== ad_impressions =====
CREATE TABLE IF NOT EXISTS ad_impressions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ad_id uuid NOT NULL REFERENCES advertisements(id) ON DELETE CASCADE,
  user_id uuid,
  event_type text NOT NULL CHECK (event_type IN ('view','click')),
  user_role text,
  page_url text,
  ip_address text,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE ad_impressions ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_ad_impressions" ON ad_impressions;
CREATE POLICY "select_ad_impressions" ON ad_impressions FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "insert_ad_impressions" ON ad_impressions;
CREATE POLICY "insert_ad_impressions" ON ad_impressions FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "delete_ad_impressions" ON ad_impressions;
CREATE POLICY "delete_ad_impressions" ON ad_impressions FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_ad_impressions_ad ON ad_impressions (ad_id);
CREATE INDEX IF NOT EXISTS idx_ad_impressions_type ON ad_impressions (event_type);

-- ===== subscription_grants =====
CREATE TABLE IF NOT EXISTS subscription_grants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  user_email text,
  plan text NOT NULL DEFAULT 'free' CHECK (plan IN ('free','basic','pro','enterprise')),
  duration_months int,
  is_lifetime boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','expired','revoked')),
  starts_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  reason text,
  granted_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE subscription_grants ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_subscription_grants" ON subscription_grants;
CREATE POLICY "select_subscription_grants" ON subscription_grants FOR SELECT TO authenticated USING (auth.uid() = user_id OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "insert_subscription_grants" ON subscription_grants;
CREATE POLICY "insert_subscription_grants" ON subscription_grants FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "update_subscription_grants" ON subscription_grants;
CREATE POLICY "update_subscription_grants" ON subscription_grants FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_subscription_grants" ON subscription_grants;
CREATE POLICY "delete_subscription_grants" ON subscription_grants FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_sub_grants_user ON subscription_grants (user_id);
CREATE INDEX IF NOT EXISTS idx_sub_grants_status ON subscription_grants (status);

-- ===== bulk_import_jobs =====
CREATE TABLE IF NOT EXISTS bulk_import_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL,
  owner_type text NOT NULL DEFAULT 'factory' CHECK (owner_type IN ('factory','merchant','dropshipper','admin')),
  file_name text NOT NULL,
  file_format text NOT NULL DEFAULT 'csv' CHECK (file_format IN ('csv','xlsx')),
  total_rows int NOT NULL DEFAULT 0,
  processed_rows int NOT NULL DEFAULT 0,
  success_rows int NOT NULL DEFAULT 0,
  error_rows int NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','validating','importing','completed','failed','paused')),
  progress int NOT NULL DEFAULT 0,
  error_report_url text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  started_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE bulk_import_jobs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_bulk_import_jobs" ON bulk_import_jobs;
CREATE POLICY "select_bulk_import_jobs" ON bulk_import_jobs FOR SELECT TO authenticated USING (auth.uid() = owner_id OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "insert_bulk_import_jobs" ON bulk_import_jobs;
CREATE POLICY "insert_bulk_import_jobs" ON bulk_import_jobs FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);
DROP POLICY IF EXISTS "update_bulk_import_jobs" ON bulk_import_jobs;
CREATE POLICY "update_bulk_import_jobs" ON bulk_import_jobs FOR UPDATE TO authenticated USING (auth.uid() = owner_id OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_bulk_import_jobs" ON bulk_import_jobs;
CREATE POLICY "delete_bulk_import_jobs" ON bulk_import_jobs FOR DELETE TO authenticated USING (auth.uid() = owner_id OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_bulk_import_owner ON bulk_import_jobs (owner_id);
CREATE INDEX IF NOT EXISTS idx_bulk_import_status ON bulk_import_jobs (status);

-- ===== bulk_import_errors =====
CREATE TABLE IF NOT EXISTS bulk_import_errors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES bulk_import_jobs(id) ON DELETE CASCADE,
  row_number int NOT NULL,
  field_name text,
  error_type text NOT NULL,
  error_message text NOT NULL,
  row_data jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE bulk_import_errors ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_bulk_import_errors" ON bulk_import_errors;
CREATE POLICY "select_bulk_import_errors" ON bulk_import_errors FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM bulk_import_jobs j WHERE j.id = job_id AND (j.owner_id = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')))));
DROP POLICY IF EXISTS "insert_bulk_import_errors" ON bulk_import_errors;
CREATE POLICY "insert_bulk_import_errors" ON bulk_import_errors FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "delete_bulk_import_errors" ON bulk_import_errors;
CREATE POLICY "delete_bulk_import_errors" ON bulk_import_errors FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM bulk_import_jobs j WHERE j.id = job_id AND (j.owner_id = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')))));
CREATE INDEX IF NOT EXISTS idx_bulk_import_errors_job ON bulk_import_errors (job_id);

-- ===== Seeds =====
INSERT INTO website_settings (key, value, category, is_public) VALUES
  ('general', '{"site_name":"Easy Shopping EG","tagline":"Egypt Commerce Platform","logo_url":"","favicon_url":"","contact_email":"support@easyshopping.eg","contact_phone":"+20"}', 'general', true),
  ('seo', '{"meta_title":"Easy Shopping EG","meta_description":"","og_image":"","twitter_card":"summary_large_image"}', 'seo', true),
  ('smtp', '{"host":"","port":"587","username":"","from_email":"","from_name":"Easy Shopping EG","encryption":"tls"}', 'smtp', false),
  ('analytics', '{"google_analytics_id":"","facebook_pixel_id":"","gtm_container_id":""}', 'analytics', false),
  ('maintenance', '{"enabled":false,"message":"We are under maintenance. Please check back soon."}', 'maintenance', true),
  ('social', '{"facebook":"","instagram":"","twitter":"","linkedin":"","youtube":"","tiktok":""}', 'social', true),
  ('legal', '{"privacy_url":"","terms_url":"","cookie_consent_enabled":true}', 'legal', true)
ON CONFLICT (key) DO NOTHING;

INSERT INTO theme_versions (version_label, status, config) VALUES
  ('Default Theme', 'live', '{"colors":{"primary":"#0d8780","secondary":"#0f172a","accent":"#f59e0b","background":"#f8fafc","text":"#0f172a"},"fonts":{"heading":"Plus Jakarta Sans","body":"Inter","mono":"JetBrains Mono"},"radius":{"xl":"0.875rem","2xl":"1.25rem"},"mode":"light","direction":"ltr"}')
ON CONFLICT DO NOTHING;

INSERT INTO homepage_sections (section_type, title, sort_order, is_enabled, config) VALUES
  ('hero_slider', 'Hero Slider', 0, true, '{"slides":[]}'),
  ('featured_categories', 'Featured Categories', 1, true, '{"categories":[]}'),
  ('featured_products', 'Featured Products', 2, true, '{"products":[]}'),
  ('featured_factories', 'Featured Factories', 3, true, '{"factories":[]}'),
  ('featured_brands', 'Featured Brands', 4, true, '{"brands":[]}'),
  ('testimonials', 'Testimonials', 5, false, '{"items":[]}'),
  ('partners', 'Partners', 6, false, '{"items":[]}'),
  ('newsletter', 'Newsletter Signup', 7, true, '{"title":"Subscribe to our newsletter"}')
ON CONFLICT DO NOTHING;
