/*
# Phase 8 — Enterprise Infrastructure

Adds 14 new tables: notifications, email_queue, activity_feed, files,
background_jobs, scheduled_tasks, global_settings, feature_flags,
system_health_checks, error_logs, performance_metrics, api_rate_limits,
security_events, backup_snapshots. Plus the is_admin() helper function,
seeds for feature flags, global settings, and scheduled tasks.
All tables have RLS with admin-only or ownership-scoped policies.
*/

-- Helper function: check if current user is admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role IN ('admin', 'super_admin')
  );
$$;

-- ========== notifications ==========
CREATE TABLE IF NOT EXISTS public.notifications (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title      text NOT NULL,
  body       text,
  type       text NOT NULL DEFAULT 'info' CHECK (type IN ('order','system','message','approval','shipment','payment','security','info')),
  link       text,
  is_read    boolean NOT NULL DEFAULT false,
  metadata   jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

-- ========== email_queue ==========
CREATE TABLE IF NOT EXISTS public.email_queue (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  to_address   text NOT NULL,
  subject      text NOT NULL,
  body_html    text NOT NULL,
  body_text    text,
  status       text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','sent','failed','cancelled')),
  attempts     integer NOT NULL DEFAULT 0,
  last_error   text,
  sent_at      timestamptz,
  scheduled_at timestamptz NOT NULL DEFAULT now(),
  metadata     jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.email_queue ENABLE ROW LEVEL SECURITY;

-- ========== activity_feed ==========
CREATE TABLE IF NOT EXISTS public.activity_feed (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id    uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  actor_role  text,
  action      text NOT NULL,
  entity_type text,
  entity_id   uuid,
  description text NOT NULL,
  metadata    jsonb NOT NULL DEFAULT '{}'::jsonb,
  country_id  uuid REFERENCES public.countries(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.activity_feed ENABLE ROW LEVEL SECURITY;

-- ========== files ==========
CREATE TABLE IF NOT EXISTS public.files (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id     uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  name         text NOT NULL,
  storage_path text NOT NULL,
  mime_type    text NOT NULL,
  size_bytes   bigint NOT NULL DEFAULT 0,
  category     text NOT NULL DEFAULT 'document' CHECK (category IN ('document','image','video','audio','archive','other')),
  entity_type  text,
  entity_id    uuid,
  is_public    boolean NOT NULL DEFAULT false,
  tags         text[] NOT NULL DEFAULT '{}'::text[],
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.files ENABLE ROW LEVEL SECURITY;

-- ========== background_jobs ==========
CREATE TABLE IF NOT EXISTS public.background_jobs (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_type      text NOT NULL CHECK (job_type IN ('email','invoice','report','cleanup','export','notification','custom')),
  status        text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued','running','completed','failed','cancelled')),
  payload       jsonb NOT NULL DEFAULT '{}'::jsonb,
  priority      integer NOT NULL DEFAULT 0,
  attempts      integer NOT NULL DEFAULT 0,
  max_attempts  integer NOT NULL DEFAULT 3,
  last_error    text,
  scheduled_at  timestamptz NOT NULL DEFAULT now(),
  started_at    timestamptz,
  completed_at  timestamptz,
  created_by    uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.background_jobs ENABLE ROW LEVEL SECURITY;

-- ========== scheduled_tasks ==========
CREATE TABLE IF NOT EXISTS public.scheduled_tasks (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name            text NOT NULL,
  description     text,
  task_type       text NOT NULL CHECK (task_type IN ('cleanup','report','backup','health_check','custom')),
  cron_expression text NOT NULL,
  is_enabled      boolean NOT NULL DEFAULT true,
  last_run_at     timestamptz,
  next_run_at     timestamptz,
  last_status     text CHECK (last_status IS NULL OR last_status IN ('success','failed','running')),
  last_error      text,
  config          jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_by      uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.scheduled_tasks ENABLE ROW LEVEL SECURITY;

-- ========== global_settings ==========
CREATE TABLE IF NOT EXISTS public.global_settings (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key         text NOT NULL UNIQUE,
  value       jsonb NOT NULL DEFAULT '{}'::jsonb,
  category    text NOT NULL DEFAULT 'general' CHECK (category IN ('general','security','performance','email','features','integrations')),
  description text,
  is_public   boolean NOT NULL DEFAULT false,
  updated_by  uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.global_settings ENABLE ROW LEVEL SECURITY;

-- ========== feature_flags ==========
CREATE TABLE IF NOT EXISTS public.feature_flags (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key               text NOT NULL UNIQUE,
  label             text NOT NULL,
  description       text,
  is_enabled        boolean NOT NULL DEFAULT false,
  rollout_percentage integer NOT NULL DEFAULT 0 CHECK (rollout_percentage BETWEEN 0 AND 100),
  target_roles      text[] NOT NULL DEFAULT '{}'::text[],
  metadata          jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by        uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.feature_flags ENABLE ROW LEVEL SECURITY;

-- ========== system_health_checks ==========
CREATE TABLE IF NOT EXISTS public.system_health_checks (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  service         text NOT NULL CHECK (service IN ('database','storage','auth','edge_functions','realtime')),
  status          text NOT NULL DEFAULT 'unknown' CHECK (status IN ('healthy','degraded','down','unknown')),
  response_time_ms integer,
  error_message   text,
  metadata        jsonb NOT NULL DEFAULT '{}'::jsonb,
  checked_at      timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.system_health_checks ENABLE ROW LEVEL SECURITY;

-- ========== error_logs ==========
CREATE TABLE IF NOT EXISTS public.error_logs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  level       text NOT NULL DEFAULT 'error' CHECK (level IN ('error','warning','critical')),
  message     text NOT NULL,
  stack_trace text,
  source      text,
  user_id     uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  url         text,
  user_agent  text,
  metadata    jsonb NOT NULL DEFAULT '{}'::jsonb,
  resolved    boolean NOT NULL DEFAULT false,
  resolved_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  resolved_at timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.error_logs ENABLE ROW LEVEL SECURITY;

-- ========== performance_metrics ==========
CREATE TABLE IF NOT EXISTS public.performance_metrics (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  metric_name  text NOT NULL,
  metric_value numeric NOT NULL,
  unit         text,
  user_id      uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  url          text,
  metadata     jsonb NOT NULL DEFAULT '{}'::jsonb,
  recorded_at  timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.performance_metrics ENABLE ROW LEVEL SECURITY;

-- ========== api_rate_limits ==========
CREATE TABLE IF NOT EXISTS public.api_rate_limits (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  identifier    text NOT NULL,
  endpoint      text NOT NULL,
  request_count integer NOT NULL DEFAULT 1,
  window_start  timestamptz NOT NULL DEFAULT now(),
  window_end    timestamptz NOT NULL DEFAULT now(),
  is_blocked    boolean NOT NULL DEFAULT false,
  blocked_until timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.api_rate_limits ENABLE ROW LEVEL SECURITY;

-- ========== security_events ==========
CREATE TABLE IF NOT EXISTS public.security_events (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_type  text NOT NULL CHECK (event_type IN ('login_success','login_failed','logout','password_change','role_change','suspicious_activity','rls_violation')),
  user_id     uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ip_address  text,
  user_agent  text,
  severity    text NOT NULL DEFAULT 'info' CHECK (severity IN ('info','warning','critical')),
  description text NOT NULL,
  metadata    jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at  timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.security_events ENABLE ROW LEVEL SECURITY;

-- ========== backup_snapshots ==========
CREATE TABLE IF NOT EXISTS public.backup_snapshots (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  backup_type      text NOT NULL DEFAULT 'manual' CHECK (backup_type IN ('manual','scheduled')),
  status           text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','in_progress','completed','failed')),
  table_count      integer,
  total_size_bytes bigint,
  storage_path     text,
  triggered_by     uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  error_message    text,
  started_at       timestamptz,
  completed_at     timestamptz,
  created_at       timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.backup_snapshots ENABLE ROW LEVEL SECURITY;

-- ========== Indexes ==========
CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications(user_id, is_read);
CREATE INDEX IF NOT EXISTS idx_email_queue_status ON public.email_queue(status, scheduled_at);
CREATE INDEX IF NOT EXISTS idx_activity_feed_actor ON public.activity_feed(actor_id);
CREATE INDEX IF NOT EXISTS idx_activity_feed_entity ON public.activity_feed(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_activity_feed_created ON public.activity_feed(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_files_owner ON public.files(owner_id);
CREATE INDEX IF NOT EXISTS idx_files_entity ON public.files(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_background_jobs_status ON public.background_jobs(status, scheduled_at);
CREATE INDEX IF NOT EXISTS idx_scheduled_tasks_enabled ON public.scheduled_tasks(is_enabled, next_run_at);
CREATE INDEX IF NOT EXISTS idx_feature_flags_key ON public.feature_flags(key);
CREATE INDEX IF NOT EXISTS idx_error_logs_level_resolved ON public.error_logs(level, resolved);
CREATE INDEX IF NOT EXISTS idx_error_logs_created ON public.error_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_performance_metrics_name ON public.performance_metrics(metric_name, recorded_at DESC);
CREATE INDEX IF NOT EXISTS idx_security_events_type ON public.security_events(event_type, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_backup_snapshots_status ON public.backup_snapshots(status);

-- ========== RLS: notifications ==========
DROP POLICY IF EXISTS "notifications_select_own" ON public.notifications;
CREATE POLICY "notifications_select_own" ON public.notifications FOR SELECT TO authenticated
  USING (user_id = auth.uid());
DROP POLICY IF EXISTS "notifications_insert_any" ON public.notifications;
CREATE POLICY "notifications_insert_any" ON public.notifications FOR INSERT TO authenticated
  WITH CHECK (true);
DROP POLICY IF EXISTS "notifications_update_own" ON public.notifications;
CREATE POLICY "notifications_update_own" ON public.notifications FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
DROP POLICY IF EXISTS "notifications_delete_own" ON public.notifications;
CREATE POLICY "notifications_delete_own" ON public.notifications FOR DELETE TO authenticated
  USING (user_id = auth.uid());

-- ========== RLS: email_queue (admin only) ==========
DROP POLICY IF EXISTS "email_queue_admin_select" ON public.email_queue;
CREATE POLICY "email_queue_admin_select" ON public.email_queue FOR SELECT TO authenticated
  USING (public.is_admin());
DROP POLICY IF EXISTS "email_queue_admin_insert" ON public.email_queue;
CREATE POLICY "email_queue_admin_insert" ON public.email_queue FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "email_queue_admin_update" ON public.email_queue;
CREATE POLICY "email_queue_admin_update" ON public.email_queue FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "email_queue_admin_delete" ON public.email_queue;
CREATE POLICY "email_queue_admin_delete" ON public.email_queue FOR DELETE TO authenticated
  USING (public.is_admin());

-- ========== RLS: activity_feed ==========
DROP POLICY IF EXISTS "activity_feed_select" ON public.activity_feed;
CREATE POLICY "activity_feed_select" ON public.activity_feed FOR SELECT TO authenticated
  USING (public.is_admin() OR actor_id = auth.uid());
DROP POLICY IF EXISTS "activity_feed_insert" ON public.activity_feed;
CREATE POLICY "activity_feed_insert" ON public.activity_feed FOR INSERT TO authenticated
  WITH CHECK (true);

-- ========== RLS: files ==========
DROP POLICY IF EXISTS "files_select" ON public.files;
CREATE POLICY "files_select" ON public.files FOR SELECT TO authenticated
  USING (is_public OR owner_id = auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS "files_insert_own" ON public.files;
CREATE POLICY "files_insert_own" ON public.files FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS "files_update_own" ON public.files;
CREATE POLICY "files_update_own" ON public.files FOR UPDATE TO authenticated
  USING (owner_id = auth.uid() OR public.is_admin())
  WITH CHECK (owner_id = auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS "files_delete_own" ON public.files;
CREATE POLICY "files_delete_own" ON public.files FOR DELETE TO authenticated
  USING (owner_id = auth.uid() OR public.is_admin());

-- ========== RLS: background_jobs (admin only) ==========
DROP POLICY IF EXISTS "background_jobs_admin_select" ON public.background_jobs;
CREATE POLICY "background_jobs_admin_select" ON public.background_jobs FOR SELECT TO authenticated
  USING (public.is_admin());
DROP POLICY IF EXISTS "background_jobs_admin_insert" ON public.background_jobs;
CREATE POLICY "background_jobs_admin_insert" ON public.background_jobs FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "background_jobs_admin_update" ON public.background_jobs;
CREATE POLICY "background_jobs_admin_update" ON public.background_jobs FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "background_jobs_admin_delete" ON public.background_jobs;
CREATE POLICY "background_jobs_admin_delete" ON public.background_jobs FOR DELETE TO authenticated
  USING (public.is_admin());

-- ========== RLS: scheduled_tasks (admin only) ==========
DROP POLICY IF EXISTS "scheduled_tasks_admin_select" ON public.scheduled_tasks;
CREATE POLICY "scheduled_tasks_admin_select" ON public.scheduled_tasks FOR SELECT TO authenticated
  USING (public.is_admin());
DROP POLICY IF EXISTS "scheduled_tasks_admin_insert" ON public.scheduled_tasks;
CREATE POLICY "scheduled_tasks_admin_insert" ON public.scheduled_tasks FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "scheduled_tasks_admin_update" ON public.scheduled_tasks;
CREATE POLICY "scheduled_tasks_admin_update" ON public.scheduled_tasks FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "scheduled_tasks_admin_delete" ON public.scheduled_tasks;
CREATE POLICY "scheduled_tasks_admin_delete" ON public.scheduled_tasks FOR DELETE TO authenticated
  USING (public.is_admin());

-- ========== RLS: global_settings ==========
DROP POLICY IF EXISTS "global_settings_select" ON public.global_settings;
CREATE POLICY "global_settings_select" ON public.global_settings FOR SELECT TO authenticated
  USING (is_public OR public.is_admin());
DROP POLICY IF EXISTS "global_settings_admin_insert" ON public.global_settings;
CREATE POLICY "global_settings_admin_insert" ON public.global_settings FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "global_settings_admin_update" ON public.global_settings;
CREATE POLICY "global_settings_admin_update" ON public.global_settings FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "global_settings_admin_delete" ON public.global_settings;
CREATE POLICY "global_settings_admin_delete" ON public.global_settings FOR DELETE TO authenticated
  USING (public.is_admin());

-- ========== RLS: feature_flags ==========
DROP POLICY IF EXISTS "feature_flags_select" ON public.feature_flags;
CREATE POLICY "feature_flags_select" ON public.feature_flags FOR SELECT TO authenticated
  USING (true);
DROP POLICY IF EXISTS "feature_flags_admin_insert" ON public.feature_flags;
CREATE POLICY "feature_flags_admin_insert" ON public.feature_flags FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "feature_flags_admin_update" ON public.feature_flags;
CREATE POLICY "feature_flags_admin_update" ON public.feature_flags FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "feature_flags_admin_delete" ON public.feature_flags;
CREATE POLICY "feature_flags_admin_delete" ON public.feature_flags FOR DELETE TO authenticated
  USING (public.is_admin());

-- ========== RLS: system_health_checks (admin only) ==========
DROP POLICY IF EXISTS "health_checks_admin_select" ON public.system_health_checks;
CREATE POLICY "health_checks_admin_select" ON public.system_health_checks FOR SELECT TO authenticated
  USING (public.is_admin());
DROP POLICY IF EXISTS "health_checks_admin_insert" ON public.system_health_checks;
CREATE POLICY "health_checks_admin_insert" ON public.system_health_checks FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "health_checks_admin_update" ON public.system_health_checks;
CREATE POLICY "health_checks_admin_update" ON public.system_health_checks FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "health_checks_admin_delete" ON public.system_health_checks;
CREATE POLICY "health_checks_admin_delete" ON public.system_health_checks FOR DELETE TO authenticated
  USING (public.is_admin());

-- ========== RLS: error_logs ==========
DROP POLICY IF EXISTS "error_logs_admin_select" ON public.error_logs;
CREATE POLICY "error_logs_admin_select" ON public.error_logs FOR SELECT TO authenticated
  USING (public.is_admin());
DROP POLICY IF EXISTS "error_logs_any_insert" ON public.error_logs;
CREATE POLICY "error_logs_any_insert" ON public.error_logs FOR INSERT TO authenticated
  WITH CHECK (true);
DROP POLICY IF EXISTS "error_logs_admin_update" ON public.error_logs;
CREATE POLICY "error_logs_admin_update" ON public.error_logs FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ========== RLS: performance_metrics ==========
DROP POLICY IF EXISTS "perf_metrics_admin_select" ON public.performance_metrics;
CREATE POLICY "perf_metrics_admin_select" ON public.performance_metrics FOR SELECT TO authenticated
  USING (public.is_admin());
DROP POLICY IF EXISTS "perf_metrics_any_insert" ON public.performance_metrics;
CREATE POLICY "perf_metrics_any_insert" ON public.performance_metrics FOR INSERT TO authenticated
  WITH CHECK (true);

-- ========== RLS: api_rate_limits (admin only) ==========
DROP POLICY IF EXISTS "rate_limits_admin_select" ON public.api_rate_limits;
CREATE POLICY "rate_limits_admin_select" ON public.api_rate_limits FOR SELECT TO authenticated
  USING (public.is_admin());
DROP POLICY IF EXISTS "rate_limits_admin_insert" ON public.api_rate_limits;
CREATE POLICY "rate_limits_admin_insert" ON public.api_rate_limits FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "rate_limits_admin_update" ON public.api_rate_limits;
CREATE POLICY "rate_limits_admin_update" ON public.api_rate_limits FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ========== RLS: security_events (admin only) ==========
DROP POLICY IF EXISTS "security_events_admin_select" ON public.security_events;
CREATE POLICY "security_events_admin_select" ON public.security_events FOR SELECT TO authenticated
  USING (public.is_admin());
DROP POLICY IF EXISTS "security_events_admin_insert" ON public.security_events;
CREATE POLICY "security_events_admin_insert" ON public.security_events FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());

-- ========== RLS: backup_snapshots (admin only) ==========
DROP POLICY IF EXISTS "backup_snapshots_admin_select" ON public.backup_snapshots;
CREATE POLICY "backup_snapshots_admin_select" ON public.backup_snapshots FOR SELECT TO authenticated
  USING (public.is_admin());
DROP POLICY IF EXISTS "backup_snapshots_admin_insert" ON public.backup_snapshots;
CREATE POLICY "backup_snapshots_admin_insert" ON public.backup_snapshots FOR INSERT TO authenticated
  WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "backup_snapshots_admin_update" ON public.backup_snapshots;
CREATE POLICY "backup_snapshots_admin_update" ON public.backup_snapshots FOR UPDATE TO authenticated
  USING (public.is_admin()) WITH CHECK (public.is_admin());

-- ========== Seed: feature flags ==========
INSERT INTO public.feature_flags (key, label, description, is_enabled, target_roles)
VALUES
  ('realtime_notifications', 'Real-time Notifications', 'Enable live in-app notification delivery via WebSocket', true, '{}'),
  ('email_service', 'Email Service', 'Send transactional emails through the email queue', true, '{}'),
  ('global_search', 'Global Search', 'Platform-wide search across orders, products, and users', true, '{}'),
  ('advanced_filtering', 'Advanced Filtering', 'Multi-field filter engine for data tables', true, '{}'),
  ('file_management', 'File & Document Management', 'Upload and manage files in the media library', true, '{}'),
  ('background_jobs', 'Background Jobs', 'Async job processing queue', true, '{}'),
  ('scheduled_tasks', 'Scheduled Tasks', 'Cron-based automated task execution', true, '{}'),
  ('rate_limiting', 'API Rate Limiting', 'Per-endpoint request rate limiting', false, '{}'),
  ('performance_monitoring', 'Performance Monitoring', 'Track page load and API response metrics', true, '{}'),
  ('error_reporting', 'Error Reporting', 'Automatic frontend error logging', true, '{}')
ON CONFLICT (key) DO NOTHING;

-- ========== Seed: global settings ==========
INSERT INTO public.global_settings (key, value, category, description, is_public)
VALUES
  ('site_name', '"Easy Shopping EG"'::jsonb, 'general', 'Platform display name', true),
  ('default_language', '"en"'::jsonb, 'general', 'Default UI language', true),
  ('default_currency', '"EGP"'::jsonb, 'general', 'Default currency code', true),
  ('max_file_upload_mb', '50'::jsonb, 'general', 'Maximum file upload size in MB', true),
  ('session_timeout_minutes', '60'::jsonb, 'security', 'User session timeout', false),
  ('max_login_attempts', '5'::jsonb, 'security', 'Max failed login attempts before lockout', false),
  ('rate_limit_window_minutes', '15'::jsonb, 'security', 'Rate limit window in minutes', false),
  ('rate_limit_max_requests', '100'::jsonb, 'security', 'Max requests per window', false),
  ('email_from_address', '"noreply@easyshopping.eg"'::jsonb, 'email', 'From address for outgoing emails', false),
  ('email_from_name', '"Easy Shopping EG"'::jsonb, 'email', 'From name for outgoing emails', false)
ON CONFLICT (key) DO NOTHING;

-- ========== Seed: scheduled tasks ==========
INSERT INTO public.scheduled_tasks (name, description, task_type, cron_expression, is_enabled, next_run_at, config)
VALUES
  ('Expired Reservation Cleanup', 'Releases expired inventory reservations', 'cleanup', '0 */6 * * *', true, now() + interval '6 hours', '{}'::jsonb),
  ('Daily Health Check', 'Checks all platform services', 'health_check', '0 * * * *', true, now() + interval '1 hour', '{}'::jsonb),
  ('Weekly Backup', 'Creates a database backup snapshot', 'backup', '0 2 * * 0', true, now() + interval '7 days', '{}'::jsonb)
ON CONFLICT DO NOTHING;
