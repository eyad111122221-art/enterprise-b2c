import type { PaymentAdapter, PaymentIntent } from "@/lib/types";

interface FawryProviderConfig {
  merchant_code?: string;
  merchant_pin?: string;
  security_key?: string;
  webhook_secret?: string;
}

function extractProviderConfig(metadata: Record<string, unknown> | undefined): FawryProviderConfig {
  const cfg = (metadata?.provider_config ?? {}) as FawryProviderConfig;
  return cfg;
}

export class FawryAdapter implements PaymentAdapter {
  readonly key = "fawry";

  async createIntent(params: {
    amount: number;
    currency: string;
    orderId: string;
    customerEmail: string;
    method?: string;
    metadata?: Record<string, unknown>;
  }): Promise<{ intent: PaymentIntent; error?: string }> {
    const cfg = extractProviderConfig(params.metadata);
    const reference = `fawry_${params.orderId}_${Date.now()}`;
    const intent: PaymentIntent = {
      id: reference,
      amount: params.amount,
      currency: params.currency,
      status: "pending",
      provider: this.key,
      reference: params.orderId,
      checkout_url: null,
      metadata: {
        ...params.metadata,
        method: params.method ?? "fawry_pay",
        fawry_ref: reference,
        payment_expiry: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
        merchant_code: cfg.merchant_code ?? null,
      },
    };
    return { intent };
  }

  async verifyCallback(payload: Record<string, unknown>): Promise<{ verified: boolean; intent?: PaymentIntent; error?: string }> {
    const status = String(payload.orderStatus ?? payload.status ?? "").toLowerCase();
    const success = status === "paid" || status === "completed" || status === "success";
    const amount = Number(payload.amount ?? payload.orderAmount ?? 0);
    return {
      verified: success,
      intent: {
        id: `fawry_${payload.referenceNumber ?? payload.merchantRefNumber ?? ""}`,
        amount,
        currency: "EGP",
        status: success ? "succeeded" : "failed",
        provider: this.key,
        reference: String(payload.merchantRefNumber ?? ""),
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

    const cfg = (provider?.config ?? {}) as FawryProviderConfig;
    if (!cfg.merchant_code || !cfg.security_key) {
      return { success: false, error: "Fawry merchant credentials not configured" };
    }

    try {
      const signatureInput = `${cfg.merchant_code}${params.intentId}${cfg.security_key}`;
      const msgUint8 = new TextEncoder().encode(signatureInput);
      const hashBuffer = await crypto.subtle.digest("SHA-256", msgUint8);
      const signature = Array.from(new Uint8Array(hashBuffer))
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");

      const res = await fetch("https://atfawry.fawrystaging.com/ECommerceWeb/api/payments/refund", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          merchantCode: cfg.merchant_code,
          referenceNumber: params.intentId,
          refundAmount: params.amount ?? undefined,
          signature,
        }),
      });

      if (!res.ok) {
        return { success: false, error: "Fawry refund request failed" };
      }
      const data = await res.json().catch(() => ({}));
      const code = (data as Record<string, unknown>).code as string | undefined;
      if (code && code !== "200" && code !== "0") {
        return { success: false, error: `Fawry error: ${code}` };
      }
      return { success: true };
    } catch {
      return { success: false, error: "Network error during refund" };
    }
  }
}
