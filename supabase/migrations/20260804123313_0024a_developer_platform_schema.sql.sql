/*
# Developer Platform Schema — API Keys, OAuth Apps, Tokens, Webhooks, API Logs, Rate Limits
# Using dev_ prefix for all new tables to avoid collisions with existing tables
*/

-- ===== dev_api_keys =====
CREATE TABLE IF NOT EXISTS dev_api_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  key_prefix text NOT NULL,
  key_hash text NOT NULL UNIQUE,
  owner_id uuid NOT NULL,
  owner_type text NOT NULL DEFAULT 'personal' CHECK (owner_type IN ('personal','organization')),
  organization_id uuid,
  scopes text[] NOT NULL DEFAULT '{}'::text[],
  ip_restrictions text[] NOT NULL DEFAULT '{}'::text[],
  expires_at timestamptz,
  last_used_at timestamptz,
  last_used_ip text,
  is_active boolean NOT NULL DEFAULT true,
  revoked_at timestamptz,
  revoked_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE dev_api_keys ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_dev_api_keys" ON dev_api_keys;
CREATE POLICY "select_dev_api_keys" ON dev_api_keys FOR SELECT TO authenticated USING (auth.uid() = owner_id OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "insert_dev_api_keys" ON dev_api_keys;
CREATE POLICY "insert_dev_api_keys" ON dev_api_keys FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);
DROP POLICY IF EXISTS "update_dev_api_keys" ON dev_api_keys;
CREATE POLICY "update_dev_api_keys" ON dev_api_keys FOR UPDATE TO authenticated USING (auth.uid() = owner_id OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_dev_api_keys" ON dev_api_keys;
CREATE POLICY "delete_dev_api_keys" ON dev_api_keys FOR DELETE TO authenticated USING (auth.uid() = owner_id OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_dev_api_keys_hash ON dev_api_keys (key_hash);
CREATE INDEX IF NOT EXISTS idx_dev_api_keys_owner ON dev_api_keys (owner_id);
CREATE INDEX IF NOT EXISTS idx_dev_api_keys_active ON dev_api_keys (is_active);

-- ===== dev_oauth_applications =====
CREATE TABLE IF NOT EXISTS dev_oauth_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  client_id text NOT NULL UNIQUE,
  client_secret_hash text NOT NULL,
  redirect_uris text[] NOT NULL DEFAULT '{}'::text[],
  scopes text[] NOT NULL DEFAULT '{}'::text[],
  owner_id uuid NOT NULL,
  is_confidential boolean NOT NULL DEFAULT true,
  pkce_required boolean NOT NULL DEFAULT false,
  is_active boolean NOT NULL DEFAULT true,
  logo_url text,
  website_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE dev_oauth_applications ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_dev_oauth_apps" ON dev_oauth_applications;
CREATE POLICY "select_dev_oauth_apps" ON dev_oauth_applications FOR SELECT TO authenticated USING (auth.uid() = owner_id OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "insert_dev_oauth_apps" ON dev_oauth_applications;
CREATE POLICY "insert_dev_oauth_apps" ON dev_oauth_applications FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);
DROP POLICY IF EXISTS "update_dev_oauth_apps" ON dev_oauth_applications;
CREATE POLICY "update_dev_oauth_apps" ON dev_oauth_applications FOR UPDATE TO authenticated USING (auth.uid() = owner_id OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_dev_oauth_apps" ON dev_oauth_applications;
CREATE POLICY "delete_dev_oauth_apps" ON dev_oauth_applications FOR DELETE TO authenticated USING (auth.uid() = owner_id OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_dev_oauth_apps_client_id ON dev_oauth_applications (client_id);
CREATE INDEX IF NOT EXISTS idx_dev_oauth_apps_owner ON dev_oauth_applications (owner_id);

-- ===== dev_oauth_tokens =====
CREATE TABLE IF NOT EXISTS dev_oauth_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash text NOT NULL UNIQUE,
  app_id uuid REFERENCES dev_oauth_applications(id) ON DELETE CASCADE,
  user_id uuid NOT NULL,
  scopes text[] NOT NULL DEFAULT '{}'::text[],
  refresh_token_hash text,
  expires_at timestamptz NOT NULL,
  refresh_expires_at timestamptz,
  is_revoked boolean NOT NULL DEFAULT false,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE dev_oauth_tokens ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_dev_oauth_tokens" ON dev_oauth_tokens;
CREATE POLICY "select_dev_oauth_tokens" ON dev_oauth_tokens FOR SELECT TO authenticated USING (auth.uid() = user_id OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "insert_dev_oauth_tokens" ON dev_oauth_tokens;
CREATE POLICY "insert_dev_oauth_tokens" ON dev_oauth_tokens FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "update_dev_oauth_tokens" ON dev_oauth_tokens;
CREATE POLICY "update_dev_oauth_tokens" ON dev_oauth_tokens FOR UPDATE TO authenticated USING (auth.uid() = user_id OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_dev_oauth_tokens" ON dev_oauth_tokens;
CREATE POLICY "delete_dev_oauth_tokens" ON dev_oauth_tokens FOR DELETE TO authenticated USING (auth.uid() = user_id OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_dev_oauth_tokens_hash ON dev_oauth_tokens (token_hash);
CREATE INDEX IF NOT EXISTS idx_dev_oauth_tokens_user ON dev_oauth_tokens (user_id);

-- ===== dev_webhook_endpoints =====
CREATE TABLE IF NOT EXISTS dev_webhook_endpoints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  url text NOT NULL,
  signing_secret text NOT NULL,
  owner_id uuid NOT NULL,
  event_types text[] NOT NULL DEFAULT '{}'::text[],
  is_active boolean NOT NULL DEFAULT true,
  retry_policy jsonb NOT NULL DEFAULT '{"max_retries": 3, "backoff_seconds": [30, 120, 600]}'::jsonb,
  last_triggered_at timestamptz,
  last_status text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE dev_webhook_endpoints ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_dev_webhook_endpoints" ON dev_webhook_endpoints;
CREATE POLICY "select_dev_webhook_endpoints" ON dev_webhook_endpoints FOR SELECT TO authenticated USING (auth.uid() = owner_id OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "insert_dev_webhook_endpoints" ON dev_webhook_endpoints;
CREATE POLICY "insert_dev_webhook_endpoints" ON dev_webhook_endpoints FOR INSERT TO authenticated WITH CHECK (auth.uid() = owner_id);
DROP POLICY IF EXISTS "update_dev_webhook_endpoints" ON dev_webhook_endpoints;
CREATE POLICY "update_dev_webhook_endpoints" ON dev_webhook_endpoints FOR UPDATE TO authenticated USING (auth.uid() = owner_id OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_dev_webhook_endpoints" ON dev_webhook_endpoints;
CREATE POLICY "delete_dev_webhook_endpoints" ON dev_webhook_endpoints FOR DELETE TO authenticated USING (auth.uid() = owner_id OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_dev_webhook_endpoints_owner ON dev_webhook_endpoints (owner_id);
CREATE INDEX IF NOT EXISTS idx_dev_webhook_endpoints_active ON dev_webhook_endpoints (is_active);

-- ===== dev_webhook_deliveries =====
CREATE TABLE IF NOT EXISTS dev_webhook_deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  endpoint_id uuid NOT NULL REFERENCES dev_webhook_endpoints(id) ON DELETE CASCADE,
  event_type text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  request_headers jsonb NOT NULL DEFAULT '{}'::jsonb,
  response_status int,
  response_body text,
  attempt int NOT NULL DEFAULT 1,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','delivered','failed','retrying','replayed')),
  latency_ms int,
  next_retry_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE dev_webhook_deliveries ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_dev_webhook_deliveries" ON dev_webhook_deliveries;
CREATE POLICY "select_dev_webhook_deliveries" ON dev_webhook_deliveries FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM dev_webhook_endpoints e WHERE e.id = endpoint_id AND (e.owner_id = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')))));
DROP POLICY IF EXISTS "insert_dev_webhook_deliveries" ON dev_webhook_deliveries;
CREATE POLICY "insert_dev_webhook_deliveries" ON dev_webhook_deliveries FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "update_dev_webhook_deliveries" ON dev_webhook_deliveries;
CREATE POLICY "update_dev_webhook_deliveries" ON dev_webhook_deliveries FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_dev_webhook_deliveries" ON dev_webhook_deliveries;
CREATE POLICY "delete_dev_webhook_deliveries" ON dev_webhook_deliveries FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM dev_webhook_endpoints e WHERE e.id = endpoint_id AND (e.owner_id = auth.uid() OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')))));
CREATE INDEX IF NOT EXISTS idx_dev_webhook_deliveries_endpoint ON dev_webhook_deliveries (endpoint_id);
CREATE INDEX IF NOT EXISTS idx_dev_webhook_deliveries_status ON dev_webhook_deliveries (status);
CREATE INDEX IF NOT EXISTS idx_dev_webhook_deliveries_created ON dev_webhook_deliveries (created_at DESC);

-- ===== dev_api_logs =====
CREATE TABLE IF NOT EXISTS dev_api_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  api_key_id uuid,
  oauth_app_id uuid,
  user_id uuid,
  method text NOT NULL,
  path text NOT NULL,
  status_code int NOT NULL,
  response_time_ms int NOT NULL DEFAULT 0,
  request_ip text,
  request_body jsonb,
  response_body jsonb,
  error_message text,
  user_agent text,
  api_version text NOT NULL DEFAULT 'v1',
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE dev_api_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_dev_api_logs" ON dev_api_logs;
CREATE POLICY "select_dev_api_logs" ON dev_api_logs FOR SELECT TO authenticated USING (auth.uid() = user_id OR EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "insert_dev_api_logs" ON dev_api_logs;
CREATE POLICY "insert_dev_api_logs" ON dev_api_logs FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "delete_dev_api_logs" ON dev_api_logs;
CREATE POLICY "delete_dev_api_logs" ON dev_api_logs FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_dev_api_logs_api_key ON dev_api_logs (api_key_id);
CREATE INDEX IF NOT EXISTS idx_dev_api_logs_user ON dev_api_logs (user_id);
CREATE INDEX IF NOT EXISTS idx_dev_api_logs_status ON dev_api_logs (status_code);
CREATE INDEX IF NOT EXISTS idx_dev_api_logs_created ON dev_api_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_dev_api_logs_path ON dev_api_logs (path);

-- ===== dev_rate_limits =====
CREATE TABLE IF NOT EXISTS dev_rate_limits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  identifier text NOT NULL UNIQUE,
  identifier_type text NOT NULL CHECK (identifier_type IN ('api_key','organization','ip','user')),
  requests_per_minute int NOT NULL DEFAULT 60,
  requests_per_hour int NOT NULL DEFAULT 1000,
  requests_per_day int NOT NULL DEFAULT 10000,
  burst_limit int NOT NULL DEFAULT 10,
  current_minute_count int NOT NULL DEFAULT 0,
  current_hour_count int NOT NULL DEFAULT 0,
  current_day_count int NOT NULL DEFAULT 0,
  last_request_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE dev_rate_limits ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "select_dev_rate_limits" ON dev_rate_limits;
CREATE POLICY "select_dev_rate_limits" ON dev_rate_limits FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "insert_dev_rate_limits" ON dev_rate_limits;
CREATE POLICY "insert_dev_rate_limits" ON dev_rate_limits FOR INSERT TO authenticated WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
DROP POLICY IF EXISTS "update_dev_rate_limits" ON dev_rate_limits;
CREATE POLICY "update_dev_rate_limits" ON dev_rate_limits FOR UPDATE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin'))) WITH CHECK (true);
DROP POLICY IF EXISTS "delete_dev_rate_limits" ON dev_rate_limits;
CREATE POLICY "delete_dev_rate_limits" ON dev_rate_limits FOR DELETE TO authenticated USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role IN ('admin','super_admin')));
CREATE INDEX IF NOT EXISTS idx_dev_rate_limits_identifier ON dev_rate_limits (identifier);

-- ===== Seeds =====
INSERT INTO feature_flags (key, label, description, is_enabled, rollout_percentage, target_roles) VALUES
  ('dev_platform', 'Developer Platform', 'Enable public API and developer portal', true, 100, '{}'),
  ('dev_api_keys', 'API Keys', 'Enable API key management', true, 100, '{}'),
  ('dev_oauth', 'OAuth Applications', 'Enable OAuth 2.0 applications', true, 100, '{}'),
  ('dev_webhooks', 'Webhooks', 'Enable webhook endpoint management', true, 100, '{}'),
  ('dev_api_docs', 'API Documentation', 'Enable OpenAPI documentation', true, 100, '{}'),
  ('dev_sdk', 'SDK Generation', 'Enable SDK downloads', true, 100, '{}'),
  ('dev_rate_limiting', 'API Rate Limiting', 'Enable rate limiting controls', true, 100, '{}'),
  ('dev_api_logs', 'API Logs', 'Enable API request logging', true, 100, '{}'),
  ('dev_monitoring', 'API Monitoring', 'Enable live API monitoring', true, 100, '{}')
ON CONFLICT DO NOTHING;

INSERT INTO dev_rate_limits (identifier, identifier_type, requests_per_minute, requests_per_hour, requests_per_day, burst_limit) VALUES
  ('default_api_key', 'api_key', 60, 1000, 10000, 10),
  ('default_organization', 'organization', 200, 5000, 50000, 20),
  ('default_ip', 'ip', 30, 500, 5000, 5),
  ('default_user', 'user', 100, 2000, 20000, 15)
ON CONFLICT DO NOTHING;
