import { supabase } from "@/lib/supabase";
import type { Coupon, TaxRule, Currency } from "@/lib/types";

export interface CouponValidationResult {
  valid: boolean;
  coupon?: Coupon;
  error?: string;
  discountAmount?: number;
}

export async function validateCoupon(
  code: string,
  subtotal: number,
  customerId: string,
): Promise<CouponValidationResult> {
  const { data: coupon, error } = await supabase
    .from("coupons")
    .select("*")
    .eq("code", code.trim().toUpperCase())
    .maybeSingle();

  if (error || !coupon) {
    return { valid: false, error: "couponInvalid" };
  }

  const c = coupon as Coupon;

  if (!c.is_active) return { valid: false, coupon: c, error: "couponNotActive" };
  if (c.expires_at && new Date(c.expires_at) < new Date()) return { valid: false, coupon: c, error: "couponExpired" };
  if (c.starts_at && new Date(c.starts_at) > new Date()) return { valid: false, coupon: c, error: "couponNotActive" };
  if (c.min_order_amount > subtotal) return { valid: false, coupon: c, error: "couponMinNotMet" };
  if (c.usage_limit !== null && c.used_count >= c.usage_limit) return { valid: false, coupon: c, error: "couponLimitReached" };

  const { count } = await supabase
    .from("coupon_usages")
    .select("id", { count: "exact", head: true })
    .eq("coupon_id", c.id)
    .eq("customer_id", customerId);
  if ((count ?? 0) >= c.per_customer_limit) return { valid: false, coupon: c, error: "couponAlreadyUsed" };

  let discountAmount = 0;
  if (c.discount_type === "percentage") {
    discountAmount = (subtotal * c.discount_value) / 100;
    if (c.max_discount_amount !== null) discountAmount = Math.min(discountAmount, c.max_discount_amount);
  } else {
    discountAmount = Math.min(c.discount_value, subtotal);
  }

  return { valid: true, coupon: c, discountAmount };
}

export async function recordCouponUsage(
  couponId: string,
  customerId: string,
  orderId: string,
  subtotal: number,
): Promise<{ success: boolean; discountAmount?: number; error?: string }> {
  const { data, error } = await supabase.rpc("claim_coupon", {
    p_coupon_id: couponId,
    p_customer_id: customerId,
    p_order_id: orderId,
    p_subtotal: subtotal,
  });

  if (error) return { success: false, error: error.message };

  const result = data as { discount_amount: number | null; error: string | null } | null;
  if (!result || result.error) {
    return { success: false, error: result?.error ?? "unknown" };
  }

  return { success: true, discountAmount: Number(result.discount_amount) };
}

export async function getTaxRules(countryId?: string | null): Promise<TaxRule[]> {
  let query = supabase.from("tax_rules").select("*").eq("is_active", true);
  if (countryId) query = query.eq("country_id", countryId);
  const { data, error } = await query.order("created_at");
  if (error) return [];
  return (data as TaxRule[]) ?? [];
}

export function calculateTax(
  subtotal: number,
  taxRules: TaxRule[],
  isDiscounted: boolean = false,
): number {
  if (taxRules.length === 0) return 0;
  const applicableAmount = isDiscounted ? subtotal : subtotal;
  let totalTax = 0;
  for (const rule of taxRules) {
    totalTax += (applicableAmount * rule.rate_percent) / 100;
  }
  return Math.round(totalTax * 100) / 100;
}

export async function getCurrencies(): Promise<Currency[]> {
  const { data, error } = await supabase.from("currencies").select("*").eq("is_active", true).order("code");
  if (error) return [];
  return (data as Currency[]) ?? [];
}

export async function getExchangeRate(fromCurrencyId: string, toCurrencyId: string): Promise<number> {
  if (fromCurrencyId === toCurrencyId) return 1;
  return 1;
}

export function formatCurrency(amount: number, currencyCode?: string, currencySymbol?: string, lang: string = "en"): string {
  const formatted = new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
  if (currencySymbol) return `${formatted} ${currencySymbol}`;
  if (currencyCode) return `${formatted} ${currencyCode}`;
  return formatted;
}

export function generateOrderNumber(prefix: string, count: number): string {
  return `${prefix}-${String(count + 1).padStart(4, "0")}`;
}

export function generateInvoiceNumber(prefix: string, count: number): string {
  return `${prefix}-${String(count + 1).padStart(4, "0")}`;
}

export function generateShipmentNumber(count: number): string {
  return `SHP-${String(count + 1).padStart(4, "0")}`;
}

export async function createOrderEvent(
  orderType: string,
  orderId: string,
  eventType: string,
  title: string,
  description?: string | null,
  metadata?: Record<string, unknown>,
) {
  await supabase.from("order_events").insert({
    order_type: orderType,
    order_id: orderId,
    event_type: eventType,
    title,
    description: description ?? null,
    metadata: metadata ?? {},
  });
}

export async function incrementProductView(productId: string): Promise<void> {
  await supabase.rpc("increment_product_view", { p_product_id: productId });
}

export async function reserveInventory(
  productId: string,
  factoryId: string,
  orderType: string,
  orderId: string,
  quantity: number,
): Promise<{ success: boolean; reservationId?: string; error?: string }> {
  const { data, error } = await supabase.rpc("reserve_inventory", {
    p_product_id: productId,
    p_factory_id: factoryId,
    p_order_type: orderType,
    p_order_id: orderId,
    p_quantity: quantity,
  });

  if (error) return { success: false, error: error.message };

  const result = data as { reservation_id: string | null; error: string | null } | null;
  if (!result || result.error) {
    return { success: false, error: result?.error ?? "unknown" };
  }

  return { success: true, reservationId: result.reservation_id ?? undefined };
}

export async function deductInventory(
  reservationId: string,
): Promise<{ success: boolean; error?: string }> {
  const { data, error } = await supabase.rpc("deduct_inventory", {
    p_reservation_id: reservationId,
  });

  if (error) return { success: false, error: error.message };

  const result = data as { success: boolean; error: string | null } | null;
  if (!result || !result.success) {
    return { success: false, error: result?.error ?? "unknown" };
  }

  return { success: true };
}

export async function releaseReservation(reservationId: string): Promise<{ success: boolean; error?: string }> {
  const { data, error } = await supabase.rpc("release_reservation", {
    p_reservation_id: reservationId,
  });

  if (error) return { success: false, error: error.message };

  const result = data as { success: boolean; error: string | null } | null;
  if (!result || !result.success) {
    return { success: false, error: result?.error ?? "unknown" };
  }

  return { success: true };
}
