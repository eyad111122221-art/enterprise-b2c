/*
# Phase 9.5 — Performance: add missing FK indexes
Adds covering indexes for frequently queried foreign keys.
All column names verified against the actual schema.
*/

-- customer_order_items
CREATE INDEX IF NOT EXISTS idx_customer_order_items_product_id ON public.customer_order_items(product_id);
CREATE INDEX IF NOT EXISTS idx_customer_order_items_factory_id ON public.customer_order_items(factory_id);

-- factory_order_items
CREATE INDEX IF NOT EXISTS idx_factory_order_items_product_id ON public.factory_order_items(product_id);

-- dropshipper_order_items
CREATE INDEX IF NOT EXISTS idx_dropshipper_order_items_order_id ON public.dropshipper_order_items(order_id);

-- merchant_orders
CREATE INDEX IF NOT EXISTS idx_merchant_orders_factory_id ON public.merchant_orders(factory_id);

-- merchant_invoices
CREATE INDEX IF NOT EXISTS idx_merchant_invoices_merchant_id ON public.merchant_invoices(merchant_id);
CREATE INDEX IF NOT EXISTS idx_merchant_invoices_factory_id ON public.merchant_invoices(factory_id);

-- merchant_messages
CREATE INDEX IF NOT EXISTS idx_merchant_messages_sender_id ON public.merchant_messages(sender_id);

-- customer_returns
CREATE INDEX IF NOT EXISTS idx_customer_returns_order_id ON public.customer_returns(order_id);

-- customer_reviews
CREATE INDEX IF NOT EXISTS idx_customer_reviews_product_id ON public.customer_reviews(product_id);

-- customer_cart
CREATE INDEX IF NOT EXISTS idx_customer_cart_product_id ON public.customer_cart(product_id);

-- customer_invoices
CREATE INDEX IF NOT EXISTS idx_customer_invoices_currency_id ON public.customer_invoices(currency_id);

-- dropshipper_imports
CREATE INDEX IF NOT EXISTS idx_dropshipper_imports_factory_id ON public.dropshipper_imports(factory_id);

-- rfq_items
CREATE INDEX IF NOT EXISTS idx_rfq_items_product_id ON public.rfq_items(product_id);

-- error_logs
CREATE INDEX IF NOT EXISTS idx_error_logs_user_id ON public.error_logs(user_id);

-- activity_feed
CREATE INDEX IF NOT EXISTS idx_activity_feed_actor_id ON public.activity_feed(actor_id);

-- background_jobs
CREATE INDEX IF NOT EXISTS idx_background_jobs_created_by ON public.background_jobs(created_by);

-- coupons
CREATE INDEX IF NOT EXISTS idx_coupons_created_by ON public.coupons(created_by);
CREATE INDEX IF NOT EXISTS idx_coupon_usages_order_id ON public.coupon_usages(order_id);

-- settings tables
CREATE INDEX IF NOT EXISTS idx_factory_settings_factory_id ON public.factory_settings(factory_id);
CREATE INDEX IF NOT EXISTS idx_merchant_settings_merchant_id ON public.merchant_settings(merchant_id);
CREATE INDEX IF NOT EXISTS idx_dropshipper_settings_dropshipper_id ON public.dropshipper_settings(dropshipper_id);
CREATE INDEX IF NOT EXISTS idx_customer_settings_customer_id ON public.customer_settings(customer_id);

-- products (additional indexes for FK coverage)
CREATE INDEX IF NOT EXISTS idx_products_category_id ON public.products(category_id);
CREATE INDEX IF NOT EXISTS idx_products_brand_id ON public.products(brand_id);

-- profiles
CREATE INDEX IF NOT EXISTS idx_profiles_country_id ON public.profiles(country_id);
CREATE INDEX IF NOT EXISTS idx_profiles_city_id ON public.profiles(city_id);

-- customer_addresses
CREATE INDEX IF NOT EXISTS idx_customer_addresses_country_id ON public.customer_addresses(country_id);
CREATE INDEX IF NOT EXISTS idx_customer_addresses_governorate_id ON public.customer_addresses(governorate_id);
CREATE INDEX IF NOT EXISTS idx_customer_addresses_city_id ON public.customer_addresses(city_id);
