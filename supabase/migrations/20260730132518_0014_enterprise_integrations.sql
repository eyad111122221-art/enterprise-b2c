/*
# Phase 9 — Enterprise Integrations

Modular, adapter-based architecture for payment gateways, shipping carriers,
tax engine, invoice generation, multi-currency exchange, and webhook management.
9 new tables: wallets, wallet_transactions, payment_providers, shipping_carriers,
exchange_rates, webhook_endpoints, webhook_logs, invoice_documents, tax_configurations.
*/

-- ========== wallets ==========
CREATE TABLE IF NOT EXISTS public.wallets (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id    uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  balance     numeric NOT NULL DEFAULT 0,
  currency    text NOT NULL DEFAULT 'EGP',
  is_active   boolean NOT NULL DEFAULT true,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_wallet_owner UNIQUE (owner_id)
);
ALTER TABLE public.wallets ENABLE ROW LEVEL SECURITY;

-- ========== wallet_transactions ==========
CREATE TABLE IF NOT EXISTS public.wallet_transactions (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  wallet_id      uuid NOT NULL REFERENCES public.wallets(id) ON DELETE CASCADE,
  type           text NOT NULL CHECK (type IN ('credit','debit','refund','adjustment')),
  amount         numeric NOT NULL,
  balance_after  numeric NOT NULL,
  reference_type text,
  reference_id   uuid,
  description    text,
  created_by     uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at     timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.wallet_transactions ENABLE ROW LEVEL SECURITY;

-- ========== payment_providers ==========
CREATE TABLE IF NOT EXISTS public.payment_providers (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key               text NOT NULL UNIQUE,
  name              text NOT NULL,
  is_enabled        boolean NOT NULL DEFAULT false,
  is_live_mode      boolean NOT NULL DEFAULT false,
  config            jsonb NOT NULL DEFAULT '{}'::jsonb,
  supported_methods text[] NOT NULL DEFAULT '{}'::text[],
  display_order     integer NOT NULL DEFAULT 0,
  icon              text,
  updated_by        uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.payment_providers ENABLE ROW LEVEL SECURITY;

-- ========== shipping_carriers ==========
CREATE TABLE IF NOT EXISTS public.shipping_carriers (
  id                 uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key                text NOT NULL UNIQUE,
  name               text NOT NULL,
  is_enabled         boolean NOT NULL DEFAULT false,
  is_live_mode       boolean NOT NULL DEFAULT false,
  config             jsonb NOT NULL DEFAULT '{}'::jsonb,
  supported_services text[] NOT NULL DEFAULT '{}'::text[],
  base_rate          numeric NOT NULL DEFAULT 0,
  rate_per_kg        numeric NOT NULL DEFAULT 0,
  rate_per_km        numeric NOT NULL DEFAULT 0,
  display_order      integer NOT NULL DEFAULT 0,
  icon               text,
  updated_by         uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at         timestamptz NOT NULL DEFAULT now(),
  updated_at         timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.shipping_carriers ENABLE ROW LEVEL SECURITY;

-- ========== exchange_rates ==========
CREATE TABLE IF NOT EXISTS public.exchange_rates (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  base_currency  text NOT NULL,
  quote_currency text NOT NULL,
  rate           numeric NOT NULL,
  source         text NOT NULL DEFAULT 'manual' CHECK (source IN ('manual','api')),
  recorded_at    timestamptz NOT NULL DEFAULT now(),
  created_at     timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT uq_exchange_pair UNIQUE (base_currency, quote_currency)
);
ALTER TABLE public.exchange_rates ENABLE ROW LEVEL SECURITY;

-- ========== webhook_endpoints ==========
CREATE TABLE IF NOT EXISTS public.webhook_endpoints (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_key text NOT NULL,
  url_path     text NOT NULL UNIQUE,
  secret       text,
  is_active    boolean NOT NULL DEFAULT true,
  description  text,
  events       text[] NOT NULL DEFAULT '{}'::text[],
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.webhook_endpoints ENABLE ROW LEVEL SECURITY;

-- ========== webhook_logs ==========
CREATE TABLE IF NOT EXISTS public.webhook_logs (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  endpoint_id   uuid NOT NULL REFERENCES public.webhook_endpoints(id) ON DELETE CASCADE,
  provider_key  text NOT NULL,
  event_type    text,
  payload       jsonb NOT NULL DEFAULT '{}'::jsonb,
  status        text NOT NULL DEFAULT 'received' CHECK (status IN ('received','processed','failed','ignored')),
  error_message text,
  processed_at  timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.webhook_logs ENABLE ROW LEVEL SECURITY;

-- ========== invoice_documents ==========
CREATE TABLE IF NOT EXISTS public.invoice_documents (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  invoice_type        text NOT NULL CHECK (invoice_type IN ('customer','merchant','dropshipper','factory')),
  invoice_number      text NOT NULL,
  entity_id           uuid NOT NULL,
  entity_type         text NOT NULL,
  provider_invoice_id uuid,
  storage_path        text,
  file_url            text,
  status              text NOT NULL DEFAULT 'generated' CHECK (status IN ('generated','sent','failed')),
  metadata            jsonb NOT NULL DEFAULT '{}'::jsonb,
  generated_by        uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.invoice_documents ENABLE ROW LEVEL SECURITY;

-- ========== tax_configurations ==========
CREATE TABLE IF NOT EXISTS public.tax_configurations (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  country_id           uuid NOT NULL REFERENCES public.countries(id) ON DELETE CASCADE,
  name                 text NOT NULL,
  rate_percent         numeric NOT NULL,
  tax_type             text NOT NULL DEFAULT 'vat' CHECK (tax_type IN ('vat','sales_tax','custom')),
  applies_to_shipping  boolean NOT NULL DEFAULT false,
  is_enabled           boolean NOT NULL DEFAULT true,
  min_amount           numeric,
  max_amount           numeric,
  metadata             jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.tax_configurations ENABLE ROW LEVEL SECURITY;

-- ========== Indexes ==========
CREATE INDEX IF NOT EXISTS idx_wallets_owner ON public.wallets(owner_id);
CREATE INDEX IF NOT EXISTS idx_wallet_transactions_wallet ON public.wallet_transactions(wallet_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_providers_enabled ON public.payment_providers(is_enabled, display_order);
CREATE INDEX IF NOT EXISTS idx_shipping_carriers_enabled ON public.shipping_carriers(is_enabled, display_order);
CREATE INDEX IF NOT EXISTS idx_exchange_rates_pair ON public.exchange_rates(base_currency, quote_currency);
CREATE INDEX IF NOT EXISTS idx_webhook_logs_endpoint ON public.webhook_logs(endpoint_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_webhook_logs_provider ON public.webhook_logs(provider_key, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_invoice_documents_entity ON public.invoice_documents(entity_type, entity_id);
CREATE INDEX IF NOT EXISTS idx_tax_config_country ON public.tax_configurations(country_id, is_enabled);

-- ========== RLS: wallets ==========
DROP POLICY IF EXISTS "wallets_select_own" ON public.wallets;
CREATE POLICY "wallets_select_own" ON public.wallets FOR SELECT TO authenticated
  USING (owner_id = auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS "wallets_insert_own" ON public.wallets;
CREATE POLICY "wallets_insert_own" ON public.wallets FOR INSERT TO authenticated
  WITH CHECK (owner_id = auth.uid() OR public.is_admin());
DROP POLICY IF EXISTS "wallets_update_own" ON public.wallets;
CREATE POLICY "wallets_update_own" ON public.wallets FOR UPDATE TO authenticated
  USING (owner_id = auth.uid() OR public.is_admin())
  WITH CHECK (owner_id = auth.uid() OR public.is_admin());

-- ========== RLS: wallet_transactions ==========
DROP POLICY IF EXISTS "wallet_transactions_select" ON public.wallet_transactions;
CREATE POLICY "wallet_transactions_select" ON public.wallet_transactions FOR SELECT TO authenticated
  USING (public.is_admin() OR EXISTS (SELECT 1 FROM public.wallets w WHERE w.id = wallet_id AND w.owner_id = auth.uid()));
DROP POLICY IF EXISTS "wallet_transactions_any_insert" ON public.wallet_transactions;
CREATE POLICY "wallet_transactions_any_insert" ON public.wallet_transactions FOR INSERT TO authenticated WITH CHECK (true);

-- ========== RLS: payment_providers ==========
DROP POLICY IF EXISTS "payment_providers_select" ON public.payment_providers;
CREATE POLICY "payment_providers_select" ON public.payment_providers FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "payment_providers_admin_insert" ON public.payment_providers;
CREATE POLICY "payment_providers_admin_insert" ON public.payment_providers FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "payment_providers_admin_update" ON public.payment_providers;
CREATE POLICY "payment_providers_admin_update" ON public.payment_providers FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "payment_providers_admin_delete" ON public.payment_providers;
CREATE POLICY "payment_providers_admin_delete" ON public.payment_providers FOR DELETE TO authenticated USING (public.is_admin());

-- ========== RLS: shipping_carriers ==========
DROP POLICY IF EXISTS "shipping_carriers_select" ON public.shipping_carriers;
CREATE POLICY "shipping_carriers_select" ON public.shipping_carriers FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "shipping_carriers_admin_insert" ON public.shipping_carriers;
CREATE POLICY "shipping_carriers_admin_insert" ON public.shipping_carriers FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "shipping_carriers_admin_update" ON public.shipping_carriers;
CREATE POLICY "shipping_carriers_admin_update" ON public.shipping_carriers FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "shipping_carriers_admin_delete" ON public.shipping_carriers;
CREATE POLICY "shipping_carriers_admin_delete" ON public.shipping_carriers FOR DELETE TO authenticated USING (public.is_admin());

-- ========== RLS: exchange_rates ==========
DROP POLICY IF EXISTS "exchange_rates_select" ON public.exchange_rates;
CREATE POLICY "exchange_rates_select" ON public.exchange_rates FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "exchange_rates_admin_insert" ON public.exchange_rates;
CREATE POLICY "exchange_rates_admin_insert" ON public.exchange_rates FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "exchange_rates_admin_update" ON public.exchange_rates;
CREATE POLICY "exchange_rates_admin_update" ON public.exchange_rates FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "exchange_rates_admin_delete" ON public.exchange_rates;
CREATE POLICY "exchange_rates_admin_delete" ON public.exchange_rates FOR DELETE TO authenticated USING (public.is_admin());

-- ========== RLS: webhook_endpoints (admin only) ==========
DROP POLICY IF EXISTS "webhook_endpoints_admin_select" ON public.webhook_endpoints;
CREATE POLICY "webhook_endpoints_admin_select" ON public.webhook_endpoints FOR SELECT TO authenticated USING (public.is_admin());
DROP POLICY IF EXISTS "webhook_endpoints_admin_insert" ON public.webhook_endpoints;
CREATE POLICY "webhook_endpoints_admin_insert" ON public.webhook_endpoints FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "webhook_endpoints_admin_update" ON public.webhook_endpoints;
CREATE POLICY "webhook_endpoints_admin_update" ON public.webhook_endpoints FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "webhook_endpoints_admin_delete" ON public.webhook_endpoints;
CREATE POLICY "webhook_endpoints_admin_delete" ON public.webhook_endpoints FOR DELETE TO authenticated USING (public.is_admin());

-- ========== RLS: webhook_logs ==========
DROP POLICY IF EXISTS "webhook_logs_admin_select" ON public.webhook_logs;
CREATE POLICY "webhook_logs_admin_select" ON public.webhook_logs FOR SELECT TO authenticated USING (public.is_admin());
DROP POLICY IF EXISTS "webhook_logs_any_insert" ON public.webhook_logs;
CREATE POLICY "webhook_logs_any_insert" ON public.webhook_logs FOR INSERT TO authenticated WITH CHECK (true);

-- ========== RLS: invoice_documents ==========
DROP POLICY IF EXISTS "invoice_documents_select" ON public.invoice_documents;
CREATE POLICY "invoice_documents_select" ON public.invoice_documents FOR SELECT TO authenticated
  USING (public.is_admin() OR generated_by = auth.uid());
DROP POLICY IF EXISTS "invoice_documents_any_insert" ON public.invoice_documents;
CREATE POLICY "invoice_documents_any_insert" ON public.invoice_documents FOR INSERT TO authenticated WITH CHECK (true);

-- ========== RLS: tax_configurations ==========
DROP POLICY IF EXISTS "tax_config_select" ON public.tax_configurations;
CREATE POLICY "tax_config_select" ON public.tax_configurations FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "tax_config_admin_insert" ON public.tax_configurations;
CREATE POLICY "tax_config_admin_insert" ON public.tax_configurations FOR INSERT TO authenticated WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "tax_config_admin_update" ON public.tax_configurations;
CREATE POLICY "tax_config_admin_update" ON public.tax_configurations FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS "tax_config_admin_delete" ON public.tax_configurations;
CREATE POLICY "tax_config_admin_delete" ON public.tax_configurations FOR DELETE TO authenticated USING (public.is_admin());

-- ========== Seeds: payment_providers ==========
INSERT INTO public.payment_providers (key, name, is_enabled, supported_methods, display_order, config)
VALUES
  ('paymob', 'Paymob', true, ARRAY['card','wallet','kiosk'], 1, '{"merchant_id":"","integration_id":""}'::jsonb),
  ('fawry', 'Fawry', true, ARRAY['cod','fawry_pay','kiosk'], 2, '{"merchant_code":""}'::jsonb),
  ('cod', 'Cash on Delivery', true, ARRAY['cod'], 5, '{}'::jsonb),
  ('wallet', 'Wallet', false, ARRAY['wallet'], 6, '{}'::jsonb),
  ('stripe', 'Stripe', false, ARRAY['card'], 3, '{"publishable_key":""}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- ========== Seeds: shipping_carriers ==========
INSERT INTO public.shipping_carriers (key, name, is_enabled, supported_services, display_order, base_rate, rate_per_kg, config)
VALUES
  ('bosta', 'Bosta', true, ARRAY['standard','express','same_day','return'], 1, 30, 5, '{"pickup_address":""}'::jsonb),
  ('aramex', 'Aramex', true, ARRAY['express','standard','international'], 2, 50, 10, '{"account_number":""}'::jsonb),
  ('dhl', 'DHL', false, ARRAY['express','international'], 3, 80, 15, '{}'::jsonb),
  ('custom', 'Custom Shipping', true, ARRAY['standard'], 4, 25, 0, '{}'::jsonb)
ON CONFLICT (key) DO NOTHING;

-- ========== Seeds: webhook_endpoints ==========
INSERT INTO public.webhook_endpoints (provider_key, url_path, is_active, description, events)
VALUES
  ('paymob', 'paymob', true, 'Paymob payment webhook', ARRAY['transaction.paid','transaction.failed','transaction.refunded']),
  ('fawry', 'fawry', true, 'Fawry payment webhook', ARRAY['payment.completed','payment.failed','payment.expired']),
  ('bosta', 'bosta', true, 'Bosta shipment tracking webhook', ARRAY['shipment.created','shipment.delivered','shipment.returned']),
  ('aramex', 'aramex', true, 'Aramex shipment tracking webhook', ARRAY['shipment.picked_up','shipment.delivered','shipment.exception'])
ON CONFLICT (url_path) DO NOTHING;

-- ========== Seeds: tax_configurations (Egypt VAT) ==========
INSERT INTO public.tax_configurations (country_id, name, rate_percent, tax_type, is_enabled)
SELECT c.id, 'VAT 14%', 14.0, 'vat', true
FROM public.countries c
WHERE c.code = 'EG'
AND NOT EXISTS (SELECT 1 FROM public.tax_configurations tc WHERE tc.country_id = c.id);

-- ========== Seeds: exchange_rates ==========
INSERT INTO public.exchange_rates (base_currency, quote_currency, rate, source)
VALUES
  ('EGP', 'USD', 0.021, 'manual'),
  ('EGP', 'EUR', 0.019, 'manual'),
  ('EGP', 'SAR', 0.079, 'manual'),
  ('USD', 'EGP', 48.5, 'manual'),
  ('EUR', 'EGP', 52.3, 'manual'),
  ('SAR', 'EGP', 12.7, 'manual')
ON CONFLICT (base_currency, quote_currency) DO NOTHING;
