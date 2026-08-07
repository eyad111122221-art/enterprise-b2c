/*
# Commerce Configuration (Country-Aware)

## Purpose
Every commercial rule that varies by market is stored as data, not code. A new
country's tax rates, shipping providers, payment methods, subscription tiers,
commission model, and business rules are all rows managed from the Super Admin
dashboard. This migration adds those configuration tables, all scoped to a
country (or globally when a rule is country-independent).

## New Tables

### `tax_rules`
- `id` (uuid PK)
- `country_id` (uuid FK -> countries, ON DELETE CASCADE) — the market this rate applies in.
- `name` (text) — e.g. 'VAT', 'Sales Tax', 'Customs Duty'.
- `code` (text, nullable) — short identifier.
- `rate_percent` (numeric(5,2)) — e.g. 14.00 for 14% VAT.
- `is_inclusive` (boolean, default true) — whether displayed prices already include the tax.
- `applies_to` (text, default 'all') — 'all' | 'products' | 'services' | 'shipping'.
- `is_active` (boolean, default true)
- `created_at`, `updated_at`.

### `shipping_providers`
- `id` (uuid PK)
- `country_id` (uuid FK -> countries, ON DELETE CASCADE)
- `name` (text) — e.g. 'Bosta', 'Aramex Egypt'.
- `code` (text, nullable) — integration key used by future logistics module.
- `tracking_url_template` (text, nullable) — e.g. 'https://bosta.co/track/{tracking_number}'
- `supports_cod` (boolean, default false) — cash on delivery supported.
- `api_base_url` (text, nullable) — integration endpoint (secret stored separately).
- `is_active` (boolean, default true)
- `display_order` (int, default 0)
- `created_at`, `updated_at`.
- UNIQUE (country_id, code)

### `shipping_rates` — delivery cost rules per provider/governorate
- `id` (uuid PK)
- `shipping_provider_id` (uuid FK -> shipping_providers, ON DELETE CASCADE)
- `governorate_id` (uuid FK -> governorates, ON DELETE CASCADE) — scope to a governorate; null not allowed to keep rates explicit.
- `name` (text, nullable) — e.g. 'Standard', 'Express'.
- `base_cost` (numeric(12,2)) — flat base charge in the country's currency.
- `cost_per_kg` (numeric(12,2), default 0) — weight surcharge.
- `estimated_days_min` (int, nullable)
- `estimated_days_max` (int, nullable)
- `is_active` (boolean, default true)
- `created_at`, `updated_at`.

### `payment_methods`
- `id` (uuid PK)
- `country_id` (uuid FK -> countries, ON DELETE CASCADE)
- `name` (text) — e.g. 'Visa/Mastercard', 'Fawry', 'Cash on Delivery', 'ValU'.
- `code` (text, nullable) — integration key.
- `type` (text, default 'online') — 'online' | 'cod' | 'wallet' | 'installment'.
- `provider` (text, nullable) — gateway name, e.g. 'paymob', 'stripe'.
- `supports_refunds` (boolean, default true)
- `processing_fee_percent` (numeric(5,2), default 0) — fee charged to merchants.
- `is_active` (boolean, default true)
- `display_order` (int, default 0)
- `created_at`, `updated_at`.
- UNIQUE (country_id, code)

### `subscription_plans`
- `id` (uuid PK)
- `country_id` (uuid FK -> countries, ON DELETE CASCADE) — pricing is per market.
- `name` (text) — e.g. 'Starter', 'Growth', 'Enterprise'.
- `code` (text, nullable)
- `description` (text, nullable)
- `price` (numeric(12,2)) — recurring price in country currency.
- `billing_cycle` (text, default 'monthly') — 'monthly' | 'quarterly' | 'yearly'.
- `max_products` (int, nullable) — product cap; null = unlimited.
- `max_staff_accounts` (int, nullable)
- `commission_discount_percent` (numeric(5,2), default 0) — reduction on marketplace commission.
- `features` (jsonb, default '{}') — feature flags as {key: boolean/number}.
- `is_active` (boolean, default true)
- `display_order` (int, default 0)
- `created_at`, `updated_at`.
- UNIQUE (country_id, code)

### `commission_rules`
- `id` (uuid PK)
- `country_id` (uuid FK -> countries, ON DELETE CASCADE)
- `name` (text) — e.g. 'Default Marketplace Commission'.
- `category` (text, nullable) — optional scope to a product category (future).
- `rate_percent` (numeric(5,2)) — platform commission on each sale.
- `min_commission` (numeric(12,2), default 0) — floor per order.
- `priority` (int, default 0) — higher priority wins when multiple rules match.
- `is_active` (boolean, default true)
- `created_at`, `updated_at`.

### `business_rules` — flexible key/value market configuration
- `id` (uuid PK)
- `country_id` (uuid FK -> countries, ON DELETE CASCADE)
- `key` (text) — e.g. 'min_order_value', 'max_cod_amount', 'auto_approve_merchants'.
- `value` (text) — stored as text; UI casts based on value_type.
- `value_type` (text, default 'string') — 'string' | 'number' | 'boolean' | 'json'.
- `description` (text, nullable) — admin-facing explanation.
- `is_active` (boolean, default true)
- `created_at`, `updated_at`.
- UNIQUE (country_id, key)

## Indexes
- tax_rules(country_id), shipping_providers(country_id), shipping_rates(shipping_provider_id, governorate_id),
  payment_methods(country_id), subscription_plans(country_id), commission_rules(country_id), business_rules(country_id)

## Security (RLS)
Same model as the geography tables: these are configuration rows that the
storefront reads (to show shipping options, payment methods, prices with tax)
but only super_admin can mutate. Therefore:
- SELECT open to `anon, authenticated`.
- INSERT / UPDATE / DELETE restricted to super_admin via `public.is_super_admin()`.

## Important Notes
1. `business_rules` is intentionally a flexible key/value table so admins can
   tune market behaviour (min order value, COD limits, auto-approval toggles)
   without schema changes. `value_type` tells the UI how to render and cast.
2. `subscription_plans.features` is jsonb so plan capabilities can evolve without
   migrations; the UI renders known keys and lets admins toggle them.
3. `shipping_rates` are scoped to a governorate (not city) to keep the matrix
   manageable; city-level overrides can be added later via an extension table.
4. Integration secrets (API keys for Paymob/Aramex etc.) are NOT stored here —
   they live in Supabase Edge Function secrets and are referenced by `code`.
*/

-- ---------- tax_rules ----------
CREATE TABLE IF NOT EXISTS public.tax_rules (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id   uuid NOT NULL REFERENCES public.countries(id) ON DELETE CASCADE,
  name         text NOT NULL,
  code         text,
  rate_percent numeric(5,2) NOT NULL DEFAULT 0 CHECK (rate_percent >= 0 AND rate_percent <= 100),
  is_inclusive boolean NOT NULL DEFAULT true,
  applies_to   text NOT NULL DEFAULT 'all' CHECK (applies_to IN ('all','products','services','shipping')),
  is_active    boolean NOT NULL DEFAULT true,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.tax_rules ENABLE ROW LEVEL SECURITY;

-- ---------- shipping_providers ----------
CREATE TABLE IF NOT EXISTS public.shipping_providers (
  id                    uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id            uuid NOT NULL REFERENCES public.countries(id) ON DELETE CASCADE,
  name                  text NOT NULL,
  code                  text,
  tracking_url_template text,
  supports_cod          boolean NOT NULL DEFAULT false,
  api_base_url          text,
  is_active             boolean NOT NULL DEFAULT true,
  display_order         integer NOT NULL DEFAULT 0,
  created_at            timestamptz NOT NULL DEFAULT now(),
  updated_at            timestamptz NOT NULL DEFAULT now(),
  UNIQUE (country_id, code)
);
ALTER TABLE public.shipping_providers ENABLE ROW LEVEL SECURITY;

-- ---------- shipping_rates ----------
CREATE TABLE IF NOT EXISTS public.shipping_rates (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  shipping_provider_id uuid NOT NULL REFERENCES public.shipping_providers(id) ON DELETE CASCADE,
  governorate_id       uuid NOT NULL REFERENCES public.governorates(id) ON DELETE CASCADE,
  name                 text,
  base_cost            numeric(12,2) NOT NULL DEFAULT 0 CHECK (base_cost >= 0),
  cost_per_kg          numeric(12,2) NOT NULL DEFAULT 0 CHECK (cost_per_kg >= 0),
  estimated_days_min   integer,
  estimated_days_max   integer,
  is_active            boolean NOT NULL DEFAULT true,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.shipping_rates ENABLE ROW LEVEL SECURITY;

-- ---------- payment_methods ----------
CREATE TABLE IF NOT EXISTS public.payment_methods (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id             uuid NOT NULL REFERENCES public.countries(id) ON DELETE CASCADE,
  name                   text NOT NULL,
  code                   text,
  type                   text NOT NULL DEFAULT 'online' CHECK (type IN ('online','cod','wallet','installment')),
  provider               text,
  supports_refunds       boolean NOT NULL DEFAULT true,
  processing_fee_percent numeric(5,2) NOT NULL DEFAULT 0 CHECK (processing_fee_percent >= 0 AND processing_fee_percent <= 100),
  is_active              boolean NOT NULL DEFAULT true,
  display_order          integer NOT NULL DEFAULT 0,
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now(),
  UNIQUE (country_id, code)
);
ALTER TABLE public.payment_methods ENABLE ROW LEVEL SECURITY;

-- ---------- subscription_plans ----------
CREATE TABLE IF NOT EXISTS public.subscription_plans (
  id                          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id                  uuid NOT NULL REFERENCES public.countries(id) ON DELETE CASCADE,
  name                        text NOT NULL,
  code                        text,
  description                 text,
  price                       numeric(12,2) NOT NULL DEFAULT 0 CHECK (price >= 0),
  billing_cycle               text NOT NULL DEFAULT 'monthly' CHECK (billing_cycle IN ('monthly','quarterly','yearly')),
  max_products                integer,
  max_staff_accounts          integer,
  commission_discount_percent numeric(5,2) NOT NULL DEFAULT 0 CHECK (commission_discount_percent >= 0 AND commission_discount_percent <= 100),
  features                    jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_active                   boolean NOT NULL DEFAULT true,
  display_order               integer NOT NULL DEFAULT 0,
  created_at                  timestamptz NOT NULL DEFAULT now(),
  updated_at                  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (country_id, code)
);
ALTER TABLE public.subscription_plans ENABLE ROW LEVEL SECURITY;

-- ---------- commission_rules ----------
CREATE TABLE IF NOT EXISTS public.commission_rules (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id     uuid NOT NULL REFERENCES public.countries(id) ON DELETE CASCADE,
  name           text NOT NULL,
  category       text,
  rate_percent   numeric(5,2) NOT NULL DEFAULT 0 CHECK (rate_percent >= 0 AND rate_percent <= 100),
  min_commission numeric(12,2) NOT NULL DEFAULT 0 CHECK (min_commission >= 0),
  priority       integer NOT NULL DEFAULT 0,
  is_active      boolean NOT NULL DEFAULT true,
  created_at     timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.commission_rules ENABLE ROW LEVEL SECURITY;

-- ---------- business_rules ----------
CREATE TABLE IF NOT EXISTS public.business_rules (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id  uuid NOT NULL REFERENCES public.countries(id) ON DELETE CASCADE,
  key         text NOT NULL,
  value       text NOT NULL,
  value_type  text NOT NULL DEFAULT 'string' CHECK (value_type IN ('string','number','boolean','json')),
  description text,
  is_active   boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (country_id, key)
);
ALTER TABLE public.business_rules ENABLE ROW LEVEL SECURITY;

-- ---------- indexes ----------
CREATE INDEX IF NOT EXISTS idx_tax_rules_country ON public.tax_rules(country_id);
CREATE INDEX IF NOT EXISTS idx_shipping_providers_country ON public.shipping_providers(country_id);
CREATE INDEX IF NOT EXISTS idx_shipping_rates_provider ON public.shipping_rates(shipping_provider_id);
CREATE INDEX IF NOT EXISTS idx_shipping_rates_governorate ON public.shipping_rates(governorate_id);
CREATE INDEX IF NOT EXISTS idx_payment_methods_country ON public.payment_methods(country_id);
CREATE INDEX IF NOT EXISTS idx_subscription_plans_country ON public.subscription_plans(country_id);
CREATE INDEX IF NOT EXISTS idx_commission_rules_country ON public.commission_rules(country_id);
CREATE INDEX IF NOT EXISTS idx_business_rules_country ON public.business_rules(country_id);

-- ---------- RLS: public read, super_admin write ----------
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['tax_rules','shipping_providers','shipping_rates','payment_methods','subscription_plans','commission_rules','business_rules'] LOOP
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
