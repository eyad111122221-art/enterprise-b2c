import type { PaymentAdapter, PaymentIntent } from "@/lib/types";
import { supabase } from "@/lib/supabase";

export class WalletAdapter implements PaymentAdapter {
  readonly key = "wallet";

  async createIntent(params: {
    amount: number;
    currency: string;
    orderId: string;
    customerEmail: string;
    method?: string;
    metadata?: Record<string, unknown>;
  }): Promise<{ intent: PaymentIntent; error?: string }> {
    const intent: PaymentIntent = {
      id: `wallet_${params.orderId}_${Date.now()}`,
      amount: params.amount,
      currency: params.currency,
      status: "pending",
      provider: this.key,
      reference: params.orderId,
      checkout_url: null,
      metadata: {
        ...params.metadata,
        method: "wallet",
      },
    };
    return { intent };
  }

  async verifyCallback(payload: Record<string, unknown>): Promise<{ verified: boolean; intent?: PaymentIntent; error?: string }> {
    const status = String(payload.status ?? "").toLowerCase();
    const success = status === "paid" || status === "succeeded" || status === "success";
    return {
      verified: success,
      intent: {
        id: `wallet_${payload.order_id ?? ""}`,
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

  async refund(params: { intentId: string; amount?: number }): Promise<{ success: boolean; error?: string }> {
    const { data: tx } = await supabase
      .from("wallet_transactions")
      .select("wallet_id, amount, description")
      .eq("id", params.intentId)
      .maybeSingle();

    if (!tx) return { success: false, error: "Transaction not found" };

    const { data, error } = await supabase.rpc("credit_wallet", {
      p_wallet_id: tx.wallet_id,
      p_amount: params.amount ?? Number(tx.amount),
      p_description: `Refund: ${tx.description ?? "Wallet refund"}`,
      p_reference_type: "refund",
      p_reference_id: params.intentId,
    });

    if (error) return { success: false, error: error.message };

    const result = data as { success: boolean; error: string | null } | null;
    if (!result || !result.success) {
      return { success: false, error: result?.error ?? "Refund failed" };
    }

    return { success: true };
  }
}
