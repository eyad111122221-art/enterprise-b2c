import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { supabase } from "@/lib/supabase";
import type { MerchantInvoice, InvoiceStatus } from "@/lib/types";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { Eye, Check, FileText } from "lucide-react";

const STATUS_VALUES: InvoiceStatus[] = ["draft", "sent", "paid", "overdue", "cancelled"];

const STATUS_TONE: Record<InvoiceStatus, "neutral" | "primary" | "success" | "warning" | "error"> = {
  draft: "neutral",
  sent: "primary",
  paid: "success",
  overdue: "warning",
  cancelled: "error",
};

export default function InvoicesPage() {
  const { profile, merchantEmployee } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();

  const merchantId = profile?.account_type === "merchant" ? profile.id : merchantEmployee?.merchant_id;

  const [invoices, setInvoices] = useState<MerchantInvoice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<InvoiceStatus | "all">("all");

  const [viewInvoice, setViewInvoice] = useState<MerchantInvoice | null>(null);
  const [markingPaid, setMarkingPaid] = useState(false);
  const [confirmPaid, setConfirmPaid] = useState<MerchantInvoice | null>(null);

  useEffect(() => {
    if (!merchantId) {
      setLoading(false);
      return;
    }
    loadInvoices();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [merchantId]);

  async function loadInvoices() {
    setLoading(true);
    setError(null);
    const { data, error } = await supabase
      .from("merchant_invoices")
      .select("*, factory:profiles!factory_id(*), currency:currencies(*), order:merchant_orders(*)")
      .eq("merchant_id", merchantId)
      .order("created_at", { ascending: false });
    if (error) {
      setError(error.message);
    } else {
      setInvoices((data as MerchantInvoice[]) ?? []);
    }
    setLoading(false);
  }

  const filtered = useMemo(() => {
    if (statusFilter === "all") return invoices;
    return invoices.filter((i) => i.status === statusFilter);
  }, [invoices, statusFilter]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: invoices.length };
    STATUS_VALUES.forEach((s) => (counts[s] = invoices.filter((i) => i.status === s).length));
    return counts;
  }, [invoices]);

  const fmtDate = (iso?: string | null) =>
    iso ? new Date(iso).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US", { day: "numeric", month: "short", year: "numeric" }) : "—";

  const fmtMoney = (n: number) =>
    new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US", { maximumFractionDigits: 2 }).format(n ?? 0);

  async function handleMarkPaid() {
    if (!confirmPaid) return;
    setMarkingPaid(true);
    try {
      const now = new Date().toISOString();
      const { error } = await supabase
        .from("merchant_invoices")
        .update({ status: "paid", paid_date: now, updated_at: now })
        .eq("id", confirmPaid.id);
      if (error) throw error;
      notify(t("merchant.markPaid"), "success");
      const updated = { ...confirmPaid, status: "paid" as InvoiceStatus, paid_date: now };
      setConfirmPaid(null);
      if (viewInvoice?.id === updated.id) setViewInvoice(updated);
      await loadInvoices();
    } catch (e) {
      notify(e instanceof Error ? e.message : t("error.generic"), "error");
    } finally {
      setMarkingPaid(false);
    }
  }

  if (loading) {
    return (
      <div>
        <PageHeader title={t("merchant.invoices")} description={t("merchant.invoicesSub")} />
        <TableSkeleton rows={6} cols={6} />
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title={t("merchant.invoices")} description={t("merchant.invoicesSub")} />
        <ErrorState message={error} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title={t("merchant.invoices")} description={t("merchant.invoicesSub")} />

      {/* Status filter tabs */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <button
          onClick={() => setStatusFilter("all")}
          className={`px-3 py-1.5 rounded-lg text-sm font-600 transition-all ${
            statusFilter === "all" ? "bg-secondary-900 text-white" : "bg-white border border-secondary-200 text-secondary-600 hover:bg-secondary-50"
          }`}
        >
          {t("common.all")} ({statusCounts.all})
        </button>
        {STATUS_VALUES.map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`px-3 py-1.5 rounded-lg text-sm font-600 transition-all ${
              statusFilter === s ? "bg-secondary-900 text-white" : "bg-white border border-secondary-200 text-secondary-600 hover:bg-secondary-50"
            }`}
          >
            {t(`merchant.${s}`)} ({statusCounts[s] ?? 0})
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200">
          <EmptyState title={t("merchant.noInvoices")} />
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-100 bg-secondary-50/50">
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("merchant.invoiceNumber")}</th>
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("merchant.invoiceFactory")}</th>
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("merchant.invoiceStatus")}</th>
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("merchant.invoiceTotal")}</th>
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("merchant.invoiceIssueDate")}</th>
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("merchant.invoiceDueDate")}</th>
                  <th className="px-4 py-3 text-end font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("common.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-secondary-50">
                {filtered.map((inv) => (
                  <tr key={inv.id} className="hover:bg-secondary-50/50 transition-colors">
                    <td className="px-4 py-3 font-600 text-secondary-900">{inv.invoice_number}</td>
                    <td className="px-4 py-3 text-secondary-700">
                      {inv.factory?.company_name || inv.factory?.full_name || inv.factory?.email || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={STATUS_TONE[inv.status]} dot>
                        {t(`merchant.${inv.status}`)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-700 text-secondary-900 tabular-nums">{fmtMoney(inv.total)}</td>
                    <td className="px-4 py-3 text-secondary-500">{fmtDate(inv.issue_date)}</td>
                    <td className="px-4 py-3 text-secondary-500">{fmtDate(inv.due_date)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => setViewInvoice(inv)}
                          className="p-2 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50"
                          title={t("merchant.viewInvoice")}
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {inv.status !== "paid" && inv.status !== "cancelled" && (
                          <Button
                            size="sm"
                            variant="success"
                            onClick={() => setConfirmPaid(inv)}
                          >
                            <Check className="w-3.5 h-3.5" /> {t("merchant.markPaid")}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* View Invoice Modal */}
      <Modal
        open={!!viewInvoice}
        title={viewInvoice ? `${t("merchant.viewInvoice")} · ${viewInvoice.invoice_number}` : t("merchant.viewInvoice")}
        description={viewInvoice ? fmtDate(viewInvoice.issue_date) : undefined}
        size="lg"
        onClose={() => setViewInvoice(null)}
        footer={
          viewInvoice && (
            <div className="flex items-center justify-between w-full">
              {viewInvoice.status !== "paid" && viewInvoice.status !== "cancelled" ? (
                <Button size="sm" variant="success" onClick={() => setConfirmPaid(viewInvoice)} loading={markingPaid}>
                  <Check className="w-3.5 h-3.5" /> {t("merchant.markPaid")}
                </Button>
              ) : (
                <span />
              )}
              <Button variant="outline" size="sm" onClick={() => setViewInvoice(null)}>
                {t("common.cancel")}
              </Button>
            </div>
          )
        }
      >
        {viewInvoice && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-secondary-50 p-3">
                <p className="text-xs text-secondary-400 uppercase tracking-wide">{t("merchant.invoiceFactory")}</p>
                <p className="text-sm font-600 text-secondary-900 mt-1">
                  {viewInvoice.factory?.company_name || viewInvoice.factory?.full_name || viewInvoice.factory?.email || "—"}
                </p>
              </div>
              <div className="rounded-lg bg-secondary-50 p-3">
                <p className="text-xs text-secondary-400 uppercase tracking-wide">{t("merchant.invoiceStatus")}</p>
                <p className="text-sm font-600 mt-1">
                  <Badge tone={STATUS_TONE[viewInvoice.status]} dot>
                    {t(`merchant.${viewInvoice.status}`)}
                  </Badge>
                </p>
              </div>
              <div className="rounded-lg bg-secondary-50 p-3">
                <p className="text-xs text-secondary-400 uppercase tracking-wide">{t("merchant.invoiceIssueDate")}</p>
                <p className="text-sm font-600 text-secondary-900 mt-1">{fmtDate(viewInvoice.issue_date)}</p>
              </div>
              <div className="rounded-lg bg-secondary-50 p-3">
                <p className="text-xs text-secondary-400 uppercase tracking-wide">{t("merchant.invoiceDueDate")}</p>
                <p className="text-sm font-600 text-secondary-900 mt-1">{fmtDate(viewInvoice.due_date)}</p>
              </div>
              {viewInvoice.paid_date && (
                <div className="rounded-lg bg-success-50 p-3">
                  <p className="text-xs text-success-400 uppercase tracking-wide">{t("merchant.invoicePaidDate")}</p>
                  <p className="text-sm font-600 text-success-700 mt-1">{fmtDate(viewInvoice.paid_date)}</p>
                </div>
              )}
              {viewInvoice.order && (
                <div className="rounded-lg bg-secondary-50 p-3">
                  <p className="text-xs text-secondary-400 uppercase tracking-wide">{t("merchant.orderNumber")}</p>
                  <p className="text-sm font-600 text-secondary-900 mt-1">{viewInvoice.order.order_number}</p>
                </div>
              )}
              {viewInvoice.notes && (
                <div className="col-span-2 rounded-lg bg-secondary-50 p-3">
                  <p className="text-xs text-secondary-400 uppercase tracking-wide">{t("common.notes")}</p>
                  <p className="text-sm text-secondary-700 mt-1">{viewInvoice.notes}</p>
                </div>
              )}
            </div>

            {/* Totals */}
            <div className="rounded-lg border border-secondary-200 divide-y divide-secondary-50">
              <div className="flex items-center justify-between px-4 py-2.5">
                <span className="text-sm text-secondary-500">{t("merchant.subtotal")}</span>
                <span className="text-sm font-600 text-secondary-900 tabular-nums">{fmtMoney(viewInvoice.subtotal)}</span>
              </div>
              <div className="flex items-center justify-between px-4 py-2.5">
                <span className="text-sm text-secondary-500">{t("merchant.tax")}</span>
                <span className="text-sm font-600 text-secondary-900 tabular-nums">{fmtMoney(viewInvoice.tax_amount)}</span>
              </div>
              <div className="flex items-center justify-between px-4 py-3 bg-secondary-50/50">
                <span className="text-sm font-700 text-secondary-900 flex items-center gap-2">
                  <FileText className="w-4 h-4 text-primary-600" />
                  {t("merchant.invoiceTotal")}
                </span>
                <span className="text-base font-800 text-secondary-900 tabular-nums">{fmtMoney(viewInvoice.total)}</span>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Confirm mark paid */}
      <ConfirmDialog
        open={!!confirmPaid}
        title={t("merchant.markPaid")}
        message={`${t("merchant.markPaid")}: ${confirmPaid?.invoice_number ?? ""}?`}
        confirmLabel={t("merchant.markPaid")}
        cancelLabel={t("common.cancel")}
        loading={markingPaid}
        onConfirm={handleMarkPaid}
        onCancel={() => setConfirmPaid(null)}
      />
    </div>
  );
}
