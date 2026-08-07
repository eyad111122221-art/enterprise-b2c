import type { PaymentAdapter, PaymentIntent } from "@/lib/types";

export class CodAdapter implements PaymentAdapter {
  readonly key = "cod";

  async createIntent(params: {
    amount: number;
    currency: string;
    orderId: string;
    customerEmail: string;
    method?: string;
    metadata?: Record<string, unknown>;
  }): Promise<{ intent: PaymentIntent; error?: string }> {
    const intent: PaymentIntent = {
      id: `cod_${params.orderId}_${Date.now()}`,
      amount: params.amount,
      currency: params.currency,
      status: "pending",
      provider: this.key,
      reference: params.orderId,
      checkout_url: null,
      metadata: {
        ...params.metadata,
        method: "cod",
        instructions: "Pay with cash upon delivery",
      },
    };
    return { intent };
  }

  async verifyCallback(payload: Record<string, unknown>): Promise<{ verified: boolean; intent?: PaymentIntent; error?: string }> {
    const status = String(payload.status ?? "").toLowerCase();
    const success = status === "paid" || status === "delivered" || status === "succeeded";
    return {
      verified: success,
      intent: {
        id: `cod_${payload.order_id ?? ""}`,
        amount: Number(payload.amount ?? 0),
        currency: String(payload.currency ?? "EGP"),
        status: success ? "succeeded" : "pending",
        provider: this.key,
        reference: String(payload.order_id ?? ""),
        checkout_url: null,
        metadata: payload,
      },
    };
  }

  async refund(): Promise<{ success: boolean; error?: string }> {
    return { success: true };
  }
}
