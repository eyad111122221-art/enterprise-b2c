import type { PaymentAdapter, PaymentIntent } from "@/lib/types";

interface StripeProviderConfig {
  secret_key?: string;
  publishable_key?: string;
  webhook_secret?: string;
}

function extractProviderConfig(metadata: Record<string, unknown> | undefined): StripeProviderConfig {
  const cfg = (metadata?.provider_config ?? {}) as StripeProviderConfig;
  return cfg;
}

export class StripeAdapter implements PaymentAdapter {
  readonly key = "stripe";

  async createIntent(params: {
    amount: number;
    currency: string;
    orderId: string;
    customerEmail: string;
    method?: string;
    metadata?: Record<string, unknown>;
  }): Promise<{ intent: PaymentIntent; error?: string }> {
    const cfg = extractProviderConfig(params.metadata);
    const intent: PaymentIntent = {
      id: `stripe_${params.orderId}_${Date.now()}`,
      amount: params.amount,
      currency: params.currency.toLowerCase(),
      status: "pending",
      provider: this.key,
      reference: params.orderId,
      checkout_url: null,
      metadata: {
        ...params.metadata,
        method: params.method ?? "card",
        publishable_key: cfg.publishable_key ?? null,
      },
    };
    return { intent };
  }

  async verifyCallback(payload: Record<string, unknown>): Promise<{ verified: boolean; intent?: PaymentIntent; error?: string }> {
    const eventType = String(payload.type ?? "");
    const object = (payload.data as Record<string, unknown> | undefined)?.object as Record<string, unknown> | undefined;
    const succeeded = eventType === "payment_intent.succeeded" || object?.status === "succeeded";
    const amount = Number(object?.amount ?? 0) / 100;
    return {
      verified: succeeded,
      intent: {
        id: String(object?.id ?? payload.id ?? ""),
        amount,
        currency: String(object?.currency ?? "usd"),
        status: succeeded ? "succeeded" : "failed",
        provider: this.key,
        reference: String((object?.metadata as Record<string, unknown> | undefined)?.order_id ?? ""),
        checkout_url: null,
        metadata: payload,
      },
    };
  }

  async refund(params: { intentId: string; amount?: number }): Promise<{ success: boolean; error?: string }> {
    const { data: provider } = await (await import("@/lib/supabase")).supabase
      .from("payment_providers")
      .select("config")
      .eq("key", this.key)
      .maybeSingle();

    const cfg = (provider?.config ?? {}) as StripeProviderConfig;
    if (!cfg.secret_key) return { success: false, error: "Stripe secret key not configured" };

    try {
      const res = await fetch("https://api.stripe.com/v1/refunds", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${cfg.secret_key}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: new URLSearchParams({
          "payment_intent": params.intentId,
          ...(params.amount ? { amount: String(Math.round(params.amount * 100)) } : {}),
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        return { success: false, error: (err as Record<string, unknown>).error as string ?? "Refund failed" };
      }
      return { success: true };
    } catch {
      return { success: false, error: "Network error during refund" };
    }
  }
}
