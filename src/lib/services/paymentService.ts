import { supabase } from "@/lib/supabase";
import type { PaymentAdapter, PaymentIntent, PaymentProvider } from "@/lib/types";
import { PaymobAdapter } from "@/lib/adapters/PaymobAdapter";
import { FawryAdapter } from "@/lib/adapters/FawryAdapter";
import { CodAdapter } from "@/lib/adapters/CodAdapter";
import { StripeAdapter } from "@/lib/adapters/StripeAdapter";
import { WalletAdapter } from "@/lib/adapters/WalletAdapter";
import { logActivity } from "@/lib/activityFeed";

const adapterRegistry: Record<string, PaymentAdapter> = {
  paymob: new PaymobAdapter(),
  fawry: new FawryAdapter(),
  cod: new CodAdapter(),
  stripe: new StripeAdapter(),
  wallet: new WalletAdapter(),
};

export async function getEnabledPaymentProviders(): Promise<PaymentProvider[]> {
  const { data, error } = await supabase
    .from("payment_providers")
    .select("*")
    .eq("is_enabled", true)
    .order("display_order", { ascending: true });
  if (error) return [];
  return data as PaymentProvider[];
}

export function getPaymentAdapter(providerKey: string): PaymentAdapter | null {
  return adapterRegistry[providerKey] ?? null;
}

export async function createPaymentIntent(params: {
  providerKey: string;
  amount: number;
  currency: string;
  orderId: string;
  customerEmail: string;
  method?: string;
  metadata?: Record<string, unknown>;
}): Promise<{ intent?: PaymentIntent; error?: string }> {
  const adapter = getPaymentAdapter(params.providerKey);
  if (!adapter) return { error: `Unknown payment provider: ${params.providerKey}` };

  const { data: provider } = await supabase
    .from("payment_providers")
    .select("*")
    .eq("key", params.providerKey)
    .maybeSingle();

  if (!provider || !provider.is_enabled) {
    return { error: `Payment provider ${params.providerKey} is not enabled` };
  }

  const { intent, error } = await adapter.createIntent({
    amount: params.amount,
    currency: params.currency,
    orderId: params.orderId,
    customerEmail: params.customerEmail,
    method: params.method,
    metadata: { ...params.metadata, provider_config: provider.config },
  });

  if (error) return { error };
  if (!intent) return { error: "Failed to create payment intent" };

  await logActivity("payment.intent_created", `Payment intent created for order ${params.orderId} via ${params.providerKey}`, {
    entityType: "order",
    entityId: params.orderId,
    metadata: { provider: params.providerKey, amount: params.amount, currency: params.currency },
  });

  return { intent };
}

export async function verifyPaymentCallback(
  providerKey: string,
  payload: Record<string, unknown>,
): Promise<{ verified: boolean; intent?: PaymentIntent; error?: string }> {
  const adapter = getPaymentAdapter(providerKey);
  if (!adapter) return { verified: false, error: `Unknown payment provider: ${providerKey}` };

  const result = await adapter.verifyCallback(payload);
  if (result.verified && result.intent) {
    await logActivity("payment.verified", `Payment verified for ${result.intent.reference} via ${providerKey}`, {
      entityType: "order",
      entityId: result.intent.reference,
      metadata: { provider: providerKey, amount: result.intent.amount, status: result.intent.status },
    });
  }
  return result;
}

export async function refundPayment(
  providerKey: string,
  intentId: string,
  amount?: number,
): Promise<{ success: boolean; error?: string }> {
  const adapter = getPaymentAdapter(providerKey);
  if (!adapter) return { success: false, error: `Unknown payment provider: ${providerKey}` };
  const result = await adapter.refund({ intentId, amount });
  await logActivity("payment.refunded", `Payment refunded for ${intentId} via ${providerKey}`, {
    metadata: { provider: providerKey, intentId, amount },
  });
  return result;
}
