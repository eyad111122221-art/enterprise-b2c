/*
# Country-Aware Geography Core

## Purpose
Establishes the multi-country foundation. Nothing country-specific is ever
hardcoded: countries, currencies, languages, and the geographic hierarchy
(regions -> governorates -> cities) are all rows in these tables, managed from
the Super Admin dashboard. Adding a new country (e.g. Saudi Arabia) is a data
operation, not a code change.

## New Tables

### `countries`
- `id` (uuid, PK)
- `code` (text, unique, not null) — ISO 3166-1 alpha-2, e.g. 'EG', 'SA', 'AE'.
- `name` (text, not null) — display name.
- `name_ar` (text, nullable) — localized Arabic name.
- `status` (text, default 'draft') — 'draft' | 'active' | 'paused'.
- `default_currency_id` (uuid FK -> currencies) — the country's base currency.
- `default_language` (text) — default UI language code for this market.
- `dial_code` (text, nullable) — international dial prefix, e.g. '+20'.
- `is_active` (boolean, default false) — independent of status for quick toggling.
- `display_order` (int, default 0) — admin ordering of country cards.
- `created_at`, `updated_at`.

### `currencies`
- `id` (uuid, PK)
- `code` (text, unique, not null) — ISO 4217, e.g. 'EGP', 'SAR'.
- `name` (text, not null)
- `symbol` (text, not null) — e.g. 'E£', '﷼'.
- `symbol_native` (text, nullable) — native-script symbol.
- `decimal_places` (int, default 2) — precision for display/rounding.
- `exchange_rate_to_usd` (numeric(18,8), default 1) — reference rate, maintained by admin.
- `is_active` (boolean, default true)
- `created_at`, `updated_at`.

### `languages`
- `id` (uuid, PK)
- `code` (text, unique, not null) — BCP-47 style, e.g. 'en', 'ar', 'ar-EG'.
- `name` (text, not null) — English name, e.g. 'Arabic'.
- `name_native` (text, not null) — native name, e.g. 'العربية'.
- `direction` (text, default 'ltr') — 'ltr' | 'rtl'.
- `is_active` (boolean, default true)
- `created_at`, `updated_at`.

### `country_languages` (join: which languages a country supports + default)
- `country_id` (uuid FK -> countries, ON DELETE CASCADE)
- `language_id` (uuid FK -> languages, ON DELETE CASCADE)
- `is_default` (boolean, default false) — one default per country (enforced by partial unique index).
- PRIMARY KEY (country_id, language_id)

### `regions` — top-level geographic division inside a country
- `id` (uuid, PK)
- `country_id` (uuid FK -> countries, ON DELETE CASCADE)
- `name` (text, not null)
- `name_ar` (text, nullable)
- `code` (text, nullable) — admin short code.
- `display_order` (int, default 0)
- `is_active` (boolean, default true)
- `created_at`, `updated_at`.
- UNIQUE (country_id, name)

### `governorates` — second level (Egypt uses "Governorate"; maps cleanly to other countries' provinces/states)
- `id` (uuid, PK)
- `country_id` (uuid FK -> countries, ON DELETE CASCADE)
- `region_id` (uuid FK -> regions, ON DELETE SET NULL, nullable) — optional parent region.
- `name` (text, not null)
- `name_ar` (text, nullable)
- `code` (text, nullable)
- `delivery_available` (boolean, default true)
- `display_order` (int, default 0)
- `is_active` (boolean, default true)
- `created_at`, `updated_at`.
- UNIQUE (country_id, name)

### `cities` — third level (city/town/district)
- `id` (uuid, PK)
- `country_id` (uuid FK -> countries, ON DELETE CASCADE)
- `governorate_id` (uuid FK -> governorates, ON DELETE CASCADE)
- `name` (text, not null)
- `name_ar` (text, nullable)
- `postal_code` (text, nullable)
- `delivery_available` (boolean, default true)
- `display_order` (int, default 0)
- `is_active` (boolean, default true)
- `created_at`, `updated_at`.
- UNIQUE (governorate_id, name)

## Indexes
- countries: code (unique), status, is_active
- currencies: code (unique), is_active
- languages: code (unique), is_active
- regions: country_id
- governorates: country_id, region_id
- cities: governorate_id, country_id

## Security (RLS)
This is a signed-in admin platform. Geography is configuration data that the
marketplace storefront ALSO needs to read (anonymous shoppers pick a city to
see shipping options). Therefore:
- SELECT is open to `anon, authenticated` (public catalogue data).
- INSERT / UPDATE / DELETE restricted to super_admin via `public.is_super_admin()`.
This lets the storefront render country/city selectors without forcing shoppers
to log in, while only super_admin can mutate configuration.

## Important Notes
1. The three-level hierarchy (region -> governorate -> city) covers Egypt's
   structure and generalizes: a "region" can be a state/province in other
   countries, "governorate" the next sub-division, "city" the leaf.
2. `region_id` on governorates is nullable because some countries have a flat
   governorate->city structure with no region layer.
3. `country_languages` enforces exactly one default language per country via a
   partial unique index on `(country_id) WHERE is_default`.
*/

-- ---------- currencies ----------
CREATE TABLE IF NOT EXISTS public.currencies (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code               text UNIQUE NOT NULL,
  name               text NOT NULL,
  symbol             text NOT NULL,
  symbol_native      text,
  decimal_places     integer NOT NULL DEFAULT 2 CHECK (decimal_places >= 0 AND decimal_places <= 4),
  exchange_rate_to_usd numeric(18,8) NOT NULL DEFAULT 1,
  is_active          boolean NOT NULL DEFAULT true,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.currencies ENABLE ROW LEVEL SECURITY;

-- ---------- languages ----------
CREATE TABLE IF NOT EXISTS public.languages (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code         text UNIQUE NOT NULL,
  name         text NOT NULL,
  name_native  text NOT NULL,
  direction    text NOT NULL DEFAULT 'ltr' CHECK (direction IN ('ltr','rtl')),
  is_active    boolean NOT NULL DEFAULT true,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.languages ENABLE ROW LEVEL SECURITY;

-- ---------- countries ----------
CREATE TABLE IF NOT EXISTS public.countries (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code                text UNIQUE NOT NULL,
  name                text NOT NULL,
  name_ar             text,
  status              text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft','active','paused')),
  default_currency_id uuid REFERENCES public.currencies(id) ON DELETE SET NULL,
  default_language    text,
  dial_code           text,
  is_active           boolean NOT NULL DEFAULT false,
  display_order       integer NOT NULL DEFAULT 0,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.countries ENABLE ROW LEVEL SECURITY;

-- ---------- country_languages join ----------
CREATE TABLE IF NOT EXISTS public.country_languages (
  country_id  uuid NOT NULL REFERENCES public.countries(id) ON DELETE CASCADE,
  language_id uuid NOT NULL REFERENCES public.languages(id) ON DELETE CASCADE,
  is_default  boolean NOT NULL DEFAULT false,
  PRIMARY KEY (country_id, language_id)
);
ALTER TABLE public.country_languages ENABLE ROW LEVEL SECURITY;

-- Enforce exactly one default language per country
CREATE UNIQUE INDEX IF NOT EXISTS one_default_language_per_country
  ON public.country_languages (country_id) WHERE is_default;

-- ---------- regions ----------
CREATE TABLE IF NOT EXISTS public.regions (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id    uuid NOT NULL REFERENCES public.countries(id) ON DELETE CASCADE,
  name          text NOT NULL,
  name_ar       text,
  code          text,
  display_order integer NOT NULL DEFAULT 0,
  is_active     boolean NOT NULL DEFAULT true,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  UNIQUE (country_id, name)
);
ALTER TABLE public.regions ENABLE ROW LEVEL SECURITY;

-- ---------- governorates ----------
CREATE TABLE IF NOT EXISTS public.governorates (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id       uuid NOT NULL REFERENCES public.countries(id) ON DELETE CASCADE,
  region_id        uuid REFERENCES public.regions(id) ON DELETE SET NULL,
  name             text NOT NULL,
  name_ar          text,
  code             text,
  delivery_available boolean NOT NULL DEFAULT true,
  display_order    integer NOT NULL DEFAULT 0,
  is_active        boolean NOT NULL DEFAULT true,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (country_id, name)
);
ALTER TABLE public.governorates ENABLE ROW LEVEL SECURITY;

-- ---------- cities ----------
CREATE TABLE IF NOT EXISTS public.cities (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id       uuid NOT NULL REFERENCES public.countries(id) ON DELETE CASCADE,
  governorate_id   uuid NOT NULL REFERENCES public.governorates(id) ON DELETE CASCADE,
  name             text NOT NULL,
  name_ar          text,
  postal_code      text,
  delivery_available boolean NOT NULL DEFAULT true,
  display_order    integer NOT NULL DEFAULT 0,
  is_active        boolean NOT NULL DEFAULT true,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  UNIQUE (governorate_id, name)
);
ALTER TABLE public.cities ENABLE ROW LEVEL SECURITY;

-- ---------- indexes ----------
CREATE INDEX IF NOT EXISTS idx_countries_status ON public.countries(status);
CREATE INDEX IF NOT EXISTS idx_countries_active ON public.countries(is_active);
CREATE INDEX IF NOT EXISTS idx_currencies_active ON public.currencies(is_active);
CREATE INDEX IF NOT EXISTS idx_languages_active ON public.languages(is_active);
CREATE INDEX IF NOT EXISTS idx_regions_country ON public.regions(country_id);
CREATE INDEX IF NOT EXISTS idx_governorates_country ON public.governorates(country_id);
CREATE INDEX IF NOT EXISTS idx_governorates_region ON public.governorates(region_id);
CREATE INDEX IF NOT EXISTS idx_cities_governorate ON public.cities(governorate_id);
CREATE INDEX IF NOT EXISTS idx_cities_country ON public.cities(country_id);

-- ---------- RLS: public read, super_admin write ----------
-- Helper to attach the standard policy set per table
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['currencies','languages','countries','country_languages','regions','governorates','cities'] LOOP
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
