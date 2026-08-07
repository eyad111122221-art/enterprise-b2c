import { supabase } from "@/lib/supabase";
import type { ExchangeRate } from "@/lib/types";

let rateCache: Map<string, number> = new Map();
let cacheTime = 0;
const CACHE_TTL = 5 * 60 * 1000;

async function loadRates(): Promise<Map<string, number>> {
  const now = Date.now();
  if (rateCache.size > 0 && now - cacheTime < CACHE_TTL) return rateCache;
  const { data, error } = await supabase.from("exchange_rates").select("*");
  if (!error && data) {
    rateCache = new Map(
      (data as ExchangeRate[]).map((r) => [`${r.base_currency}_${r.quote_currency}`, Number(r.rate)]),
    );
    cacheTime = now;
  }
  return rateCache;
}

export async function convertCurrency(
  amount: number,
  fromCurrency: string,
  toCurrency: string,
): Promise<number> {
  if (fromCurrency === toCurrency) return amount;
  const rates = await loadRates();
  const directRate = rates.get(`${fromCurrency}_${toCurrency}`);
  if (directRate) return Math.round(amount * directRate * 100) / 100;
  const reverseRate = rates.get(`${toCurrency}_${fromCurrency}`);
  if (reverseRate) return Math.round((amount / reverseRate) * 100) / 100;
  const toUsd = rates.get(`${fromCurrency}_USD`);
  const fromUsd = rates.get(`USD_${toCurrency}`);
  if (toUsd && fromUsd) return Math.round(amount * toUsd * fromUsd * 100) / 100;
  return amount;
}

export async function getAllExchangeRates(): Promise<ExchangeRate[]> {
  const { data, error } = await supabase.from("exchange_rates").select("*").order("base_currency", { ascending: true });
  if (error) return [];
  return data as ExchangeRate[];
}

export async function updateExchangeRate(
  baseCurrency: string,
  quoteCurrency: string,
  rate: number,
  source: "manual" | "api" = "manual",
): Promise<void> {
  await supabase.from("exchange_rates").upsert(
    { base_currency: baseCurrency, quote_currency: quoteCurrency, rate, source, recorded_at: new Date().toISOString() },
    { onConflict: "base_currency,quote_currency" },
  );
  rateCache.clear();
  cacheTime = 0;
}

export function clearRateCache(): void {
  rateCache.clear();
  cacheTime = 0;
}
