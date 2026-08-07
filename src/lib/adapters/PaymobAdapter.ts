import type { PaymentAdapter, PaymentIntent } from "@/lib/types";

interface PaymobProviderConfig {
  api_key?: string;
  integration_id?: string | number;
  iframe_id?: string;
  webhook_secret?: string;
}

function extractProviderConfig(metadata: Record<string, unknown> | undefined): PaymobProviderConfig {
  const cfg = (metadata?.provider_config ?? {}) as PaymobProviderConfig;
  return cfg;
}

export class PaymobAdapter implements PaymentAdapter {
  readonly key = "paymob";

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
      id: `paymob_${params.orderId}_${Date.now()}`,
      amount: params.amount,
      currency: params.currency,
      status: "pending",
      provider: this.key,
      reference: params.orderId,
      checkout_url: null,
      metadata: {
        ...params.metadata,
        method: params.method ?? "card",
        integration_id: cfg.integration_id ?? null,
      },
    };
    return { intent };
  }

  async verifyCallback(payload: Record<string, unknown>): Promise<{ verified: boolean; intent?: PaymentIntent; error?: string }> {
    const success = payload.success === true || payload.success === "true" || payload.pending === false;
    const txnId = String(payload.id ?? payload.order ?? "");
    const amount = Number(payload.amount_cents ?? payload.cents_amount ?? 0) / 100;
    return {
      verified: success,
      intent: {
        id: `paymob_${txnId}`,
        amount,
        currency: String(payload.currency ?? "EGP"),
        status: success ? "succeeded" : "failed",
        provider: this.key,
        reference: String(payload.order ?? ""),
        checkout_url: null,
        metadata: payload,
      },
    };
  }

  async refund(params: { intentId: string; amount?: number }): Promise<{ success: boolean; error?: string }> {
    const { supabase } = await import("@/lib/supabase");
    const { data: provider } = await supabase
      .from("payment_providers")
      .select("config")
      .eq("key", this.key)
      .maybeSingle();

    const cfg = (provider?.config ?? {}) as PaymobProviderConfig;
    if (!cfg.api_key) return { success: false, error: "Paymob API key not configured" };

    try {
      const authRes = await fetch("https://accept.paymob.com/api/auth/tokens", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ api_key: cfg.api_key }),
      });
      if (!authRes.ok) return { success: false, error: "Paymob auth failed" };
      const authData = await authRes.json();
      const token = authData.token;

      const refundRes = await fetch("https://accept.paymob.com/api/refunds/refund", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          auth_token: token,
          transaction_id: params.intentId,
          amount_cents: params.amount ? Math.round(params.amount * 100) : undefined,
        }),
      });

      if (!refundRes.ok) {
        const err = await refundRes.json().catch(() => ({}));
        return { success: false, error: (err as Record<string, unknown>).message as string ?? "Refund failed" };
      }
      return { success: true };
    } catch {
      return { success: false, error: "Network error during refund" };
    }
  }
}
