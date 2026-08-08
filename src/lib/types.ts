export type Role = "super_admin" | "admin" | "user";

export type AccountType = "customer" | "merchant" | "factory" | "dropshipper" | "admin";

export type ApprovalStatus = "approved" | "pending" | "rejected" | "suspended";

export type PreferredLanguage = "en" | "ar";

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  phone: string | null;
  role: Role;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  account_type: AccountType;
  approval_status: ApprovalStatus;
  preferred_language: PreferredLanguage;
  company_name: string | null;
  company_type: string | null;
  business_license: string | null;
  tax_id: string | null;
  address: string | null;
  city_id: string | null;
  governorate_id: string | null;
  country_id: string | null;
  website: string | null;
  rejection_reason: string | null;
  approved_by: string | null;
  approved_at: string | null;
  city?: City | null;
  governorate?: Governorate | null;
  country?: Country | null;
}

export type CountryStatus = "draft" | "active" | "paused";

export interface Country {
  id: string;
  code: string;
  name: string;
  name_ar: string | null;
  status: CountryStatus;
  default_currency_id: string | null;
  default_currency?: Currency | null;
  default_language: string | null;
  dial_code: string | null;
  is_active: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface Currency {
  id: string;
  code: string;
  name: string;
  symbol: string;
  symbol_native: string | null;
  decimal_places: number;
  exchange_rate_to_usd: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Language {
  id: string;
  code: string;
  name: string;
  name_native: string;
  direction: "ltr" | "rtl";
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface CountryLanguage {
  country_id: string;
  language_id: string;
  is_default: boolean;
  language?: Language;
}

export interface Region {
  id: string;
  country_id: string;
  name: string;
  name_ar: string | null;
  code: string | null;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Governorate {
  id: string;
  country_id: string;
  region_id: string | null;
  region?: Region | null;
  name: string;
  name_ar: string | null;
  code: string | null;
  delivery_available: boolean;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface City {
  id: string;
  country_id: string;
  governorate_id: string;
  governorate?: Governorate | null;
  name: string;
  name_ar: string | null;
  postal_code: string | null;
  delivery_available: boolean;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface TaxRule {
  id: string;
  country_id: string;
  name: string;
  code: string | null;
  rate_percent: number;
  is_inclusive: boolean;
  applies_to: "all" | "products" | "services" | "shipping";
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ShippingProvider {
  id: string;
  country_id: string;
  name: string;
  code: string | null;
  tracking_url_template: string | null;
  supports_cod: boolean;
  api_base_url: string | null;
  is_active: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface ShippingRate {
  id: string;
  shipping_provider_id: string;
  shipping_provider?: ShippingProvider | null;
  governorate_id: string;
  governorate?: Governorate | null;
  name: string | null;
  base_cost: number;
  cost_per_kg: number;
  estimated_days_min: number | null;
  estimated_days_max: number | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface PaymentMethod {
  id: string;
  country_id: string;
  name: string;
  code: string | null;
  type: "online" | "cod" | "wallet" | "installment";
  provider: string | null;
  supports_refunds: boolean;
  processing_fee_percent: number;
  is_active: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export type BillingCycle = "monthly" | "quarterly" | "yearly";

export interface SubscriptionPlan {
  id: string;
  country_id: string;
  name: string;
  code: string | null;
  description: string | null;
  price: number;
  billing_cycle: BillingCycle;
  max_products: number | null;
  max_staff_accounts: number | null;
  commission_discount_percent: number;
  features: Record<string, boolean | number>;
  is_active: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface CommissionRule {
  id: string;
  country_id: string;
  name: string;
  category: string | null;
  rate_percent: number;
  min_commission: number;
  priority: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type BusinessRuleValueType = "string" | "number" | "boolean" | "json";

export interface BusinessRule {
  id: string;
  country_id: string;
  key: string;
  value: string;
  value_type: BusinessRuleValueType;
  description: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

// ---- Phase 1 catalog types ----

export interface Category {
  id: string;
  parent_id: string | null;
  country_id: string | null;
  name: string;
  name_ar: string | null;
  slug: string | null;
  icon: string | null;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Brand {
  id: string;
  country_id: string | null;
  name: string;
  name_ar: string | null;
  slug: string | null;
  logo_url: string | null;
  description: string | null;
  is_active: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export type AttributeType = "text" | "number" | "select" | "multiselect" | "boolean" | "color";

export interface ProductAttribute {
  id: string;
  name: string;
  name_ar: string | null;
  type: AttributeType;
  options: string[];
  unit: string | null;
  is_filterable: boolean;
  is_required: boolean;
  display_order: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProductUnit {
  id: string;
  name: string;
  name_ar: string | null;
  symbol: string | null;
  base_unit_id: string | null;
  conversion_factor: number;
  is_active: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface ProductTag {
  id: string;
  name: string;
  name_ar: string | null;
  color: string | null;
  is_active: boolean;
  display_order: number;
  created_at: string;
  updated_at: string;
}

export interface AuditLog {
  id: string;
  actor_id: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
  actor?: Profile | null;
}

export type FactoryDocumentType = "license" | "tax_certificate" | "commercial_reg" | "other";

export interface FactoryDocument {
  id: string;
  factory_id: string;
  document_type: FactoryDocumentType;
  file_name: string;
  file_url: string;
  file_size: number | null;
  mime_type: string | null;
  verified: boolean;
  verified_by: string | null;
  verified_at: string | null;
  created_at: string;
  updated_at: string;
}

export type SystemSettingCategory = "general" | "email" | "storage" | "security" | "localization" | "system";

export interface SystemSetting {
  id: string;
  category: SystemSettingCategory;
  key: string;
  value: string;
  value_type: BusinessRuleValueType;
  description: string | null;
  is_public: boolean;
  created_at: string;
  updated_at: string;
}

// ---- Phase 2 Factory ERP types ----

export type ProductStatus = "draft" | "active" | "archived";

export interface Product {
  id: string;
  factory_id: string;
  category_id: string | null;
  brand_id: string | null;
  sku: string | null;
  name: string;
  name_ar: string | null;
  description: string | null;
  unit_id: string | null;
  base_price: number;
  cost_price: number;
  currency_id: string | null;
  status: ProductStatus;
  image_url: string | null;
  weight_kg: number | null;
  barcode: string | null;
  tags: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
  category?: Category | null;
  brand?: Brand | null;
  unit?: ProductUnit | null;
  currency?: Currency | null;
}

export interface ProductVariant {
  id: string;
  product_id: string;
  sku: string | null;
  name: string;
  price_adjustment: number;
  weight_kg: number | null;
  attributes: Record<string, string>;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface Inventory {
  id: string;
  factory_id: string;
  product_id: string;
  variant_id: string | null;
  quantity: number;
  reserved: number;
  low_stock_threshold: number;
  location: string | null;
  created_at: string;
  updated_at: string;
  product?: Product | null;
  variant?: ProductVariant | null;
}

export type OrderStatus = "pending" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled";
export type BuyerType = "merchant" | "customer" | "dropshipper" | "wholesaler";

export interface FactoryOrder {
  id: string;
  factory_id: string;
  order_number: string;
  buyer_name: string | null;
  buyer_email: string | null;
  buyer_phone: string | null;
  buyer_type: BuyerType;
  status: OrderStatus;
  subtotal: number;
  tax_amount: number;
  shipping_amount: number;
  total: number;
  currency_id: string | null;
  notes: string | null;
  shipping_address: string | null;
  created_at: string;
  updated_at: string;
  currency?: Currency | null;
  items?: FactoryOrderItem[];
}

export interface FactoryOrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  variant_id: string | null;
  product_name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  created_at: string;
}

export type EmployeeRole = "manager" | "staff" | "viewer";

export interface EmployeePermissions {
  products: boolean;
  inventory: boolean;
  orders: boolean;
  analytics: boolean;
  employees: boolean;
  settings: boolean;
}

export interface FactoryEmployee {
  id: string;
  factory_id: string;
  employee_id: string;
  role: EmployeeRole;
  permissions: EmployeePermissions;
  is_active: boolean;
  invited_by: string | null;
  created_at: string;
  updated_at: string;
  employee?: Profile | null;
}

export interface FactorySettings {
  id: string;
  factory_id: string;
  company_name_ar: string | null;
  logo_url: string | null;
  description: string | null;
  default_currency_id: string | null;
  tax_number: string | null;
  commercial_reg: string | null;
  address: string | null;
  city_id: string | null;
  governorate_id: string | null;
  country_id: string | null;
  phone: string | null;
  website: string | null;
  notification_email: string | null;
  min_order_value: number;
  auto_accept_orders: boolean;
  created_at: string;
  updated_at: string;
  default_currency?: Currency | null;
}

// ---- Phase 3 Merchant Dashboard types ----

export interface MerchantEmployeePermissions {
  catalog: boolean;
  rfq: boolean;
  orders: boolean;
  invoices: boolean;
  messages: boolean;
  analytics: boolean;
  employees: boolean;
  settings: boolean;
}

export interface MerchantEmployee {
  id: string;
  merchant_id: string;
  employee_id: string;
  role: EmployeeRole;
  permissions: MerchantEmployeePermissions;
  is_active: boolean;
  invited_by: string | null;
  created_at: string;
  updated_at: string;
  employee?: Profile | null;
}

export interface MerchantSettings {
  id: string;
  merchant_id: string;
  company_name_ar: string | null;
  logo_url: string | null;
  description: string | null;
  default_currency_id: string | null;
  tax_number: string | null;
  commercial_reg: string | null;
  address: string | null;
  city_id: string | null;
  governorate_id: string | null;
  country_id: string | null;
  phone: string | null;
  website: string | null;
  notification_email: string | null;
  default_payment_terms: string | null;
  created_at: string;
  updated_at: string;
  default_currency?: Currency | null;
}

export interface MerchantFavorite {
  id: string;
  merchant_id: string;
  factory_id: string;
  created_at: string;
  factory?: Profile | null;
}

export type RfqStatus = "draft" | "sent" | "responded" | "accepted" | "rejected" | "expired" | "cancelled" | "converted";

export interface Rfq {
  id: string;
  rfq_number: string;
  merchant_id: string;
  factory_id: string;
  status: RfqStatus;
  title: string;
  description: string | null;
  expected_delivery_date: string | null;
  currency_id: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  factory?: Profile | null;
  currency?: Currency | null;
  items?: RfqItem[];
  response?: RfqResponse | null;
}

export interface RfqItem {
  id: string;
  rfq_id: string;
  product_id: string | null;
  product_name: string;
  quantity: number;
  unit_id: string | null;
  specifications: string | null;
  target_price: number | null;
  created_at: string;
}

export type RfqResponseStatus = "pending" | "accepted" | "declined";

export interface RfqResponse {
  id: string;
  rfq_id: string;
  factory_id: string;
  status: RfqResponseStatus;
  total_price: number;
  delivery_days: number | null;
  valid_until: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  items?: RfqResponseItem[];
}

export interface RfqResponseItem {
  id: string;
  response_id: string;
  rfq_item_id: string;
  unit_price: number;
  line_total: number;
  notes: string | null;
  created_at: string;
}

export interface MerchantOrder {
  id: string;
  order_number: string;
  merchant_id: string;
  factory_id: string;
  status: OrderStatus;
  subtotal: number;
  tax_amount: number;
  shipping_amount: number;
  total: number;
  currency_id: string | null;
  shipping_address: string | null;
  notes: string | null;
  rfq_id: string | null;
  created_at: string;
  updated_at: string;
  factory?: Profile | null;
  currency?: Currency | null;
  items?: MerchantOrderItem[];
}

export interface MerchantOrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  product_name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
  created_at: string;
}

export type InvoiceStatus = "draft" | "sent" | "paid" | "overdue" | "cancelled";

export interface MerchantInvoice {
  id: string;
  invoice_number: string;
  merchant_id: string;
  factory_id: string;
  order_id: string | null;
  status: InvoiceStatus;
  subtotal: number;
  tax_amount: number;
  total: number;
  currency_id: string | null;
  issue_date: string | null;
  due_date: string | null;
  paid_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  factory?: Profile | null;
  currency?: Currency | null;
  order?: MerchantOrder | null;
}

export interface MerchantMessage {
  id: string;
  merchant_id: string;
  factory_id: string;
  sender_type: "merchant" | "factory";
  sender_id: string;
  subject: string | null;
  body: string;
  read_at: string | null;
  created_at: string;
  factory?: Profile | null;
}

// ---- Phase 4 Dropshipper Dashboard types ----

export interface DropshipperEmployeePermissions {
  catalog: boolean;
  imports: boolean;
  orders: boolean;
  customers: boolean;
  earnings: boolean;
  analytics: boolean;
  employees: boolean;
  settings: boolean;
}

export interface DropshipperEmployee {
  id: string;
  dropshipper_id: string;
  employee_id: string;
  role: EmployeeRole;
  permissions: DropshipperEmployeePermissions;
  is_active: boolean;
  invited_by: string | null;
  created_at: string;
  updated_at: string;
  employee?: Profile | null;
}

export interface DropshipperSettings {
  id: string;
  dropshipper_id: string;
  company_name_ar: string | null;
  logo_url: string | null;
  description: string | null;
  default_currency_id: string | null;
  tax_number: string | null;
  commercial_reg: string | null;
  address: string | null;
  city_id: string | null;
  governorate_id: string | null;
  country_id: string | null;
  phone: string | null;
  website: string | null;
  notification_email: string | null;
  default_markup_percent: number;
  auto_import: boolean;
  created_at: string;
  updated_at: string;
  default_currency?: Currency | null;
}

export interface DropshipperCatalogItem {
  id: string;
  dropshipper_id: string;
  source_product_id: string;
  factory_id: string;
  retail_price: number;
  cost_price: number;
  markup_percent: number;
  is_active: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
  source_product?: Product | null;
  factory?: Profile | null;
}

export interface DropshipperImport {
  id: string;
  dropshipper_id: string;
  factory_id: string;
  import_count: number;
  markup_percent: number;
  status: string;
  notes: string | null;
  created_at: string;
  factory?: Profile | null;
}

export interface DropshipperCustomer {
  id: string;
  dropshipper_id: string;
  name: string;
  email: string | null;
  phone: string | null;
  address: string | null;
  city_id: string | null;
  notes: string | null;
  total_orders: number;
  total_spent: number;
  created_at: string;
  updated_at: string;
}

export interface DropshipperOrder {
  id: string;
  order_number: string;
  dropshipper_id: string;
  customer_id: string | null;
  customer_name: string;
  customer_email: string | null;
  customer_phone: string | null;
  shipping_address: string | null;
  status: OrderStatus;
  subtotal: number;
  total_cost: number;
  shipping_amount: number;
  total: number;
  earnings: number;
  currency_id: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  customer?: DropshipperCustomer | null;
  currency?: Currency | null;
  items?: DropshipperOrderItem[];
}

export interface DropshipperOrderItem {
  id: string;
  order_id: string;
  catalog_item_id: string | null;
  source_product_id: string | null;
  product_name: string;
  quantity: number;
  retail_price: number;
  cost_price: number;
  line_total: number;
  line_cost: number;
  line_earnings: number;
  created_at: string;
}

export type EarningType = "order" | "adjustment" | "refund";

export interface DropshipperEarning {
  id: string;
  dropshipper_id: string;
  order_id: string | null;
  amount: number;
  type: EarningType;
  description: string | null;
  created_at: string;
  order?: DropshipperOrder | null;
}

// ---- Phase 6 Customer Dashboard types ----

export interface CustomerAddress {
  id: string;
  customer_id: string;
  label: string;
  recipient_name: string;
  phone: string | null;
  address_line1: string;
  address_line2: string | null;
  city_id: string | null;
  governorate_id: string | null;
  country_id: string | null;
  postal_code: string | null;
  is_default: boolean;
  created_at: string;
  updated_at: string;
  city?: City | null;
  governorate?: Governorate | null;
  country?: Country | null;
}

export interface CustomerWishlistItem {
  id: string;
  customer_id: string;
  product_id: string;
  created_at: string;
  product?: Product | null;
}

export interface CustomerCartItem {
  id: string;
  customer_id: string;
  product_id: string;
  factory_id: string;
  quantity: number;
  unit_price: number;
  created_at: string;
  updated_at: string;
  product?: Product | null;
  factory?: Profile | null;
}

export type CustomerOrderStatus = "pending" | "confirmed" | "processing" | "shipped" | "delivered" | "cancelled" | "returned";
export type PaymentStatus = "unpaid" | "paid" | "refunded" | "pending";
export type CustomerPaymentMethod = "cod" | "card" | "bank_transfer";

export interface CustomerOrder {
  id: string;
  order_number: string;
  customer_id: string;
  address_id: string | null;
  shipping_address_snapshot: Record<string, unknown> | null;
  status: CustomerOrderStatus;
  subtotal: number;
  shipping_amount: number;
  discount_amount: number;
  total: number;
  currency_id: string | null;
  payment_method: CustomerPaymentMethod | null;
  payment_status: PaymentStatus;
  notes: string | null;
  tax_amount: number;
  coupon_id: string | null;
  coupon_code: string | null;
  exchange_rate: number;
  base_currency_id: string | null;
  created_at: string;
  updated_at: string;
  items?: CustomerOrderItem[];
  currency?: Currency | null;
}

export interface CustomerOrderItem {
  id: string;
  order_id: string;
  product_id: string | null;
  factory_id: string | null;
  product_name: string;
  product_image: string | null;
  quantity: number;
  unit_price: number;
  line_total: number;
  tax_amount: number;
  discount_amount: number;
  created_at: string;
}

export type ReturnType = "return" | "refund" | "exchange";
export type ReturnStatus = "pending" | "approved" | "rejected" | "completed";
export type ExchangeStatus = "pending" | "shipped" | "completed";

export interface CustomerReturn {
  id: string;
  customer_id: string;
  order_id: string;
  order_item_id: string | null;
  type: ReturnType;
  reason: string;
  status: ReturnStatus;
  admin_notes: string | null;
  refund_amount: number;
  exchange_product_id: string | null;
  exchange_status: ExchangeStatus | null;
  created_at: string;
  updated_at: string;
  order?: CustomerOrder | null;
}

export interface CustomerReview {
  id: string;
  customer_id: string;
  product_id: string;
  order_id: string | null;
  rating: number;
  title: string | null;
  body: string | null;
  is_verified_purchase: boolean;
  created_at: string;
  updated_at: string;
  product?: Product | null;
}

export type CustomerNotificationType = "order" | "return" | "review" | "system" | "shipping";

export interface CustomerNotification {
  id: string;
  customer_id: string;
  type: CustomerNotificationType;
  title: string;
  body: string | null;
  link: string | null;
  read_at: string | null;
  created_at: string;
}

export type TicketCategory = "order" | "payment" | "product" | "shipping" | "account" | "other";
export type TicketPriority = "low" | "normal" | "high" | "urgent";
export type TicketStatus = "open" | "answered" | "closed";

export interface CustomerSupportTicket {
  id: string;
  customer_id: string;
  ticket_number: string;
  subject: string;
  category: TicketCategory | null;
  priority: TicketPriority;
  status: TicketStatus;
  created_at: string;
  updated_at: string;
  messages?: CustomerSupportMessage[];
}

export interface CustomerSupportMessage {
  id: string;
  ticket_id: string;
  sender_type: "customer" | "admin";
  sender_id: string | null;
  body: string;
  read_at: string | null;
  created_at: string;
}

export interface CustomerSettings {
  id: string;
  customer_id: string;
  default_currency_id: string | null;
  default_address_id: string | null;
  notification_email: boolean;
  notification_sms: boolean;
  notification_push: boolean;
  language_preference: PreferredLanguage | null;
  created_at: string;
  updated_at: string;
}

// ---- Phase 7 Enterprise Order Management types ----

export type CouponDiscountType = "percentage" | "fixed" | "free_shipping";

export interface Coupon {
  id: string;
  code: string;
  description: string | null;
  discount_type: CouponDiscountType;
  discount_value: number;
  min_order_amount: number;
  max_discount_amount: number | null;
  usage_limit: number | null;
  used_count: number;
  per_customer_limit: number;
  starts_at: string | null;
  expires_at: string | null;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface CouponUsage {
  id: string;
  coupon_id: string;
  customer_id: string;
  order_id: string | null;
  created_at: string;
}

export type OrderModuleType = "customer" | "factory" | "merchant" | "dropshipper";
export type OrderEventType =
  | "created" | "confirmed" | "processing" | "shipped" | "delivered"
  | "cancelled" | "returned" | "status_changed" | "note_added" | "payment_updated";

export interface OrderEvent {
  id: string;
  order_type: OrderModuleType;
  order_id: string;
  event_type: OrderEventType;
  title: string;
  description: string | null;
  actor_id: string | null;
  actor_role: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
}

export type ShipmentStatus =
  | "pending" | "ready" | "picked_up" | "in_transit" | "out_for_delivery"
  | "delivered" | "cancelled" | "returned" | "failed"
  | "preparing" | "shipped"; // legacy

export interface Shipment {
  id: string;
  order_type: OrderModuleType;
  order_id: string;
  shipment_number: string;
  carrier: string | null;
  tracking_number: string | null;
  status: ShipmentStatus;
  shipped_at: string | null;
  delivered_at: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  shipping_provider_id: string | null;
  pickup_address: string | null;
  delivery_address: string | null;
  delivery_city_id: string | null;
  delivery_governorate_id: string | null;
  weight_kg: number;
  length_cm: number | null;
  width_cm: number | null;
  height_cm: number | null;
  cod_amount: number;
  shipping_fee: number;
  provider_fee: number;
  pickup_id: string | null;
  cod_settlement_id: string | null;
  estimated_delivery_date: string | null;
  failure_reason: string | null;
  delivery_attempts: number;
  shipping_provider?: ShippingProvider | null;
  delivery_city?: City | null;
  delivery_governorate?: Governorate | null;
  events?: ShipmentEvent[];
}

// ---- Phase 17 Shipping & Logistics types ----

export interface ShippingZone {
  id: string;
  name: string;
  name_ar: string | null;
  country_id: string;
  governorate_ids: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
  country?: Country | null;
}

export type ShippingRuleType = "weight" | "quantity" | "order_value" | "flat" | "free";

export interface ShippingRateRule {
  id: string;
  name: string;
  shipping_provider_id: string | null;
  shipping_zone_id: string | null;
  governorate_id: string | null;
  rule_type: ShippingRuleType;
  min_value: number;
  max_value: number | null;
  base_cost: number;
  cost_per_unit: number;
  cod_fee: number;
  is_active: boolean;
  priority: number;
  factory_id: string | null;
  merchant_id: string | null;
  created_at: string;
  updated_at: string;
  shipping_provider?: ShippingProvider | null;
  shipping_zone?: ShippingZone | null;
  governorate?: Governorate | null;
}

export interface ShipmentEvent {
  id: string;
  shipment_id: string;
  status: ShipmentStatus;
  previous_status: ShipmentStatus | null;
  description: string | null;
  location: string | null;
  actor_id: string | null;
  actor_role: string | null;
  source: "manual" | "webhook" | "system";
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface ShippingLabel {
  id: string;
  shipment_id: string;
  label_number: string;
  barcode: string;
  qr_payload: string | null;
  format: "pdf" | "zpl" | "png";
  layout: Record<string, unknown>;
  printed_by: string | null;
  printed_at: string | null;
  reprint_count: number;
  created_at: string;
  updated_at: string;
}

export type PickupStatus = "requested" | "scheduled" | "driver_assigned" | "picked_up" | "cancelled" | "failed";

export interface Pickup {
  id: string;
  pickup_number: string;
  shipping_provider_id: string | null;
  factory_id: string | null;
  merchant_id: string | null;
  pickup_address: string;
  pickup_city_id: string | null;
  scheduled_date: string;
  time_window_start: string | null;
  time_window_end: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  vehicle_plate: string | null;
  status: PickupStatus;
  shipment_ids: string[];
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  shipping_provider?: ShippingProvider | null;
  pickup_city?: City | null;
}

export type CodSettlementStatus = "pending" | "partially_collected" | "collected" | "returned" | "failed";

export interface CodSettlement {
  id: string;
  settlement_number: string;
  shipping_provider_id: string | null;
  factory_id: string | null;
  merchant_id: string | null;
  period_start: string;
  period_end: string;
  total_cod_amount: number;
  collected_amount: number;
  provider_fee: number;
  net_payable: number;
  status: CodSettlementStatus;
  settled_at: string | null;
  notes: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
  shipping_provider?: ShippingProvider | null;
  items?: CodSettlementItem[];
}

export type CodItemStatus = "pending" | "collected" | "returned" | "failed";

export interface CodSettlementItem {
  id: string;
  cod_settlement_id: string;
  shipment_id: string;
  order_type: OrderModuleType;
  order_id: string;
  cod_amount: number;
  shipping_fee: number;
  provider_fee: number;
  status: CodItemStatus;
  collected_at: string | null;
  created_at: string;
}

export interface ShippingDashboardStats {
  total_shipments: number;
  in_transit: number;
  delivered: number;
  failed: number;
  returned: number;
  cod_pending: number;
  shipping_revenue: number;
  shipping_cost: number;
  delivery_success_rate: number;
  avg_delivery_time_hours: number;
  provider_performance: Array<{
    provider_id: string;
    provider_name: string;
    total: number;
    delivered: number;
    failed: number;
    success_rate: number;
    avg_time_hours: number;
  }>;
}

export type CustomerInvoiceStatus = "issued" | "paid" | "void" | "overdue";

export interface CustomerInvoice {
  id: string;
  invoice_number: string;
  customer_id: string;
  order_id: string;
  status: CustomerInvoiceStatus;
  subtotal: number;
  discount_amount: number;
  tax_amount: number;
  shipping_amount: number;
  total: number;
  currency_id: string | null;
  issue_date: string;
  due_date: string | null;
  paid_date: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
  order?: CustomerOrder | null;
  currency?: Currency | null;
}

export type ReservationStatus = "active" | "fulfilled" | "released" | "deducted";

export interface InventoryReservation {
  id: string;
  inventory_id: string;
  product_id: string;
  factory_id: string;
  order_type: OrderModuleType;
  order_id: string;
  quantity: number;
  status: ReservationStatus;
  expires_at: string | null;
  created_at: string;
  updated_at: string;
}

// ---- Phase 8 Enterprise Infrastructure types ----

export type NotificationType = "order" | "system" | "message" | "approval" | "shipment" | "payment" | "security" | "info";

export interface Notification {
  id: string;
  user_id: string;
  title: string;
  body: string | null;
  type: NotificationType;
  link: string | null;
  is_read: boolean;
  metadata: Record<string, unknown>;
  created_at: string;
}

export type EmailStatus = "pending" | "sent" | "failed" | "cancelled";

export interface EmailQueueItem {
  id: string;
  to_address: string;
  subject: string;
  body_html: string;
  body_text: string | null;
  status: EmailStatus;
  attempts: number;
  last_error: string | null;
  sent_at: string | null;
  scheduled_at: string;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface ActivityFeedItem {
  id: string;
  actor_id: string | null;
  actor_role: string | null;
  action: string;
  entity_type: string | null;
  entity_id: string | null;
  description: string;
  metadata: Record<string, unknown>;
  country_id: string | null;
  created_at: string;
  actor?: Pick<Profile, "id" | "full_name" | "email" | "role" | "company_name"> | null;
}

export type FileCategory = "document" | "image" | "video" | "audio" | "archive" | "other";

export interface FileRecord {
  id: string;
  owner_id: string | null;
  name: string;
  storage_path: string;
  mime_type: string;
  size_bytes: number;
  category: FileCategory;
  entity_type: string | null;
  entity_id: string | null;
  is_public: boolean;
  tags: string[];
  created_at: string;
  updated_at: string;
  owner?: Pick<Profile, "id" | "full_name" | "email"> | null;
}

export type JobStatus = "queued" | "running" | "completed" | "failed" | "cancelled";
export type JobType = "email" | "invoice" | "report" | "cleanup" | "export" | "notification" | "custom";

export interface BackgroundJob {
  id: string;
  job_type: JobType;
  status: JobStatus;
  payload: Record<string, unknown>;
  priority: number;
  attempts: number;
  max_attempts: number;
  last_error: string | null;
  scheduled_at: string;
  started_at: string | null;
  completed_at: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export type TaskType = "cleanup" | "report" | "backup" | "health_check" | "custom";
export type TaskStatus = "success" | "failed" | "running" | null;

export interface ScheduledTask {
  id: string;
  name: string;
  description: string | null;
  task_type: TaskType;
  cron_expression: string;
  is_enabled: boolean;
  last_run_at: string | null;
  next_run_at: string | null;
  last_status: TaskStatus;
  last_error: string | null;
  config: Record<string, unknown>;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export type SettingCategory = "general" | "security" | "performance" | "email" | "features" | "integrations";

export interface GlobalSetting {
  id: string;
  key: string;
  value: unknown;
  category: SettingCategory;
  description: string | null;
  is_public: boolean;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface FeatureFlag {
  id: string;
  key: string;
  label: string;
  description: string | null;
  is_enabled: boolean;
  rollout_percentage: number;
  target_roles: string[];
  metadata: Record<string, unknown>;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export type HealthService = "database" | "storage" | "auth" | "edge_functions" | "realtime";
export type HealthStatus = "healthy" | "degraded" | "down" | "unknown";

export interface SystemHealthCheck {
  id: string;
  service: HealthService;
  status: HealthStatus;
  response_time_ms: number | null;
  error_message: string | null;
  metadata: Record<string, unknown>;
  checked_at: string;
}

export type ErrorLevel = "error" | "warning" | "critical";

export interface ErrorLog {
  id: string;
  level: ErrorLevel;
  message: string;
  stack_trace: string | null;
  source: string | null;
  user_id: string | null;
  url: string | null;
  user_agent: string | null;
  metadata: Record<string, unknown>;
  resolved: boolean;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
}

export interface PerformanceMetric {
  id: string;
  metric_name: string;
  metric_value: number;
  unit: string | null;
  user_id: string | null;
  url: string | null;
  metadata: Record<string, unknown>;
  recorded_at: string;
}

export interface ApiRateLimit {
  id: string;
  identifier: string;
  endpoint: string;
  request_count: number;
  window_start: string;
  window_end: string;
  is_blocked: boolean;
  blocked_until: string | null;
  created_at: string;
  updated_at: string;
}

export type SecurityEventType =
  | "login_success" | "login_failed" | "logout" | "password_change"
  | "role_change" | "suspicious_activity" | "rls_violation";
export type SecuritySeverity = "info" | "warning" | "critical";

export interface SecurityEvent {
  id: string;
  event_type: SecurityEventType;
  user_id: string | null;
  ip_address: string | null;
  user_agent: string | null;
  severity: SecuritySeverity;
  description: string;
  metadata: Record<string, unknown>;
  created_at: string;
  user?: Pick<Profile, "id" | "email" | "full_name"> | null;
}

export type BackupStatus = "pending" | "in_progress" | "completed" | "failed";

export interface BackupSnapshot {
  id: string;
  backup_type: "manual" | "scheduled";
  status: BackupStatus;
  table_count: number | null;
  total_size_bytes: number | null;
  storage_path: string | null;
  triggered_by: string | null;
  error_message: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
}

// ---- Phase 9 Enterprise Integrations types ----

export interface Wallet {
  id: string;
  owner_id: string;
  balance: number;
  currency: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export type WalletTxType = "credit" | "debit" | "refund" | "adjustment";

export interface WalletTransaction {
  id: string;
  wallet_id: string;
  type: WalletTxType;
  amount: number;
  balance_after: number;
  reference_type: string | null;
  reference_id: string | null;
  description: string | null;
  created_by: string | null;
  created_at: string;
}

export interface PaymentProvider {
  id: string;
  key: string;
  name: string;
  is_enabled: boolean;
  is_live_mode: boolean;
  config: Record<string, unknown>;
  supported_methods: string[];
  display_order: number;
  icon: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ShippingCarrier {
  id: string;
  key: string;
  name: string;
  is_enabled: boolean;
  is_live_mode: boolean;
  config: Record<string, unknown>;
  supported_services: string[];
  base_rate: number;
  rate_per_kg: number;
  rate_per_km: number;
  display_order: number;
  icon: string | null;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface ExchangeRate {
  id: string;
  base_currency: string;
  quote_currency: string;
  rate: number;
  source: "manual" | "api";
  recorded_at: string;
  created_at: string;
}

export interface WebhookEndpoint {
  id: string;
  provider_key: string;
  url_path: string;
  secret: string | null;
  is_active: boolean;
  description: string | null;
  events: string[];
  created_at: string;
  updated_at: string;
}

export type WebhookStatus = "received" | "processed" | "failed" | "ignored";

export interface WebhookLog {
  id: string;
  endpoint_id: string;
  provider_key: string;
  event_type: string | null;
  payload: Record<string, unknown>;
  status: WebhookStatus;
  error_message: string | null;
  processed_at: string | null;
  created_at: string;
}

export type InvoiceDocType = "customer" | "merchant" | "dropshipper" | "factory";
export type InvoiceDocStatus = "generated" | "sent" | "failed";

export interface InvoiceDocument {
  id: string;
  invoice_type: InvoiceDocType;
  invoice_number: string;
  entity_id: string;
  entity_type: string;
  provider_invoice_id: string | null;
  storage_path: string | null;
  file_url: string | null;
  status: InvoiceDocStatus;
  metadata: Record<string, unknown>;
  generated_by: string | null;
  created_at: string;
  updated_at: string;
}

export type TaxType = "vat" | "sales_tax" | "custom";

export interface TaxConfiguration {
  id: string;
  country_id: string;
  name: string;
  rate_percent: number;
  tax_type: TaxType;
  applies_to_shipping: boolean;
  is_enabled: boolean;
  min_amount: number | null;
  max_amount: number | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

// ---- Adapter Interfaces ----

export interface PaymentIntent {
  id: string;
  amount: number;
  currency: string;
  status: "pending" | "succeeded" | "failed" | "cancelled";
  provider: string;
  reference: string;
  checkout_url: string | null;
  metadata: Record<string, unknown>;
}

export interface PaymentAdapter {
  readonly key: string;
  createIntent(params: {
    amount: number;
    currency: string;
    orderId: string;
    customerEmail: string;
    method?: string;
    metadata?: Record<string, unknown>;
  }): Promise<{ intent: PaymentIntent; error?: string }>;
  verifyCallback(payload: Record<string, unknown>): Promise<{ verified: boolean; intent?: PaymentIntent; error?: string }>;
  refund(params: { intentId: string; amount?: number }): Promise<{ success: boolean; error?: string }>;
}

export interface ShipmentRate {
  carrier: string;
  service: string;
  cost: number;
  currency: string;
  estimated_days: number | null;
}

export interface ShippingAdapter {
  readonly key: string;
  calculateRate(params: {
    weightKg: number;
    distanceKm?: number;
    service?: string;
    destinationCity?: string;
  }): Promise<{ rate?: ShipmentRate; error?: string }>;
  createShipment(params: {
    orderId: string;
    carrierService: string;
    senderAddress: Record<string, string>;
    receiverAddress: Record<string, string>;
    weightKg: number;
  }): Promise<{ trackingNumber?: string; error?: string }>;
  trackShipment(trackingNumber: string): Promise<{ status?: string; events?: Array<{ timestamp: string; description: string }>; error?: string }>;
}

// ---- AI Platform types ----

export type AIProviderType = "mock" | "openai" | "gemini";
export type AIMessageRole = "user" | "assistant" | "system";
export type AIFeature =
  | "assistant"
  | "product_search"
  | "recommendations"
  | "order_assistant"
  | "customer_support"
  | "merchant_assistant"
  | "factory_assistant"
  | "dropshipper_assistant"
  | "admin_assistant"
  | "super_admin_assistant";

export interface AIProviderConfig {
  temperature: number;
  max_tokens: number;
  top_p?: number;
}

export interface AIProvider {
  readonly type: AIProviderType;
  readonly displayName: string;
  chat(params: AIChatParams): Promise<AIChatResponse>;
}

export interface AIChatMessage {
  role: AIMessageRole;
  content: string;
}

export interface AIChatParams {
  messages: AIChatMessage[];
  model: string;
  config: AIProviderConfig;
  systemPrompt?: string;
  stream?: boolean;
}

export interface AIUsage {
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
}

export interface AIChatResponse {
  content: string;
  model: string;
  usage: AIUsage;
  cost_usd: number;
}

export interface AIProviderRow {
  id: string;
  provider_type: AIProviderType;
  display_name: string;
  model: string;
  priority: number;
  is_active: boolean;
  config: AIProviderConfig;
  created_at: string;
  updated_at: string;
}

export interface AIPromptRow {
  id: string;
  feature: AIFeature;
  role_scope: string;
  language: string;
  system_prompt: string;
  variables: string[];
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface AIConversationRow {
  id: string;
  user_id: string;
  feature: AIFeature;
  provider_type: AIProviderType;
  title: string;
  status: "active" | "archived";
  total_prompt_tokens: number;
  total_completion_tokens: number;
  total_tokens: number;
  estimated_cost_usd: number;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface AIMessageRow {
  id: string;
  conversation_id: string;
  role: AIMessageRole;
  content: string;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  cost_usd: number;
  model: string | null;
  created_at: string;
}

export interface AIUsageDailyRow {
  id: string;
  date: string;
  provider_type: AIProviderType;
  feature: AIFeature;
  request_count: number;
  prompt_tokens: number;
  completion_tokens: number;
  total_tokens: number;
  cost_usd: number;
  unique_users: number;
  created_at: string;
  updated_at: string;
}

// ---- CRM Platform types ----

export type LeadStatus = "new" | "qualified" | "proposal" | "negotiation" | "won" | "lost" | "converted";
export type LeadActivityType = "call" | "email" | "meeting" | "note" | "status_change" | "assignment" | "score_change" | "conversion" | "created" | "other";
export type CompanyType = "factory" | "merchant" | "dropshipper";
export type AccountStatus = "prospect" | "active" | "inactive" | "suspended" | "churned";
export type ContractStatus = "draft" | "active" | "expired" | "terminated" | "renewed";
export type CRMTaskStatus = "pending" | "in_progress" | "completed" | "cancelled";
export type CRMTaskPriority = "low" | "medium" | "high" | "urgent";
export type CRMTaskType = "call" | "email" | "meeting" | "follow_up" | "demo" | "general" | "custom";
export type MeetingStatus = "scheduled" | "completed" | "cancelled" | "no_show";
export type MeetingType = "discovery" | "demo" | "negotiation" | "follow_up" | "standup" | "general";
export type ChurnRisk = "low" | "medium" | "high" | "critical";
export type CRMTicketStatus = "open" | "in_progress" | "waiting_on_customer" | "resolved" | "closed" | "escalated";
export type CRMTicketCategory = "general" | "billing" | "technical" | "shipping" | "product" | "account" | "complaint";
export type CRMEntityType = "lead" | "company" | "deal" | "ticket" | "task" | "meeting" | "note";

export interface CRMLeadSourceRow {
  id: string;
  name: string;
  name_ar: string | null;
  is_active: boolean;
  created_at: string;
}

export interface CRMLeadRow {
  id: string;
  first_name: string;
  last_name: string;
  email: string | null;
  phone: string | null;
  company_name: string | null;
  source_id: string | null;
  status: LeadStatus;
  score: number;
  assigned_to: string | null;
  estimated_value: number;
  expected_close_date: string | null;
  converted_customer_id: string | null;
  notes: string | null;
  tags: string[];
  metadata: Record<string, unknown>;
  last_activity_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface CRMLeadNoteRow {
  id: string;
  lead_id: string;
  author_id: string;
  content: string;
  is_internal: boolean;
  created_at: string;
}

export interface CRMLeadActivityRow {
  id: string;
  lead_id: string;
  actor_id: string | null;
  activity_type: LeadActivityType;
  description: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface CRMCompanyRow {
  id: string;
  company_type: CompanyType;
  profile_id: string | null;
  name: string;
  industry: string | null;
  website: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  country: string | null;
  account_status: AccountStatus;
  annual_revenue: number;
  employee_count: number;
  tags: string[];
  metadata: Record<string, unknown>;
  assigned_to: string | null;
  created_at: string;
  updated_at: string;
}

export interface CRMContactPersonRow {
  id: string;
  company_id: string;
  first_name: string;
  last_name: string;
  title: string | null;
  email: string | null;
  phone: string | null;
  is_primary: boolean;
  created_at: string;
}

export interface CRMContractRow {
  id: string;
  company_id: string;
  title: string;
  contract_type: string;
  value: number;
  status: ContractStatus;
  start_date: string | null;
  end_date: string | null;
  terms: string | null;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface CRMPipelineStageRow {
  id: string;
  name: string;
  name_ar: string | null;
  probability: number;
  sort_order: number;
  is_won: boolean;
  is_lost: boolean;
  color: string;
  created_at: string;
}

export interface CRMPipelineDealRow {
  id: string;
  title: string;
  company_id: string | null;
  lead_id: string | null;
  stage_id: string;
  value: number;
  probability: number;
  expected_close_date: string | null;
  assigned_to: string | null;
  contact_person_id: string | null;
  description: string | null;
  is_archived: boolean;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface CRMTaskRow {
  id: string;
  title: string;
  description: string | null;
  task_type: CRMTaskType;
  status: CRMTaskStatus;
  priority: CRMTaskPriority;
  due_date: string | null;
  completed_at: string | null;
  assigned_to: string;
  created_by: string | null;
  lead_id: string | null;
  deal_id: string | null;
  company_id: string | null;
  ticket_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface CRMNoteRow {
  id: string;
  content: string;
  is_internal: boolean;
  author_id: string;
  lead_id: string | null;
  deal_id: string | null;
  company_id: string | null;
  ticket_id: string | null;
  mentions: string[];
  attachments: unknown[];
  created_at: string;
  updated_at: string;
}

export interface CRMMeetingRow {
  id: string;
  title: string;
  description: string | null;
  meeting_type: MeetingType;
  status: MeetingStatus;
  start_time: string;
  end_time: string;
  location: string | null;
  meeting_link: string | null;
  assigned_to: string;
  lead_id: string | null;
  deal_id: string | null;
  company_id: string | null;
  attendees: unknown[];
  follow_up_task_id: string | null;
  outcome: string | null;
  created_at: string;
  updated_at: string;
}

export interface CRMCustomerHealthRow {
  id: string;
  company_id: string;
  health_score: number;
  churn_risk: ChurnRisk;
  renewal_date: string | null;
  renewal_value: number;
  satisfaction_score: number | null;
  nps_score: number | null;
  last_contacted_at: string | null;
  last_order_at: string | null;
  notes: string | null;
  factors: Record<string, unknown>;
  updated_at: string;
  created_at: string;
}

export interface CRMTicketRow {
  id: string;
  subject: string;
  description: string | null;
  status: CRMTicketStatus;
  priority: CRMTaskPriority;
  category: CRMTicketCategory;
  assigned_to: string | null;
  company_id: string | null;
  user_id: string | null;
  sla_due_at: string | null;
  first_response_at: string | null;
  resolved_at: string | null;
  escalation_level: number;
  satisfaction_score: number | null;
  tags: string[];
  created_at: string;
  updated_at: string;
}

export interface CRMTicketMessageRow {
  id: string;
  ticket_id: string;
  author_id: string;
  content: string;
  is_internal: boolean;
  attachments: unknown[];
  created_at: string;
}

export interface CRMSegmentRow {
  id: string;
  name: string;
  name_ar: string | null;
  description: string | null;
  color: string;
  criteria: Record<string, unknown>;
  is_active: boolean;
  created_at: string;
}

export interface CRMActivityTimelineRow {
  id: string;
  entity_type: CRMEntityType;
  entity_id: string;
  actor_id: string | null;
  activity_type: string;
  description: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

// ---- ERP Platform types ----

export type TransferStatus = "draft" | "in_transit" | "received" | "cancelled";
export type AdjustmentType = "set" | "add" | "remove" | "damage" | "loss" | "correction";
export type StockMovementType = "in" | "out" | "transfer_in" | "transfer_out" | "adjustment" | "reservation" | "release";
export type PurchaseRequestStatus = "draft" | "submitted" | "approved" | "rejected" | "converted";
export type PurchaseOrderStatus = "draft" | "sent" | "partially_received" | "received" | "cancelled" | "closed";
export type GoodsReceiptStatus = "draft" | "partial" | "completed" | "cancelled";
export type SupplierInvoiceStatus = "unpaid" | "partial" | "paid" | "overdue" | "disputed";
export type ERPPaymentMethod = "bank_transfer" | "cash" | "cheque" | "wallet" | "card";
export type ProductionOrderStatus = "planned" | "released" | "in_progress" | "completed" | "cancelled";
export type WorkOrderStatus = "pending" | "in_progress" | "completed" | "skipped";
export type InspectionType = "incoming" | "in_process" | "final";
export type InspectionStatus = "pending" | "passed" | "failed" | "conditional";
export type DefectSeverity = "low" | "medium" | "high" | "critical";
export type DefectStatus = "open" | "in_progress" | "resolved" | "closed";
export type JournalEntryStatus = "draft" | "posted" | "reversed";
export type CostCenterType = "cost" | "profit" | "investment";

export interface ERPWarehouseRow {
  id: string; factory_id: string | null; code: string; name: string; name_ar: string | null;
  address: string | null; city: string | null; country: string; phone: string | null;
  is_active: boolean; metadata: Record<string, unknown>; created_at: string; updated_at: string;
}

export interface ERPWarehouseLocationRow {
  id: string; warehouse_id: string; code: string; zone: string | null; aisle: string | null;
  rack: string | null; bin: string | null; capacity: number; is_active: boolean; created_at: string;
}

export interface ERPStockLevelRow {
  id: string; product_id: string; variant_id: string | null; warehouse_id: string;
  location_id: string | null; quantity: number; reserved_quantity: number;
  batch_number: string | null; serial_numbers: string[]; expiration_date: string | null;
  low_stock_threshold: number; unit_cost: number; created_at: string; updated_at: string;
}

export interface ERPStockTransferRow {
  id: string; transfer_number: string; from_warehouse_id: string; to_warehouse_id: string;
  product_id: string; variant_id: string | null; quantity: number; status: TransferStatus;
  notes: string | null; created_by: string | null; created_at: string; updated_at: string;
}

export interface ERPStockAdjustmentRow {
  id: string; adjustment_number: string; product_id: string; variant_id: string | null;
  warehouse_id: string; adjustment_type: AdjustmentType; quantity_before: number;
  quantity_after: number; reason: string | null; created_by: string | null; created_at: string;
}

export interface ERPStockMovementRow {
  id: string; product_id: string; variant_id: string | null; warehouse_id: string;
  movement_type: StockMovementType; quantity: number; reference_type: string | null;
  reference_id: string | null; batch_number: string | null; created_at: string;
}

export interface ERPSupplierRow {
  id: string; code: string; name: string; name_ar: string | null; contact_person: string | null;
  email: string | null; phone: string | null; address: string | null; city: string | null;
  country: string; payment_terms: string; tax_id: string | null; rating: number;
  is_active: boolean; metadata: Record<string, unknown>; created_at: string; updated_at: string;
}

export interface ERPPurchaseRequestRow {
  id: string; request_number: string; supplier_id: string | null;
  status: PurchaseRequestStatus; notes: string | null; requested_by: string | null;
  approved_by: string | null; total_value: number; created_at: string; updated_at: string;
}

export interface ERPPurchaseOrderRow {
  id: string; po_number: string; supplier_id: string; request_id: string | null;
  status: PurchaseOrderStatus; order_date: string; expected_date: string | null;
  received_date: string | null; subtotal: number; tax_amount: number; total: number;
  notes: string | null; created_by: string | null; created_at: string; updated_at: string;
}

export interface ERPPurchaseOrderItemRow {
  id: string; po_id: string; product_id: string; variant_id: string | null;
  quantity: number; received_quantity: number; unit_cost: number; line_total: number; created_at: string;
}

export interface ERPGoodsReceiptRow {
  id: string; receipt_number: string; po_id: string; warehouse_id: string;
  receipt_date: string; status: GoodsReceiptStatus; notes: string | null;
  received_by: string | null; created_at: string;
}

export interface ERPGoodsReceiptItemRow {
  id: string; receipt_id: string; po_item_id: string | null; product_id: string;
  variant_id: string | null; quantity_ordered: number; quantity_received: number;
  batch_number: string | null; expiration_date: string | null; created_at: string;
}

export interface ERPSupplierInvoiceRow {
  id: string; invoice_number: string; supplier_id: string; po_id: string | null;
  invoice_date: string; due_date: string | null; subtotal: number; tax_amount: number;
  total: number; status: SupplierInvoiceStatus; amount_paid: number; notes: string | null;
  created_at: string; updated_at: string;
}

export interface ERPSupplierPaymentRow {
  id: string; payment_number: string; supplier_id: string; invoice_id: string | null;
  amount: number; payment_method: ERPPaymentMethod; payment_date: string; reference: string | null;
  notes: string | null; created_at: string;
}

export interface ERPBOMRow {
  id: string; product_id: string; name: string; description: string | null;
  is_active: boolean; total_cost: number; created_at: string; updated_at: string;
}

export interface ERPBOMItemRow {
  id: string; bom_id: string; component_product_id: string; quantity: number;
  unit_cost: number; line_cost: number; created_at: string;
}

export interface ERPWorkCenterRow {
  id: string; code: string; name: string; name_ar: string | null; machine_type: string | null;
  capacity_per_hour: number; hourly_rate: number; is_active: boolean;
  last_maintenance_at: string | null; metadata: Record<string, unknown>; created_at: string;
}

export interface ERPRoutingRow {
  id: string; product_id: string; name: string; is_active: boolean;
  total_time: number; created_at: string; updated_at: string;
}

export interface ERPRoutingStepRow {
  id: string; routing_id: string; work_center_id: string | null; step_number: number;
  name: string; setup_time: number; run_time: number; created_at: string;
}

export interface ERPProductionOrderRow {
  id: string; production_number: string; product_id: string; bom_id: string | null;
  routing_id: string | null; quantity: number; completed_quantity: number;
  status: ProductionOrderStatus; priority: CRMTaskPriority;
  planned_start: string | null; planned_end: string | null;
  actual_start: string | null; actual_end: string | null;
  material_cost: number; labor_cost: number; overhead_cost: number; total_cost: number;
  notes: string | null; created_by: string | null; created_at: string; updated_at: string;
}

export interface ERPWorkOrderRow {
  id: string; production_order_id: string; work_center_id: string | null;
  routing_step_id: string | null; step_number: number; name: string;
  quantity: number; completed_quantity: number; status: WorkOrderStatus;
  start_time: string | null; end_time: string | null; operator_id: string | null;
  notes: string | null; created_at: string; updated_at: string;
}

export interface ERPInspectionPlanRow {
  id: string; name: string; name_ar: string | null; product_id: string | null;
  inspection_type: InspectionType; sample_size: number; criteria: Record<string, unknown>;
  is_active: boolean; created_at: string; updated_at: string;
}

export interface ERPInspectionRow {
  id: string; inspection_number: string; plan_id: string | null; product_id: string;
  batch_number: string | null; inspection_type: InspectionType;
  quantity_inspected: number; quantity_passed: number; quantity_failed: number;
  status: InspectionStatus; inspector_id: string | null; inspection_date: string;
  notes: string | null; created_at: string;
}

export interface ERPDefectRow {
  id: string; inspection_id: string | null; product_id: string; defect_type: string;
  severity: DefectSeverity; quantity: number; description: string | null;
  corrective_action: string | null; status: DefectStatus;
  reported_by: string | null; resolved_by: string | null;
  created_at: string; updated_at: string;
}

export interface ERPCostCenterRow {
  id: string; code: string; name: string; name_ar: string | null;
  parent_id: string | null; type: CostCenterType; is_active: boolean; created_at: string;
}

export interface ERPJournalEntryRow {
  id: string; entry_number: string; entry_date: string; description: string | null;
  reference_type: string | null; reference_id: string | null; cost_center_id: string | null;
  total_debit: number; total_credit: number; status: JournalEntryStatus;
  created_by: string | null; created_at: string; updated_at: string;
}

export interface ERPJournalLineRow {
  id: string; journal_entry_id: string; account_code: string; account_name: string;
  debit: number; credit: number; description: string | null; created_at: string;
}

// ---- Marketing Platform types ----

export type CampaignType = "email" | "sms" | "push" | "social" | "multi_channel";
export type CampaignStatus = "draft" | "scheduled" | "active" | "paused" | "completed" | "cancelled";
export type CampaignGoal = "awareness" | "conversion" | "retention" | "engagement" | "acquisition" | "upsell";
export type EmailLogStatus = "pending" | "sent" | "delivered" | "bounced" | "opened" | "clicked" | "failed";
export type SMSLogStatus = "pending" | "sent" | "delivered" | "failed";
export type PushStatus = "draft" | "scheduled" | "sent" | "failed";
export type EmailTemplateCategory = "general" | "promotional" | "transactional" | "newsletter" | "welcome" | "abandoned_cart" | "reorder" | "loyalty" | "referral";
export type SMSTemplateCategory = "general" | "promotional" | "transactional" | "otp" | "reminder" | "loyalty" | "referral";
export type SegmentType = "dynamic" | "static";
export type SegmentAudience = "customer" | "merchant" | "factory" | "dropshipper" | "all";
export type CouponType = "campaign" | "automatic" | "referral" | "loyalty";
export type LoyaltyLevel = "bronze" | "silver" | "gold" | "platinum" | "diamond";
export type LoyaltyTxnType = "earn" | "redeem" | "expire" | "adjust";
export type RewardType = "discount" | "free_product" | "free_shipping" | "cashback" | "voucher";
export type ReferralStatus = "pending" | "signed_up" | "converted" | "rewarded" | "expired";
export type WorkflowTrigger = "signup" | "purchase" | "abandoned_cart" | "birthday" | "loyalty_milestone" | "coupon_expired" | "low_stock" | "inactivity" | "manual" | "scheduled" | "referral";
export type WorkflowStatus = "draft" | "active" | "paused" | "archived";
export type SocialPlatform = "facebook" | "instagram" | "whatsapp" | "telegram" | "tiktok" | "twitter" | "linkedin" | "youtube";

export interface MarketingCampaignRow {
  id: string; name: string; name_ar: string | null; type: CampaignType; status: CampaignStatus;
  goal: CampaignGoal; channel: string | null; audience_segment_id: string | null;
  budget: number; spent: number; start_date: string | null; end_date: string | null;
  sent_count: number; open_count: number; click_count: number; conversion_count: number;
  revenue_attributed: number; metadata: Record<string, unknown>; created_by: string | null;
  created_at: string; updated_at: string;
}

export interface MarketingEmailTemplateRow {
  id: string; name: string; name_ar: string | null; subject: string;
  body_html: string; body_text: string | null; variables: string[];
  category: EmailTemplateCategory; is_active: boolean; created_at: string; updated_at: string;
}

export interface MarketingEmailLogRow {
  id: string; campaign_id: string | null; template_id: string | null;
  recipient_email: string; recipient_id: string | null; status: EmailLogStatus;
  subject: string | null; sent_at: string | null; opened_at: string | null;
  clicked_at: string | null; bounce_reason: string | null;
  metadata: Record<string, unknown>; created_at: string;
}

export interface MarketingSMSTemplateRow {
  id: string; name: string; name_ar: string | null; body: string;
  variables: string[]; category: SMSTemplateCategory; is_active: boolean;
  created_at: string; updated_at: string;
}

export interface MarketingSMSLogRow {
  id: string; campaign_id: string | null; template_id: string | null;
  recipient_phone: string; recipient_id: string | null; status: SMSLogStatus;
  body: string | null; sent_at: string | null; error_message: string | null; created_at: string;
}

export interface MarketingPushRow {
  id: string; campaign_id: string | null; title: string; title_ar: string | null;
  body: string; body_ar: string | null; target_segment_id: string | null;
  target_platform: string; scheduled_at: string | null;
  sent_count: number; delivered_count: number; clicked_count: number;
  status: PushStatus; metadata: Record<string, unknown>; created_at: string; updated_at: string;
}

export interface MarketingSegmentRow {
  id: string; name: string; name_ar: string | null; type: SegmentType;
  target_audience: SegmentAudience; rules: unknown[]; member_count: number;
  is_active: boolean; created_at: string; updated_at: string;
}

export interface MarketingCouponRow {
  id: string; code: string; name: string; name_ar: string | null; type: CouponType;
  discount_type: CouponDiscountType; discount_value: number; min_order_value: number;
  max_discount: number; usage_limit: number; usage_count: number; per_user_limit: number;
  campaign_id: string | null; starts_at: string | null; expires_at: string | null;
  is_active: boolean; metadata: Record<string, unknown>; created_at: string; updated_at: string;
}

export interface MarketingLoyaltyProgramRow {
  id: string; user_id: string; points: number; level: LoyaltyLevel;
  total_earned: number; total_redeemed: number; tier_threshold: number;
  metadata: Record<string, unknown>; created_at: string; updated_at: string;
}

export interface MarketingLoyaltyRewardRow {
  id: string; name: string; name_ar: string | null; description: string | null;
  points_required: number; reward_type: RewardType; reward_value: number;
  is_active: boolean; created_at: string;
}

export interface MarketingLoyaltyTxnRow {
  id: string; program_id: string; user_id: string; transaction_type: LoyaltyTxnType;
  points: number; reference_type: string | null; reference_id: string | null;
  expires_at: string | null; created_at: string;
}

export interface MarketingReferralRow {
  id: string; referrer_id: string; referral_code: string; referred_id: string | null;
  status: ReferralStatus; referrer_reward_type: string; referrer_reward_value: number;
  referred_reward_type: string; referred_reward_value: number;
  converted_at: string | null; created_at: string; updated_at: string;
}

export interface MarketingWorkflowRow {
  id: string; name: string; name_ar: string | null; trigger_type: WorkflowTrigger;
  trigger_config: Record<string, unknown>; status: WorkflowStatus;
  steps: unknown[]; enrolled_count: number; completed_count: number;
  is_active: boolean; created_at: string; updated_at: string;
}

export interface MarketingSocialAccountRow {
  id: string; platform: SocialPlatform; account_name: string; handle: string | null;
  is_connected: boolean; access_token_encrypted: string | null;
  metadata: Record<string, unknown>; last_synced_at: string | null;
  created_at: string; updated_at: string;
}

// ---- BI Platform types ----

export type BISummaryEntityType = "platform" | "marketplace" | "orders" | "inventory" | "manufacturing" | "crm" | "marketing" | "erp" | "finance" | "ai";
export type BISnapshotType = "daily" | "monthly" | "quarterly" | "yearly" | "ad_hoc";
export type BIReportType = "sales" | "revenue" | "profit" | "inventory" | "manufacturing" | "crm" | "marketing" | "ai" | "erp" | "finance" | "executive";
export type BIReportFrequency = "daily" | "weekly" | "monthly" | "quarterly";
export type BIReportFormat = "pdf" | "excel" | "csv";
export type BIAlertType = "revenue_drop" | "sales_spike" | "low_inventory" | "high_churn" | "failed_payments" | "goal_missed" | "goal_achieved" | "threshold_breach";
export type BIAlertSeverity = "low" | "medium" | "high" | "critical";
export type BIAlertStatus = "active" | "acknowledged" | "resolved" | "dismissed";
export type BIForecastMetric = "revenue" | "sales" | "inventory" | "customer_growth" | "churn" | "orders" | "gmv" | "profit";
export type BIForecastPeriod = "daily" | "weekly" | "monthly" | "quarterly";
export type BIInsightType = "executive_summary" | "recommendation" | "trend" | "risk" | "opportunity" | "anomaly";
export type BIInsightSeverity = "info" | "low" | "medium" | "high" | "critical";
export type BIInsightCategory = "general" | "sales" | "revenue" | "inventory" | "manufacturing" | "crm" | "marketing" | "erp" | "finance" | "ai" | "customer";
export type BIInsightStatus = "active" | "viewed" | "actioned" | "dismissed";
export type BIScorecardStatus = "on_track" | "at_risk" | "behind" | "exceeded" | "achieved";
export type BIScorecardPeriod = "daily" | "weekly" | "monthly" | "quarterly" | "yearly";

export interface BIDailySummaryRow {
  id: string; summary_date: string; country: string;
  total_orders: number; total_revenue: number; total_profit: number; total_gmv: number;
  new_customers: number; new_merchants: number; new_factories: number; new_dropshippers: number;
  active_listings: number; units_sold: number; avg_order_value: number;
  refund_count: number; refund_amount: number;
  metadata: Record<string, unknown>; created_at: string;
}

export interface BIMonthlySummaryRow {
  id: string; year: number; month: number; country: string;
  total_orders: number; total_revenue: number; total_profit: number; total_gmv: number;
  new_customers: number; new_merchants: number; new_factories: number; new_dropshippers: number;
  units_sold: number; avg_order_value: number;
  refund_count: number; refund_amount: number;
  metadata: Record<string, unknown>; created_at: string;
}

export interface BIYearlySummaryRow {
  id: string; year: number; country: string;
  total_orders: number; total_revenue: number; total_profit: number; total_gmv: number;
  new_customers: number; new_merchants: number; new_factories: number; new_dropshippers: number;
  units_sold: number; avg_order_value: number;
  refund_count: number; refund_amount: number;
  metadata: Record<string, unknown>; created_at: string;
}

export interface BISnapshotRow {
  id: string; snapshot_type: BISnapshotType; entity_type: BISummaryEntityType;
  metrics: Record<string, unknown>; dimensions: Record<string, unknown>;
  snapshot_date: string; created_at: string;
}

export interface BIScheduledReportRow {
  id: string; name: string; name_ar: string | null; report_type: BIReportType;
  frequency: BIReportFrequency; format: BIReportFormat;
  recipients: string[]; filters: Record<string, unknown>;
  next_run_at: string | null; last_run_at: string | null;
  is_active: boolean; created_by: string | null;
  created_at: string; updated_at: string;
}

export interface BIAlertRow {
  id: string; alert_type: BIAlertType; severity: BIAlertSeverity;
  title: string; message: string;
  metric_value: number; threshold_value: number;
  entity_type: string | null; entity_id: string | null;
  status: BIAlertStatus; acknowledged_by: string | null;
  created_at: string; updated_at: string;
}

export interface BIForecastRow {
  id: string; metric: BIForecastMetric; period: BIForecastPeriod;
  target_date: string; predicted_value: number;
  confidence_lower: number; confidence_upper: number;
  confidence_score: number; model_version: string;
  factors: Record<string, unknown>; created_at: string;
}

export interface BIAIInsightRow {
  id: string; insight_type: BIInsightType;
  title: string; title_ar: string | null;
  description: string; description_ar: string | null;
  severity: BIInsightSeverity; category: BIInsightCategory;
  confidence_score: number;
  related_entity_type: string | null; related_entity_id: string | null;
  action_items: unknown[]; metadata: Record<string, unknown>;
  status: BIInsightStatus; created_at: string;
}

export interface BIScorecardRow {
  id: string; name: string; name_ar: string | null;
  metric: string; target_value: number; actual_value: number;
  unit: string; period: BIScorecardPeriod; status: BIScorecardStatus;
  owner_id: string | null; created_at: string; updated_at: string;
}

// ---- Developer Platform types ----

export type APIKeyOwnerType = "personal" | "organization";
export type RateLimitIdentifierType = "api_key" | "organization" | "ip" | "user";
export type WebhookDeliveryStatus = "pending" | "delivered" | "failed" | "retrying" | "replayed";

export interface DevAPIKeyRow {
  id: string; name: string; key_prefix: string; key_hash: string;
  owner_id: string; owner_type: APIKeyOwnerType; organization_id: string | null;
  scopes: string[]; ip_restrictions: string[];
  expires_at: string | null; last_used_at: string | null; last_used_ip: string | null;
  is_active: boolean; revoked_at: string | null; revoked_reason: string | null;
  created_at: string; updated_at: string;
}

export interface DevOAuthAppRow {
  id: string; name: string; description: string | null;
  client_id: string; client_secret_hash: string;
  redirect_uris: string[]; scopes: string[];
  owner_id: string; is_confidential: boolean; pkce_required: boolean;
  is_active: boolean; logo_url: string | null; website_url: string | null;
  created_at: string; updated_at: string;
}

export interface DevOAuthTokenRow {
  id: string; token_hash: string; app_id: string | null;
  user_id: string; scopes: string[];
  refresh_token_hash: string | null;
  expires_at: string; refresh_expires_at: string | null;
  is_revoked: boolean; revoked_at: string | null; created_at: string;
}

export interface DevWebhookEndpointRow {
  id: string; name: string; url: string; signing_secret: string;
  owner_id: string; event_types: string[]; is_active: boolean;
  retry_policy: { max_retries?: number; backoff_seconds?: number[] };
  last_triggered_at: string | null; last_status: string | null;
  created_at: string; updated_at: string;
}

export interface DevWebhookDeliveryRow {
  id: string; endpoint_id: string; event_type: string;
  payload: Record<string, unknown>; request_headers: Record<string, unknown>;
  response_status: number | null; response_body: string | null;
  attempt: number; status: WebhookDeliveryStatus;
  latency_ms: number | null; next_retry_at: string | null; created_at: string;
}

export interface DevAPILogRow {
  id: string; api_key_id: string | null; oauth_app_id: string | null;
  user_id: string | null; method: string; path: string;
  status_code: number; response_time_ms: number;
  request_ip: string | null; request_body: Record<string, unknown> | null;
  response_body: Record<string, unknown> | null;
  error_message: string | null; user_agent: string | null;
  api_version: string; created_at: string;
}

export interface DevRateLimitRow {
  id: string; identifier: string; identifier_type: RateLimitIdentifierType;
  requests_per_minute: number; requests_per_hour: number;
  requests_per_day: number; burst_limit: number;
  current_minute_count: number; current_hour_count: number;
  current_day_count: number; last_request_at: string | null;
  created_at: string; updated_at: string;
}

// ---- Phase 16: Super Admin Control Center types ----

export type ThemeVersionStatus = "draft" | "live" | "preview" | "archived";

export interface ThemeVersionRow {
  id: string; version_label: string; status: ThemeVersionStatus;
  config: Record<string, unknown>; parent_version_id: string | null;
  created_by: string | null; published_at: string | null;
  created_at: string; updated_at: string;
}

export interface WebsiteSettingRow {
  id: string; key: string; value: Record<string, unknown>;
  category: string; is_public: boolean; updated_by: string | null;
  created_at: string; updated_at: string;
}

export interface HomepageSectionRow {
  id: string; section_type: string; title: string | null;
  config: Record<string, unknown>; sort_order: number; is_enabled: boolean;
  updated_by: string | null; created_at: string; updated_at: string;
}

export type AdType = "banner" | "carousel" | "popup" | "sidebar" | "video";
export type AdPosition = "homepage" | "category" | "search" | "checkout" | "dashboard" | "sidebar" | "popup" | "banner";
export type AdTargetAudience = "customer" | "merchant" | "factory" | "dropshipper" | "everyone";
export type AdStatus = "draft" | "active" | "paused" | "expired";

export interface AdvertisementRow {
  id: string; name: string; ad_type: AdType; position: AdPosition;
  target_audience: AdTargetAudience; image_url: string | null;
  video_url: string | null; link_url: string | null; html_content: string | null;
  start_date: string | null; end_date: string | null; status: AdStatus;
  impressions_count: number; clicks_count: number; revenue: number;
  created_by: string | null; created_at: string; updated_at: string;
}

export type SubscriptionPlanType = "free" | "basic" | "pro" | "enterprise";
export type SubscriptionGrantStatus = "active" | "expired" | "revoked";

export interface SubscriptionGrantRow {
  id: string; user_id: string; user_email: string | null;
  plan: SubscriptionPlanType; duration_months: number | null; is_lifetime: boolean;
  status: SubscriptionGrantStatus; starts_at: string; expires_at: string | null;
  reason: string | null; granted_by: string | null; created_at: string;
}

export type BulkImportStatus = "pending" | "validating" | "importing" | "completed" | "failed" | "paused";
export type BulkImportFormat = "csv" | "xlsx";

export interface BulkImportJobRow {
  id: string; owner_id: string; owner_type: string;
  file_name: string; file_format: BulkImportFormat;
  total_rows: number; processed_rows: number; success_rows: number; error_rows: number;
  status: BulkImportStatus; progress: number; error_report_url: string | null;
  metadata: Record<string, unknown>; started_at: string | null;
  completed_at: string | null; created_at: string; updated_at: string;
}

export interface BulkImportErrorRow {
  id: string; job_id: string; row_number: number; field_name: string | null;
  error_type: string; error_message: string; row_data: Record<string, unknown> | null;
  created_at: string;
}