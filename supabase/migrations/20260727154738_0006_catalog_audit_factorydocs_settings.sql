/*
# Phase 1 — Catalog Tables, Audit Logs, Factory Documents & System Settings

## Purpose
Adds the product-catalog configuration tables (categories, brands, attributes,
units, tags), an audit-log table for tracking admin actions, a factory-documents
table for verification uploads, and a system-settings key/value table for the
Settings pages. Also extends the factory approval_status with a 'suspended'
value so admins can suspend a previously-approved factory.

## New Tables

### `categories` — product taxonomy (tree structure)
- `id` (uuid PK)
- `parent_id` (uuid FK -> categories ON DELETE SET NULL, nullable) — for nested categories.
- `country_id` (uuid FK -> countries, nullable) — null = global category; set = country-specific.
- `name` (text), `name_ar` (text, nullable), `slug` (text, nullable)
- `icon` (text, nullable) — emoji or icon name.
- `display_order` (int, default 0), `is_active` (boolean, default true)
- `created_at`, `updated_at`
- UNIQUE (country_id, slug) — allows same slug globally vs per-country.

### `brands` — product brands
- `id` (uuid PK)
- `country_id` (uuid FK -> countries, nullable) — null = global.
- `name` (text), `name_ar` (text, nullable), `slug` (text, nullable)
- `logo_url` (text, nullable), `description` (text, nullable)
- `is_active` (boolean, default true), `display_order` (int, default 0)
- `created_at`, `updated_at`
- UNIQUE (country_id, slug)

### `product_attributes` — configurable product attributes (color, size, material, etc.)
- `id` (uuid PK)
- `name` (text), `name_ar` (text, nullable)
- `type` (text, default 'text') — 'text' | 'number' | 'select' | 'multiselect' | 'boolean' | 'color'.
- `options` (jsonb, default '[]') — array of string options for select/multiselect.
- `unit` (text, nullable) — e.g. 'kg', 'cm' for number attributes.
- `is_filterable` (boolean, default true) — show in storefront filters.
- `is_required` (boolean, default false)
- `display_order` (int, default 0), `is_active` (boolean, default true)
- `created_at`, `updated_at`

### `product_units` — units of measurement (piece, kg, box, dozen, etc.)
- `id` (uuid PK)
- `name` (text), `name_ar` (text, nullable), `symbol` (text, nullable) — e.g. 'kg', 'pcs'.
- `base_unit_id` (uuid FK -> product_units ON DELETE SET NULL, nullable) — for conversion.
- `conversion_factor` (numeric(18,6), default 1) — how many base units this equals.
- `is_active` (boolean, default true), `display_order` (int, default 0)
- `created_at`, `updated_at`
- UNIQUE (name)

### `product_tags` — flexible tags for products
- `id` (uuid PK)
- `name` (text), `name_ar` (text, nullable)
- `color` (text, nullable) — hex color for UI badge.
- `is_active` (boolean, default true), `display_order` (int, default 0)
- `created_at`, `updated_at`
- UNIQUE (name)

### `audit_logs` — admin action tracking
- `id` (uuid PK)
- `actor_id` (uuid FK -> profiles ON DELETE SET NULL, nullable) — who did it.
- `action` (text) — e.g. 'factory.approve', 'user.suspend', 'country.create'.
- `entity_type` (text, nullable) — 'profile', 'country', 'category', etc.
- `entity_id` (uuid, nullable) — the affected row's id.
- `details` (jsonb, default '{}') — arbitrary context.
- `created_at` (timestamptz default now())
- Indexed on actor_id, entity_type, created_at.

### `factory_documents` — documents uploaded by factories for verification
- `id` (uuid PK)
- `factory_id` (uuid FK -> profiles ON DELETE CASCADE) — the factory profile.
- `document_type` (text) — 'license' | 'tax_certificate' | 'commercial_reg' | 'other'.
- `file_name` (text), `file_url` (text) — storage path/URL.
- `file_size` (bigint, nullable), `mime_type` (text, nullable)
- `verified` (boolean, default false) — admin marks doc as reviewed.
- `verified_by` (uuid FK -> profiles ON DELETE SET NULL, nullable)
- `verified_at` (timestamptz, nullable)
- `created_at`, `updated_at`

### `system_settings` — key/value platform configuration
- `id` (uuid PK)
- `category` (text) — 'general' | 'email' | 'storage' | 'security' | 'localization' | 'system'.
- `key` (text), `value` (text), `value_type` (text, default 'string').
- `description` (text, nullable), `is_public` (boolean, default false) — visible to frontend.
- `created_at`, `updated_at`
- UNIQUE (category, key)

## Modified Tables
- `profiles`: the `approval_status` CHECK constraint is replaced to add 'suspended'.
  A suspended factory had been approved but is now deactivated by an admin. The
  factory cannot access its dashboard while suspended; it can be reactivated.
  This is a DROP+ADD of the constraint — no data is lost (existing values are valid).

## Security (RLS)
All new tables follow the existing pattern: public SELECT (anon+authenticated)
where the data is configuration the storefront reads; admin-only
INSERT/UPDATE/DELETE via `public.is_super_admin()`.
- `audit_logs`: SELECT restricted to super_admin (sensitive); INSERT via
  SECURITY DEFINER helper `public.log_audit()` so non-super-admin code paths
  that need to write (e.g. edge functions) can still log without RLS blocking.
  DELETE restricted to super_admin.
- `factory_documents`: SELECT — factory owner can read own docs + super_admin
  can read all; INSERT — factory owner can insert own + super_admin; UPDATE —
  super_admin only (to mark verified); DELETE — factory owner own + super_admin.
- `system_settings`: SELECT public rows visible to anon+authenticated;
  super_admin sees all. INSERT/UPDATE/DELETE super_admin only.

## Important Notes
1. Categories support nesting via parent_id and can be global (country_id null)
   or country-specific. The UI will render a tree.
2. Product attributes with type select/multiselect store their options in jsonb.
3. Audit logs are written via a SECURITY DEFINER function so any code path
   (including edge functions with service-role) can log actions without RLS
   blocking, while SELECT stays super_admin-only for privacy.
4. Factory documents are owner-readable (factory sees their own uploads) and
   admin-readable (for verification). Only super_admin can mark verified.
5. System settings is_public flag lets the frontend read non-sensitive config
   (like site name) while keeping secrets admin-only.
*/
-- ---------- categories ----------
CREATE TABLE IF NOT EXISTS public.categories (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  parent_id     uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  country_id    uuid REFERENCES public.countries(id) ON DELETE CASCADE,
  name          text NOT NULL,
  name_ar       text,
  slug          text,
  icon          text,
  display_order integer NOT NULL DEFAULT 0,
  is_active     boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (country_id, slug)
);
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;

-- ---------- brands ----------
CREATE TABLE IF NOT EXISTS public.brands (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id    uuid REFERENCES public.countries(id) ON DELETE CASCADE,
  name          text NOT NULL,
  name_ar       text,
  slug          text,
  logo_url      text,
  description   text,
  is_active     boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (country_id, slug)
);
ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;

-- ---------- product_attributes ----------
CREATE TABLE IF NOT EXISTS public.product_attributes (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          text NOT NULL,
  name_ar       text,
  type          text NOT NULL DEFAULT 'text' CHECK (type IN ('text','number','select','multiselect','boolean','color')),
  options       jsonb NOT NULL DEFAULT '[]'::jsonb,
  unit          text,
  is_filterable boolean NOT NULL DEFAULT true,
  is_required   boolean NOT NULL DEFAULT false,
  display_order integer NOT NULL DEFAULT 0,
  is_active     boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.product_attributes ENABLE ROW LEVEL SECURITY;

-- ---------- product_units ----------
CREATE TABLE IF NOT EXISTS public.product_units (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name             text NOT NULL UNIQUE,
  name_ar          text,
  symbol           text,
  base_unit_id     uuid REFERENCES public.product_units(id) ON DELETE SET NULL,
  conversion_factor numeric(18,6) NOT NULL DEFAULT 1,
  is_active        boolean NOT NULL DEFAULT true,
  display_order    integer NOT NULL DEFAULT 0,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.product_units ENABLE ROW LEVEL SECURITY;

-- ---------- product_tags ----------
CREATE TABLE IF NOT EXISTS public.product_tags (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name          text NOT NULL UNIQUE,
  name_ar       text,
  color         text,
  is_active     boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.product_tags ENABLE ROW LEVEL SECURITY;

-- ---------- audit_logs ----------
CREATE TABLE IF NOT EXISTS public.audit_logs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id    uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action      text NOT NULL,
  entity_type text,
  entity_id   uuid,
  details     jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at  timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_audit_actor ON public.audit_logs(actor_id);
CREATE INDEX IF NOT EXISTS idx_audit_entity ON public.audit_logs(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_audit_created ON public.audit_logs(created_at DESC);

-- ---------- factory_documents ----------
CREATE TABLE IF NOT EXISTS public.factory_documents (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  factory_id    uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  document_type text NOT NULL CHECK (document_type IN ('license','tax_certificate','commercial_reg','other')),
  file_name     text NOT NULL,
  file_url      text NOT NULL,
  file_size     bigint,
  mime_type     text,
  verified      boolean NOT NULL DEFAULT false,
  verified_by   uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_at   timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.factory_documents ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS idx_factory_docs_factory ON public.factory_documents(factory_id);

-- ---------- system_settings ----------
CREATE TABLE IF NOT EXISTS public.system_settings (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category    text NOT NULL CHECK (category IN ('general','email','storage','security','localization','system')),
  key         text NOT NULL,
  value       text NOT NULL,
  value_type  text NOT NULL DEFAULT 'string' CHECK (value_type IN ('string','number','boolean','json')),
  description text,
  is_public   boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (category, key)
);
ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;

-- ---------- extend approval_status with 'suspended' ----------
ALTER TABLE public.profiles DROP CONSTRAINT IF EXISTS profiles_approval_status_check;
ALTER TABLE public.profiles ADD CONSTRAINT profiles_approval_status_check
  CHECK (approval_status IN ('approved','pending','rejected','suspended'));

-- ---------- audit log helper (SECURITY DEFINER, bypasses RLS for inserts) ----------
CREATE OR REPLACE FUNCTION public.log_audit(
  p_action text,
  p_entity_type text DEFAULT NULL,
  p_entity_id uuid DEFAULT NULL,
  p_details jsonb DEFAULT '{}'::jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_id uuid;
BEGIN
  INSERT INTO public.audit_logs (actor_id, action, entity_type, entity_id, details)
  VALUES (auth.uid(), p_action, p_entity_type, p_entity_id, p_details)
  RETURNING id INTO v_id;
  RETURN v_id;
END;
$$;

-- ---------- indexes ----------
CREATE INDEX IF NOT EXISTS idx_categories_parent ON public.categories(parent_id);
CREATE INDEX IF NOT EXISTS idx_categories_country ON public.categories(country_id);
CREATE INDEX IF NOT EXISTS idx_brands_country ON public.brands(country_id);
CREATE INDEX IF NOT EXISTS idx_product_attributes_active ON public.product_attributes(is_active);
CREATE INDEX IF NOT EXISTS idx_product_units_active ON public.product_units(is_active);
CREATE INDEX IF NOT EXISTS idx_product_tags_active ON public.product_tags(is_active);

-- ---------- RLS: catalog tables (public read, super_admin write) ----------
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['categories','brands','product_attributes','product_units','product_tags'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I;', t || '_select', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR SELECT TO anon, authenticated USING (true);', t || '_select', t);

    EXECUTE format('DROP POLICY IF EXISTS %I ON %I;', t || '_insert', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR INSERT TO authenticated WITH CHECK (public.is_super_admin());', t || '_insert', t);

    EXECUTE format('DROP POLICY IF EXISTS %I ON %I;', t || '_update', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR UPDATE TO authenticated USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());', t || '_update', t);

    EXECUTE format('DROP POLICY IF EXISTS %I ON %I;', t || '_delete', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR DELETE TO authenticated USING (public.is_super_admin());', t || '_delete', t);
  END LOOP;
END $$;

-- ---------- RLS: audit_logs (super_admin select+delete; inserts via log_audit) ----------
DROP POLICY IF EXISTS "audit_logs_select" ON public.audit_logs;
CREATE POLICY "audit_logs_select"
  ON public.audit_logs FOR SELECT TO authenticated
  USING (public.is_super_admin());

DROP POLICY IF EXISTS "audit_logs_delete" ON public.audit_logs;
CREATE POLICY "audit_logs_delete"
  ON public.audit_logs FOR DELETE TO authenticated
  USING (public.is_super_admin());

-- ---------- RLS: factory_documents (owner + super_admin) ----------
DROP POLICY IF EXISTS "factory_documents_select" ON public.factory_documents;
CREATE POLICY "factory_documents_select"
  ON public.factory_documents FOR SELECT TO authenticated
  USING (public.is_super_admin() OR factory_id = auth.uid());

DROP POLICY IF EXISTS "factory_documents_insert" ON public.factory_documents;
CREATE POLICY "factory_documents_insert"
  ON public.factory_documents FOR INSERT TO authenticated
  WITH CHECK (public.is_super_admin() OR factory_id = auth.uid());

DROP POLICY IF EXISTS "factory_documents_update" ON public.factory_documents;
CREATE POLICY "factory_documents_update"
  ON public.factory_documents FOR UPDATE TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "factory_documents_delete" ON public.factory_documents;
CREATE POLICY "factory_documents_delete"
  ON public.factory_documents FOR DELETE TO authenticated
  USING (public.is_super_admin() OR factory_id = auth.uid());

-- ---------- RLS: system_settings (public rows readable, super_admin writes) ----------
DROP POLICY IF EXISTS "system_settings_select" ON public.system_settings;
CREATE POLICY "system_settings_select"
  ON public.system_settings FOR SELECT TO anon, authenticated
  USING (is_public OR public.is_super_admin());

DROP POLICY IF EXISTS "system_settings_insert" ON public.system_settings;
CREATE POLICY "system_settings_insert"
  ON public.system_settings FOR INSERT TO authenticated
  WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "system_settings_update" ON public.system_settings;
CREATE POLICY "system_settings_update"
  ON public.system_settings FOR UPDATE TO authenticated
  USING (public.is_super_admin()) WITH CHECK (public.is_super_admin());

DROP POLICY IF EXISTS "system_settings_delete" ON public.system_settings;
CREATE POLICY "system_settings_delete"
  ON public.system_settings FOR DELETE TO authenticated
  USING (public.is_super_admin());

-- ---------- seed default system settings ----------
INSERT INTO public.system_settings (category, key, value, value_type, description, is_public) VALUES
  ('general', 'platform_name', 'Easy Shopping EG', 'string', 'Display name of the platform', true),
  ('general', 'support_email', 'support@easyshopping.eg', 'string', 'Customer support email', true),
  ('general', 'default_country', 'EG', 'string', 'Default country code on first load', true),
  ('email', 'from_name', 'Easy Shopping EG', 'string', 'Sender name for outgoing emails', false),
  ('email', 'from_email', 'noreply@easyshopping.eg', 'string', 'Sender email address', false),
  ('storage', 'max_upload_mb', '10', 'number', 'Maximum file upload size in MB', true),
  ('storage', 'allowed_image_types', 'image/jpeg,image/png,image/webp', 'string', 'Allowed image MIME types', true),
  ('security', 'min_password_length', '8', 'number', 'Minimum password length', true),
  ('security', 'session_timeout_minutes', '60', 'number', 'Session inactivity timeout in minutes', false),
  ('localization', 'default_language', 'en', 'string', 'Default UI language for new visitors', true),
  ('localization', 'supported_languages', 'en,ar', 'string', 'Comma-separated supported language codes', true),
  ('system', 'maintenance_mode', 'false', 'boolean', 'When true, the storefront shows a maintenance page', false),
  ('system', 'version', '1.0.0', 'string', 'Current platform version', true)
ON CONFLICT (category, key) DO NOTHING;
