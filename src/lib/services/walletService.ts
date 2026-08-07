import { supabase } from "@/lib/supabase";
import type { Wallet, WalletTransaction } from "@/lib/types";

export async function getOrCreateWallet(userId: string): Promise<Wallet | null> {
  const { data: existing } = await supabase
    .from("wallets")
    .select("*")
    .eq("owner_id", userId)
    .maybeSingle();
  if (existing) return existing as Wallet;

  const { data, error } = await supabase
    .from("wallets")
    .insert({ owner_id: userId, balance: 0, currency: "EGP", is_active: true })
    .select("*")
    .maybeSingle();
  if (error) return null;
  return data as Wallet;
}

export async function getWalletBalance(userId: string): Promise<number> {
  const wallet = await getOrCreateWallet(userId);
  return wallet ? Number(wallet.balance) : 0;
}

export async function creditWallet(
  walletId: string,
  amount: number,
  description?: string,
  referenceType?: string,
  referenceId?: string,
): Promise<{ success: boolean; error?: string }> {
  const { data, error } = await supabase.rpc("credit_wallet", {
    p_wallet_id: walletId,
    p_amount: amount,
    p_description: description ?? "Wallet credit",
    p_reference_type: referenceType ?? null,
    p_reference_id: referenceId ?? null,
  });

  if (error) return { success: false, error: error.message };

  const result = data as { success: boolean; new_balance: number | null; error: string | null } | null;
  if (!result || !result.success) {
    return { success: false, error: result?.error ?? "Credit failed" };
  }

  return { success: true };
}

export async function debitWallet(
  walletId: string,
  amount: number,
  description?: string,
  referenceType?: string,
  referenceId?: string,
): Promise<{ success: boolean; error?: string }> {
  const { data, error } = await supabase.rpc("debit_wallet", {
    p_wallet_id: walletId,
    p_amount: amount,
    p_description: description ?? "Wallet debit",
    p_reference_type: referenceType ?? null,
    p_reference_id: referenceId ?? null,
  });

  if (error) return { success: false, error: error.message };

  const result = data as { success: boolean; new_balance: number | null; error: string | null } | null;
  if (!result || !result.success) {
    return { success: false, error: result?.error ?? "Debit failed" };
  }

  return { success: true };
}

export async function getWalletTransactions(
  walletId: string,
  page: number = 1,
  pageSize: number = 20,
): Promise<{ transactions: WalletTransaction[]; total: number }> {
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const [dataResult, countResult] = await Promise.all([
    supabase
      .from("wallet_transactions")
      .select("*")
      .eq("wallet_id", walletId)
      .order("created_at", { ascending: false })
      .range(from, to),
    supabase
      .from("wallet_transactions")
      .select("id", { count: "exact", head: true })
      .eq("wallet_id", walletId),
  ]);

  if (dataResult.error) return { transactions: [], total: 0 };
  return {
    transactions: (dataResult.data as WalletTransaction[]) ?? [],
    total: countResult.count ?? 0,
  };
}
