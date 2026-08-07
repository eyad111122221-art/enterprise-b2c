import { supabase } from "@/lib/supabase";
import type { TaxConfiguration } from "@/lib/types";

export async function getTaxConfigurations(countryId: string): Promise<TaxConfiguration[]> {
  const { data, error } = await supabase
    .from("tax_configurations")
    .select("*")
    .eq("country_id", countryId)
    .eq("is_enabled", true);
  if (error) return [];
  return data as TaxConfiguration[];
}

export interface TaxCalculationResult {
  taxAmount: number;
  ratePercent: number;
  taxName: string;
  appliedRules: Array<{ name: string; rate: number; amount: number }>;
}

export function calculateTax(
  rules: TaxConfiguration[],
  subtotal: number,
  shippingCost: number = 0,
): TaxCalculationResult {
  let taxAmount = 0;
  const appliedRules: Array<{ name: string; rate: number; amount: number }> = [];

  for (const rule of rules) {
    if (rule.min_amount !== null && subtotal < rule.min_amount) continue;
    if (rule.max_amount !== null && subtotal > rule.max_amount) continue;

    const taxableAmount = rule.applies_to_shipping ? subtotal + shippingCost : subtotal;
    const ruleTax = (taxableAmount * rule.rate_percent) / 100;
    taxAmount += ruleTax;
    appliedRules.push({ name: rule.name, rate: rule.rate_percent, amount: ruleTax });
  }

  const ratePercent = appliedRules.reduce((sum, r) => sum + r.rate, 0);
  return {
    taxAmount: Math.round(taxAmount * 100) / 100,
    ratePercent,
    taxName: appliedRules.map((r) => r.name).join(" + "),
    appliedRules,
  };
}

export async function calculateTaxForOrder(
  countryId: string,
  subtotal: number,
  shippingCost: number = 0,
): Promise<TaxCalculationResult> {
  const rules = await getTaxConfigurations(countryId);
  return calculateTax(rules, subtotal, shippingCost);
}
