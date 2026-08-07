import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { creditWallet } from "@/lib/services/walletService";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import Modal from "@/components/ui/Modal";
import { Input, Field } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { RefreshCw, Wallet as WalletIcon, Plus, ArrowUpCircle } from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Types                                                             */
/* ------------------------------------------------------------------ */

interface OwnerProfile {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
}

interface Wallet {
  id: string;
  owner_id: string;
  balance: number;
  currency: string;
  is_active: boolean;
  created_at: string;
  owner: OwnerProfile | null;
}

interface WalletTransaction {
  id: string;
  wallet_id: string;
  type: string;
  amount: number;
  balance_after: number;
  reference: string | null;
  description: string | null;
  created_at: string;
}

/* ------------------------------------------------------------------ */
/*  Maps                                                              */
/* ------------------------------------------------------------------ */

const ROLE_TONE: Record<string, "primary" | "accent" | "warning" | "neutral"> = {
  admin: "primary",
  super_admin: "primary",
  merchant: "accent",
  factory: "warning",
  dropshipper: "accent",
  customer: "neutral",
};

const TX_TONE: Record<string, "success" | "error" | "primary" | "neutral"> = {
  credit: "success",
  debit: "error",
  refund: "primary",
  adjustment: "neutral",
};

const TX_LABEL_KEY: Record<string, string> = {
  credit: "integ.walletCredit",
  debit: "integ.walletDebit",
  refund: "integ.walletRefund",
  adjustment: "integ.walletAdjustment",
};

/* ================================================================== */
/*  Component                                                         */
/* ================================================================== */

export default function WalletsPage() {
  const { profile } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();

  const [wallets, setWallets] = useState<Wallet[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // Transaction modal
  const [selectedWallet, setSelectedWallet] = useState<Wallet | null>(null);
  const [transactions, setTransactions] = useState<WalletTransaction[]>([]);
  const [txLoading, setTxLoading] = useState(false);
  const [txError, setTxError] = useState<string | null>(null);

  // Top up
  const [topUpAmount, setTopUpAmount] = useState("");
  const [topUpDesc, setTopUpDesc] = useState("");
  const [toppingUp, setToppingUp] = useState(false);

  /* ------------------------------ load ------------------------------ */

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    const { data, error: err } = await supabase
      .from("wallets")
      .select("*, owner:profiles!owner_id(id, email, full_name, role)")
      .order("created_at", { ascending: false });

    if (err) {
      setError(err.message);
      setWallets([]);
    } else {
      setWallets((data as Wallet[]) ?? []);
    }

    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /* --------------------------- formatting --------------------------- */

  const dateFmt = useCallback(
    (d: string | null) =>
      d
        ? new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-US", {
            dateStyle: "short",
            timeStyle: "short",
          }).format(new Date(d))
        : "—",
    [lang],
  );

  const fmtMoney = useCallback(
    (v: number, currency?: string) =>
      `${new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US").format(v)}${currency ? ` ${currency}` : ""}`,
    [lang],
  );

  /* --------------------------- load txs ----------------------------- */

  const loadTransactions = useCallback(async (walletId: string) => {
    setTxLoading(true);
    setTxError(null);
    const { data, error: err } = await supabase
      .from("wallet_transactions")
      .select("*")
      .eq("wallet_id", walletId)
      .order("created_at", { ascending: false })
      .limit(50);
    if (err) {
      setTxError(err.message);
      setTransactions([]);
    } else {
      setTransactions((data as WalletTransaction[]) ?? []);
    }
    setTxLoading(false);
  }, []);

  const openWallet = useCallback(
    (w: Wallet) => {
      setSelectedWallet(w);
      setTopUpAmount("");
      setTopUpDesc("");
      void loadTransactions(w.id);
    },
    [loadTransactions],
  );

  const closeWallet = () => {
    setSelectedWallet(null);
    setTransactions([]);
    setTxError(null);
    setTopUpAmount("");
    setTopUpDesc("");
  };

  /* ----------------------------- top up ----------------------------- */

  const submitTopUp = useCallback(async () => {
    if (!selectedWallet) return;
    const amount = Number(topUpAmount);
    if (!topUpAmount || isNaN(amount) || amount <= 0) {
      notify(t("common.required"), "error");
      return;
    }
    setToppingUp(true);
    try {
      const result = await creditWallet(
        selectedWallet.id,
        amount,
        topUpDesc.trim() || undefined,
        "admin_topup",
        profile?.id,
      );
      if (!result.success) throw new Error(result.error ?? "Top up failed");
      notify(t("integ.walletTopUpSuccess"), "success");
      setTopUpAmount("");
      setTopUpDesc("");
      await loadTransactions(selectedWallet.id);
      // Refresh the wallet list so the balance reflects the change
      await load(true);
      // Update the selected wallet locally with refreshed balance
      const { data: fresh } = await supabase
        .from("wallets")
        .select("*, owner:profiles!owner_id(id, email, full_name, role)")
        .eq("id", selectedWallet.id)
        .maybeSingle();
      if (fresh) setSelectedWallet(fresh as Wallet);
    } catch (e) {
      notify((e as Error).message, "error");
    } finally {
      setToppingUp(false);
    }
  }, [selectedWallet, topUpAmount, topUpDesc, profile, loadTransactions, load, notify, t]);

  /* ------------------------------ guard ----------------------------- */

  if (profile && profile.role !== "admin" && profile.role !== "super_admin") {
    return (
      <div>
        <PageHeader title={t("integ.wallets")} />
        <ErrorState message={t("common.accessDenied")} />
      </div>
    );
  }

  /* ----------------------------- render ----------------------------- */

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("integ.wallets")}
        action={
          <Button variant="outline" size="sm" onClick={() => load(true)} loading={refreshing}>
            <RefreshCw className="w-4 h-4" />
            {t("common.retry")}
          </Button>
        }
      />

      {/* Wallets table */}
      <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
        {loading ? (
          <div className="p-4">
            <TableSkeleton rows={6} cols={5} />
          </div>
        ) : error ? (
          <ErrorState message={error} />
        ) : wallets.length === 0 ? (
          <EmptyState
            title={t("integ.noWallets")}
            action={
              <Button variant="outline" size="sm" onClick={() => load(true)}>
                <RefreshCw className="w-4 h-4" />
                {t("common.retry")}
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-200 bg-secondary-50/60 text-start">
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("integ.walletOwner")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("common.status")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("integ.walletBalance")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("integ.walletCurrency")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("integ.walletActive")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("common.status")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {wallets.map((w) => (
                  <tr
                    key={w.id}
                    onClick={() => openWallet(w)}
                    className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50 cursor-pointer transition-colors"
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-primary-50 flex items-center justify-center shrink-0">
                          <WalletIcon className="w-4 h-4 text-primary-600" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-600 text-secondary-900 truncate max-w-[220px]">
                            {w.owner?.email ?? "—"}
                          </p>
                          {w.owner?.full_name && (
                            <p className="text-xs text-secondary-400 truncate max-w-[220px]">
                              {w.owner.full_name}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={ROLE_TONE[w.owner?.role ?? ""] ?? "neutral"} dot>
                        {w.owner?.role ?? "—"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-700 text-secondary-900 tabular-nums">
                      {fmtMoney(w.balance)}
                    </td>
                    <td className="px-4 py-3 text-secondary-700 font-mono text-xs">
                      {w.currency}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={w.is_active ? "success" : "neutral"} dot>
                        {w.is_active ? t("common.yes") : t("common.no")}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-secondary-400 whitespace-nowrap">
                      {dateFmt(w.created_at)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ----------------------- Wallet detail modal ------------------- */}
      <Modal
        open={!!selectedWallet}
        title={t("integ.walletTransactions")}
        description={selectedWallet?.owner?.email ?? undefined}
        onClose={closeWallet}
        size="xl"
        footer={
          <>
            <Button variant="outline" onClick={closeWallet}>
              {t("common.close")}
            </Button>
          </>
        }
      >
        {selectedWallet && (
          <div className="space-y-5">
            {/* Wallet summary + top-up */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-secondary-50 rounded-xl px-4 py-3">
              <div className="flex items-center gap-4">
                <div>
                  <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide">
                    {t("integ.walletBalance")}
                  </p>
                  <p className="text-lg font-700 text-secondary-900 tabular-nums">
                    {fmtMoney(selectedWallet.balance, selectedWallet.currency)}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide">
                    {t("integ.walletActive")}
                  </p>
                  <div className="mt-0.5">
                    <Badge tone={selectedWallet.is_active ? "success" : "neutral"} dot>
                      {selectedWallet.is_active ? t("common.yes") : t("common.no")}
                    </Badge>
                  </div>
                </div>
              </div>
            </div>

            {/* Top up form */}
            <div className="border border-secondary-200 rounded-xl p-4">
              <p className="text-sm font-600 text-secondary-700 mb-3 flex items-center gap-1.5">
                <ArrowUpCircle className="w-4 h-4 text-success-600" />
                {t("integ.topUpWallet")}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-[140px_1fr_auto] gap-3 items-end">
                <Field label={t("integ.walletTxAmount")}>
                  <Input
                    type="number"
                    step="0.01"
                    min={0}
                    value={topUpAmount}
                    onChange={(e) => setTopUpAmount(e.target.value)}
                    placeholder="0.00"
                  />
                </Field>
                <Field label={t("integ.walletTxDescription")}>
                  <Input
                    value={topUpDesc}
                    onChange={(e) => setTopUpDesc(e.target.value)}
                    placeholder="Manual top-up"
                  />
                </Field>
                <Button onClick={submitTopUp} loading={toppingUp} disabled={!topUpAmount}>
                  <Plus className="w-4 h-4" />
                  {t("integ.topUpWallet")}
                </Button>
              </div>
            </div>

            {/* Transactions table */}
            <div>
              <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide mb-2">
                {t("integ.walletTransactions")}
              </p>
              <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
                {txLoading ? (
                  <div className="p-4">
                    <TableSkeleton rows={5} cols={5} />
                  </div>
                ) : txError ? (
                  <ErrorState message={txError} />
                ) : transactions.length === 0 ? (
                  <EmptyState title={t("integ.noWalletTransactions")} />
                ) : (
                  <div className="overflow-x-auto scrollbar-thin">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-secondary-200 bg-secondary-50/60 text-start">
                          <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                            {t("integ.walletTxType")}
                          </th>
                          <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                            {t("integ.walletTxAmount")}
                          </th>
                          <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                            {t("integ.walletTxBalanceAfter")}
                          </th>
                          <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                            {t("integ.walletTxReference")}
                          </th>
                          <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                            {t("integ.walletTxDescription")}
                          </th>
                          <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                            {t("integ.walletTxDate")}
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {transactions.map((tx) => (
                          <tr
                            key={tx.id}
                            className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50"
                          >
                            <td className="px-4 py-3">
                              <Badge tone={TX_TONE[tx.type] ?? "neutral"} dot>
                                {t(TX_LABEL_KEY[tx.type] ?? tx.type)}
                              </Badge>
                            </td>
                            <td className="px-4 py-3 font-700 tabular-nums text-secondary-900">
                              {fmtMoney(tx.amount)}
                            </td>
                            <td className="px-4 py-3 text-secondary-700 tabular-nums">
                              {fmtMoney(tx.balance_after)}
                            </td>
                            <td className="px-4 py-3 text-secondary-500 font-mono text-xs truncate max-w-[140px]">
                              {tx.reference ?? "—"}
                            </td>
                            <td className="px-4 py-3 text-secondary-500 truncate max-w-[200px]">
                              {tx.description ?? "—"}
                            </td>
                            <td className="px-4 py-3 text-secondary-400 whitespace-nowrap">
                              {dateFmt(tx.created_at)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
