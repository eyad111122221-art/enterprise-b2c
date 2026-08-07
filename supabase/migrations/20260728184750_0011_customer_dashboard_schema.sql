/*
# Phase 6 — Customer Dashboard Schema

## Purpose
Adds the complete data layer for the Customer Dashboard: shipping addresses,
database-synced wishlist, shopping cart, orders with line items, returns/refund
requests, product reviews & ratings, notifications, support tickets with
messages, and per-customer settings. Customers are the end buyers who purchase
products they discover on the public marketplace.

## New Functions
- `public.get_customer_id()` — SECURITY DEFINER. Returns the UUID of the
  customer's profile that the calling user owns. Customers don't have employees,
  so this is simpler than factory/merchant/dropshipper.

## New Tables

### `customer_addresses` — shipping/billing addresses
- `id` (uuid PK)
- `customer_id` (uuid FK -> profiles ON DELETE CASCADE)
- `label` (text) — e.g. "Home", "Office"
- `recipient_name` (text), `phone` (text)
- `address_line1` (text), `address_line2` (text, nullable)
- `city_id`, `governorate_id`, `country_id` (uuid FKs, nullable)
- `postal_code` (text, nullable), `is_default` (boolean, default false)
- `created_at`, `updated_at`

### `customer_wishlist` — database-synced wishlist (replaces localStorage for customers)
- `id` (uuid PK)
- `customer_id` (uuid FK -> profiles ON DELETE CASCADE)
- `product_id` (uuid FK -> products ON DELETE CASCADE)
- `created_at`
- UNIQUE (customer_id, product_id)

### `customer_cart` — shopping cart line items
- `id` (uuid PK)
- `customer_id` (uuid FK -> profiles ON DELETE CASCADE)
- `product_id` (uuid FK -> products ON DELETE CASCADE)
- `factory_id` (uuid FK -> profiles ON DELETE CASCADE) — denormalized
- `quantity` (integer, default 1, CHECK > 0)
- `unit_price` (numeric(12,2), default 0) — snapshot of product price at add time
- `created_at`, `updated_at`
- UNIQUE (customer_id, product_id)

### `customer_orders` — customer orders
- `id` (uuid PK)
- `order_number` (text) — human-readable, e.g. CO-001
- `customer_id` (uuid FK -> profiles ON DELETE CASCADE)
- `address_id` (uuid FK -> customer_addresses ON DELETE SET NULL, nullable)
- `shipping_address_snapshot` (jsonb, nullable) — frozen copy of address at order time
- `status` (text, default 'pending') — 'pending'|'confirmed'|'processing'|'shipped'|'delivered'|'cancelled'|'returned'
- `subtotal` (numeric(12,2), default 0)
- `shipping_amount` (numeric(12,2), default 0)
- `discount_amount` (numeric(12,2), default 0)
- `total` (numeric(12,2), default 0)
- `currency_id` (uuid FK -> currencies, nullable)
- `payment_method` (text, nullable) — 'cod'|'card'|'bank_transfer' (no gateway integration yet)
- `payment_status` (text, default 'unpaid') — 'unpaid'|'paid'|'refunded'|'pending'
- `notes` (text, nullable)
- `created_at`, `updated_at`
- UNIQUE (customer_id, order_number)

### `customer_order_items` — line items in a customer order
- `id` (uuid PK)
- `order_id` (uuid FK -> customer_orders ON DELETE CASCADE)
- `product_id` (uuid FK -> products ON DELETE SET NULL, nullable)
- `factory_id` (uuid FK -> profiles ON DELETE SET NULL, nullable)
- `product_name` (text) — snapshot
- `product_image` (text, nullable) — snapshot
- `quantity` (integer, default 1)
- `unit_price` (numeric(12,2), default 0)
- `line_total` (numeric(12,2), default 0)
- `created_at`

### `customer_returns` — return/refund requests
- `id` (uuid PK)
- `customer_id` (uuid FK -> profiles ON DELETE CASCADE)
- `order_id` (uuid FK -> customer_orders ON DELETE CASCADE)
- `order_item_id` (uuid FK -> customer_order_items ON DELETE CASCADE, nullable) — specific item or whole order
- `type` (text, default 'return') — 'return'|'refund'|'exchange'
- `reason` (text) — why
- `status` (text, default 'pending') — 'pending'|'approved'|'rejected'|'completed'
- `admin_notes` (text, nullable) — response from admin/factory
- `refund_amount` (numeric(12,2), default 0)
- `created_at`, `updated_at`

### `customer_reviews` — product reviews & ratings
- `id` (uuid PK)
- `customer_id` (uuid FK -> profiles ON DELETE CASCADE)
- `product_id` (uuid FK -> products ON DELETE CASCADE)
- `order_id` (uuid FK -> customer_orders ON DELETE SET NULL, nullable) — to verify purchase
- `rating` (integer, CHECK 1-5)
- `title` (text, nullable), `body` (text, nullable)
- `is_verified_purchase` (boolean, default false)
- `created_at`, `updated_at`
- UNIQUE (customer_id, product_id) — one review per product per customer

### `customer_notifications` — in-app notifications
- `id` (uuid PK)
- `customer_id` (uuid FK -> profiles ON DELETE CASCADE)
- `type` (text) — 'order'|'return'|'review'|'system'|'shipping'
- `title` (text), `body` (text, nullable)
- `link` (text, nullable) — section to navigate to
- `read_at` (timestamptz, nullable)
- `created_at`

### `customer_support_tickets` — support ticket header
- `id` (uuid PK)
- `customer_id` (uuid FK -> profiles ON DELETE CASCADE)
- `ticket_number` (text) — e.g. ST-001
- `subject` (text)
- `category` (text, nullable) — 'order'|'payment'|'product'|'shipping'|'account'|'other'
- `priority` (text, default 'normal') — 'low'|'normal'|'high'|'urgent'
- `status` (text, default 'open') — 'open'|'answered'|'closed'
- `created_at`, `updated_at`
- UNIQUE (customer_id, ticket_number)

### `customer_support_messages` — messages in a support ticket
- `id` (uuid PK)
- `ticket_id` (uuid FK -> customer_support_tickets ON DELETE CASCADE)
- `sender_type` (text) — 'customer'|'admin'
- `sender_id` (uuid FK -> profiles ON DELETE SET NULL, nullable)
- `body` (text)
- `read_at` (timestamptz, nullable)
- `created_at`

### `customer_settings` — per-customer preferences (one row, UNIQUE)
- `id` (uuid PK)
- `customer_id` (uuid FK -> profiles ON DELETE CASCADE, unique)
- `default_currency_id` (uuid FK -> currencies, nullable)
- `default_address_id` (uuid FK -> customer_addresses ON DELETE SET NULL, nullable)
- `notification_email` (boolean, default true)
- `notification_sms` (boolean, default false)
- `notification_push` (boolean, default true)
- `language_preference` (text, nullable) — 'en'|'ar'
- `created_at`, `updated_at`

## Security (RLS)
- All customer-scoped tables use `customer_id = get_customer_id()`.
- customer_order_items scoped through parent order's customer_id.
- customer_support_messages scoped through parent ticket's customer_id.
- Product reviews are readable by everyone (anon, authenticated) so they show
  on the public marketplace — but only the review owner can modify/delete.
*/
-- ---------- customer_addresses ----------
CREATE TABLE IF NOT EXISTS public.customer_addresses (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id   uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  label         text NOT NULL DEFAULT 'Home',
  recipient_name text NOT NULL,
  phone         text,
  address_line1 text NOT NULL,
  address_line2 text,
  city_id       uuid REFERENCES public.cities(id) ON DELETE SET NULL,
  governorate_id uuid REFERENCES public.governorates(id) ON DELETE SET NULL,
  country_id    uuid REFERENCES public.countries(id) ON DELETE SET NULL,
  postal_code   text,
  is_default    boolean NOT NULL DEFAULT false,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.customer_addresses ENABLE ROW LEVEL SECURITY;

-- ---------- customer_wishlist ----------
CREATE TABLE IF NOT EXISTS public.customer_wishlist (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id  uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (customer_id, product_id)
);
ALTER TABLE public.customer_wishlist ENABLE ROW LEVEL SECURITY;

-- ---------- customer_cart ----------
CREATE TABLE IF NOT EXISTS public.customer_cart (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id  uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  factory_id  uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  quantity    integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price  numeric(12,2) NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (customer_id, product_id)
);
ALTER TABLE public.customer_cart ENABLE ROW LEVEL SECURITY;

-- ---------- customer_orders ----------
CREATE TABLE IF NOT EXISTS public.customer_orders (
  id                      uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number            text NOT NULL,
  customer_id             uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  address_id              uuid REFERENCES public.customer_addresses(id) ON DELETE SET NULL,
  shipping_address_snapshot jsonb,
  status                  text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','processing','shipped','delivered','cancelled','returned')),
  subtotal                numeric(12,2) NOT NULL DEFAULT 0,
  shipping_amount         numeric(12,2) NOT NULL DEFAULT 0,
  discount_amount         numeric(12,2) NOT NULL DEFAULT 0,
  total                   numeric(12,2) NOT NULL DEFAULT 0,
  currency_id             uuid REFERENCES public.currencies(id) ON DELETE SET NULL,
  payment_method          text CHECK (payment_method IS NULL OR payment_method IN ('cod','card','bank_transfer')),
  payment_status          text NOT NULL DEFAULT 'unpaid' CHECK (payment_status IN ('unpaid','paid','refunded','pending')),
  notes                   text,
  created_at              timestamptz NOT NULL DEFAULT now(),
  updated_at              timestamptz NOT NULL DEFAULT now(),
  UNIQUE (customer_id, order_number)
);
ALTER TABLE public.customer_orders ENABLE ROW LEVEL SECURITY;

-- ---------- customer_order_items ----------
CREATE TABLE IF NOT EXISTS public.customer_order_items (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id      uuid NOT NULL REFERENCES public.customer_orders(id) ON DELETE CASCADE,
  product_id    uuid REFERENCES public.products(id) ON DELETE SET NULL,
  factory_id    uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  product_name  text NOT NULL,
  product_image text,
  quantity      integer NOT NULL DEFAULT 1,
  unit_price    numeric(12,2) NOT NULL DEFAULT 0,
  line_total    numeric(12,2) NOT NULL DEFAULT 0,
  created_at    timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.customer_order_items ENABLE ROW LEVEL SECURITY;

-- ---------- customer_returns ----------
CREATE TABLE IF NOT EXISTS public.customer_returns (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id   uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  order_id      uuid NOT NULL REFERENCES public.customer_orders(id) ON DELETE CASCADE,
  order_item_id uuid REFERENCES public.customer_order_items(id) ON DELETE CASCADE,
  type          text NOT NULL DEFAULT 'return' CHECK (type IN ('return','refund','exchange')),
  reason        text NOT NULL,
  status        text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','completed')),
  admin_notes   text,
  refund_amount numeric(12,2) NOT NULL DEFAULT 0,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.customer_returns ENABLE ROW LEVEL SECURITY;

-- ---------- customer_reviews ----------
CREATE TABLE IF NOT EXISTS public.customer_reviews (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id         uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id          uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  order_id            uuid REFERENCES public.customer_orders(id) ON DELETE SET NULL,
  rating              integer NOT NULL CHECK (rating >= 1 AND rating <= 5),
  title               text,
  body                text,
  is_verified_purchase boolean NOT NULL DEFAULT false,
  created_at          timestamptz NOT NULL DEFAULT now(),
  updated_at          timestamptz NOT NULL DEFAULT now(),
  UNIQUE (customer_id, product_id)
);
ALTER TABLE public.customer_reviews ENABLE ROW LEVEL SECURITY;

-- ---------- customer_notifications ----------
CREATE TABLE IF NOT EXISTS public.customer_notifications (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  type        text NOT NULL DEFAULT 'system',
  title       text NOT NULL,
  body        text,
  link        text,
  read_at     timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.customer_notifications ENABLE ROW LEVEL SECURITY;

-- ---------- customer_support_tickets ----------
CREATE TABLE IF NOT EXISTS public.customer_support_tickets (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id  uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  ticket_number text NOT NULL,
  subject      text NOT NULL,
  category     text CHECK (category IS NULL OR category IN ('order','payment','product','shipping','account','other')),
  priority     text NOT NULL DEFAULT 'normal' CHECK (priority IN ('low','normal','high','urgent')),
  status       text NOT NULL DEFAULT 'open' CHECK (status IN ('open','answered','closed')),
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  UNIQUE (customer_id, ticket_number)
);
ALTER TABLE public.customer_support_tickets ENABLE ROW LEVEL SECURITY;

-- ---------- customer_support_messages ----------
CREATE TABLE IF NOT EXISTS public.customer_support_messages (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id   uuid NOT NULL REFERENCES public.customer_support_tickets(id) ON DELETE CASCADE,
  sender_type text NOT NULL DEFAULT 'customer' CHECK (sender_type IN ('customer','admin')),
  sender_id   uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  body        text NOT NULL,
  read_at     timestamptz,
  created_at  timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.customer_support_messages ENABLE ROW LEVEL SECURITY;

-- ---------- customer_settings ----------
CREATE TABLE IF NOT EXISTS public.customer_settings (
  id                     uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id            uuid NOT NULL UNIQUE REFERENCES public.profiles(id) ON DELETE CASCADE,
  default_currency_id    uuid REFERENCES public.currencies(id) ON DELETE SET NULL,
  default_address_id     uuid REFERENCES public.customer_addresses(id) ON DELETE SET NULL,
  notification_email     boolean NOT NULL DEFAULT true,
  notification_sms       boolean NOT NULL DEFAULT false,
  notification_push      boolean NOT NULL DEFAULT true,
  language_preference    text CHECK (language_preference IS NULL OR language_preference IN ('en','ar')),
  created_at             timestamptz NOT NULL DEFAULT now(),
  updated_at             timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.customer_settings ENABLE ROW LEVEL SECURITY;

-- ---------- helper: get_customer_id ----------
CREATE OR REPLACE FUNCTION public.get_customer_id()
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT id FROM public.profiles WHERE id = auth.uid() AND account_type = 'customer';
$$;

-- ---------- indexes ----------
CREATE INDEX IF NOT EXISTS idx_customer_addresses_customer ON public.customer_addresses(customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_wishlist_customer ON public.customer_wishlist(customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_cart_customer ON public.customer_cart(customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_orders_customer ON public.customer_orders(customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_orders_status ON public.customer_orders(status);
CREATE INDEX IF NOT EXISTS idx_customer_order_items_order ON public.customer_order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_customer_returns_customer ON public.customer_returns(customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_reviews_product ON public.customer_reviews(product_id);
CREATE INDEX IF NOT EXISTS idx_customer_notifications_customer ON public.customer_notifications(customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_support_tickets_customer ON public.customer_support_tickets(customer_id);
CREATE INDEX IF NOT EXISTS idx_customer_support_messages_ticket ON public.customer_support_messages(ticket_id);

-- ---------- RLS: customer-scoped tables ----------
DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['customer_addresses','customer_wishlist','customer_cart','customer_orders','customer_returns','customer_notifications','customer_support_tickets','customer_settings'] LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I;', t || '_select', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR SELECT TO authenticated USING (customer_id = public.get_customer_id());', t || '_select', t);

    EXECUTE format('DROP POLICY IF EXISTS %I ON %I;', t || '_insert', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR INSERT TO authenticated WITH CHECK (customer_id = public.get_customer_id());', t || '_insert', t);

    EXECUTE format('DROP POLICY IF EXISTS %I ON %I;', t || '_update', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR UPDATE TO authenticated USING (customer_id = public.get_customer_id()) WITH CHECK (customer_id = public.get_customer_id());', t || '_update', t);

    EXECUTE format('DROP POLICY IF EXISTS %I ON %I;', t || '_delete', t);
    EXECUTE format('CREATE POLICY %I ON %I FOR DELETE TO authenticated USING (customer_id = public.get_customer_id());', t || '_delete', t);
  END LOOP;
END $$;

-- ---------- RLS: customer_order_items (scoped through parent order) ----------
DROP POLICY IF EXISTS "customer_order_items_select" ON public.customer_order_items;
CREATE POLICY "customer_order_items_select"
  ON public.customer_order_items FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.customer_orders o WHERE o.id = order_id AND o.customer_id = public.get_customer_id()));

DROP POLICY IF EXISTS "customer_order_items_insert" ON public.customer_order_items;
CREATE POLICY "customer_order_items_insert"
  ON public.customer_order_items FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.customer_orders o WHERE o.id = order_id AND o.customer_id = public.get_customer_id()));

DROP POLICY IF EXISTS "customer_order_items_delete" ON public.customer_order_items;
CREATE POLICY "customer_order_items_delete"
  ON public.customer_order_items FOR DELETE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.customer_orders o WHERE o.id = order_id AND o.customer_id = public.get_customer_id()));

-- ---------- RLS: customer_support_messages (scoped through parent ticket) ----------
DROP POLICY IF EXISTS "customer_support_messages_select" ON public.customer_support_messages;
CREATE POLICY "customer_support_messages_select"
  ON public.customer_support_messages FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.customer_support_tickets t WHERE t.id = ticket_id AND t.customer_id = public.get_customer_id()));

DROP POLICY IF EXISTS "customer_support_messages_insert" ON public.customer_support_messages;
CREATE POLICY "customer_support_messages_insert"
  ON public.customer_support_messages FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.customer_support_tickets t WHERE t.id = ticket_id AND t.customer_id = public.get_customer_id()));

-- ---------- RLS: customer_reviews — public read, owner write ----------
DROP POLICY IF EXISTS "customer_reviews_public_select" ON public.customer_reviews;
CREATE POLICY "customer_reviews_public_select"
  ON public.customer_reviews FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "customer_reviews_insert" ON public.customer_reviews;
CREATE POLICY "customer_reviews_insert"
  ON public.customer_reviews FOR INSERT TO authenticated
  WITH CHECK (customer_id = public.get_customer_id());

DROP POLICY IF EXISTS "customer_reviews_update" ON public.customer_reviews;
CREATE POLICY "customer_reviews_update"
  ON public.customer_reviews FOR UPDATE TO authenticated
  USING (customer_id = public.get_customer_id()) WITH CHECK (customer_id = public.get_customer_id());

DROP POLICY IF EXISTS "customer_reviews_delete" ON public.customer_reviews;
CREATE POLICY "customer_reviews_delete"
  ON public.customer_reviews FOR DELETE TO authenticated
  USING (customer_id = public.get_customer_id());
