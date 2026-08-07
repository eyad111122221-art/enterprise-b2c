import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { formatDate } from "@/lib/formatUtils";
import type {
  CustomerInvoice,
  CustomerInvoiceStatus,
  CustomerOrderStatus,
  Currency,
} from "@/lib/types";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { Eye, FileText } from "lucide-react";

type InvoiceOrderJoin = {
  order_number: string;
  status: CustomerOrderStatus;
  total: number;
};

type InvoiceCurrencyJoin = {
  code: string;
  symbol: string;
};

type InvoiceRow = CustomerInvoice & {
  order: InvoiceOrderJoin | null;
  currency: InvoiceCurrencyJoin | null;
};

const STATUS_TONE: Record<
  CustomerInvoiceStatus,
  "primary" | "success" | "neutral" | "error"
> = {
  issued: "primary",
  paid: "success",
  void: "neutral",
  overdue: "error",
};

const STATUS_LABEL_KEY: Record<CustomerInvoiceStatus, string> = {
  issued: "order.invoiceIssued",
  paid: "order.invoicePaid",
  void: "order.invoiceVoid",
  overdue: "order.invoiceOverdue",
};

export default function CustomerInvoicesPage() {
  const { profile } = useAuth();
  const { t, lang } = useLang();

  const [invoices, setInvoices] = useState<InvoiceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewTarget, setViewTarget] = useState<InvoiceRow | null>(null);

  const load = useCallback(async () => {
    if (!profile?.id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from("customer_invoices")
        .select(
          "*, order:customer_orders(order_number, status, total), currency:currencies(code, symbol)"
        )
        .eq("customer_id", profile.id)
        .order("created_at", { ascending: false });
      if (err) throw err;
      setInvoices((data as InvoiceRow[]) ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [profile?.id]);

  useEffect(() => {
    load();
  }, [load]);

  const formatNumber = (n: number) =>
    new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US", {
      maximumFractionDigits: 2,
    }).format(n ?? 0);

  const formatMoney = (n: number, row?: InvoiceRow) => {
    const symbol = row?.currency?.symbol ?? "";
    return `${symbol}${formatNumber(n)}`;
  };

  if (loading) {
    return (
      <div>
        <PageHeader title={t("order.invoices")} description={t("order.invoice")} />
        <TableSkeleton rows={6} cols={6} />
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title={t("order.invoices")} description={t("order.invoice")} />
        <ErrorState message={error} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title={t("order.invoices")} description={t("order.invoice")} />

      {invoices.length === 0 ? (
        <EmptyState title={t("order.noInvoices")} />
      ) : (
        <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-100 bg-secondary-50/50">
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("order.invoiceNumber")}
                  </th>
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("customer.orderNumber")}
                  </th>
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("order.issueDate")}
                  </th>
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("order.dueDate")}
                  </th>
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("order.invoiceStatus")}
                  </th>
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("customer.grandTotal")}
                  </th>
                  <th className="text-end font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("common.actions")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-secondary-50">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-secondary-50/50 transition-colors">
                    <td className="px-4 py-3 font-600 text-secondary-900">
                      {inv.invoice_number}
                    </td>
                    <td className="px-4 py-3 text-secondary-600">
                      {inv.order?.order_number ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-secondary-500 text-xs">
                      {formatDate(inv.issue_date, lang)}
                    </td>
                    <td className="px-4 py-3 text-secondary-500 text-xs">
                      {inv.due_date ? formatDate(inv.due_date, lang) : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={STATUS_TONE[inv.status]} dot>
                        {t(STATUS_LABEL_KEY[inv.status])}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 tabular-nums font-700 text-secondary-900">
                      {formatMoney(inv.total, inv)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => setViewTarget(inv)}
                          className="p-1.5 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50 transition-colors"
                          title={t("order.viewInvoice")}
                        >
                          <Eye className="w-4 h-4" />
                        </button>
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
        open={!!viewTarget}
        title={viewTarget ? `${t("order.invoice")} · ${viewTarget.invoice_number}` : t("order.invoice")}
        description={viewTarget ? formatDate(viewTarget.issue_date, lang) : undefined}
        onClose={() => setViewTarget(null)}
        size="lg"
        footer={
          <Button variant="outline" size="sm" onClick={() => setViewTarget(null)}>
            {t("common.cancel")}
          </Button>
        }
      >
        {viewTarget && (
          <div className="space-y-5">
            {/* Invoice meta grid */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-secondary-50 p-3">
                <p className="text-xs text-secondary-400 uppercase tracking-wide">
                  {t("order.invoiceNumber")}
                </p>
                <p className="text-sm font-600 text-secondary-900 mt-1">
                  {viewTarget.invoice_number}
                </p>
              </div>
              <div className="rounded-lg bg-secondary-50 p-3">
                <p className="text-xs text-secondary-400 uppercase tracking-wide">
                  {t("order.invoiceStatus")}
                </p>
                <p className="text-sm font-600 mt-1">
                  <Badge tone={STATUS_TONE[viewTarget.status]} dot>
                    {t(STATUS_LABEL_KEY[viewTarget.status])}
                  </Badge>
                </p>
              </div>
              <div className="rounded-lg bg-secondary-50 p-3">
                <p className="text-xs text-secondary-400 uppercase tracking-wide">
                  {t("customer.orderNumber")}
                </p>
                <p className="text-sm font-600 text-secondary-900 mt-1">
                  {viewTarget.order?.order_number ?? "—"}
                </p>
              </div>
              <div className="rounded-lg bg-secondary-50 p-3">
                <p className="text-xs text-secondary-400 uppercase tracking-wide">
                  {t("order.issueDate")}
                </p>
                <p className="text-sm font-600 text-secondary-900 mt-1">
                  {formatDate(viewTarget.issue_date, lang)}
                </p>
              </div>
              <div className="rounded-lg bg-secondary-50 p-3">
                <p className="text-xs text-secondary-400 uppercase tracking-wide">
                  {t("order.dueDate")}
                </p>
                <p className="text-sm font-600 text-secondary-900 mt-1">
                  {viewTarget.due_date ? formatDate(viewTarget.due_date, lang) : "—"}
                </p>
              </div>
              {viewTarget.paid_date && (
                <div className="rounded-lg bg-success-50 p-3">
                  <p className="text-xs text-success-400 uppercase tracking-wide">
                    {t("order.paidDate")}
                  </p>
                  <p className="text-sm font-600 text-success-700 mt-1">
                    {formatDate(viewTarget.paid_date, lang)}
                  </p>
                </div>
              )}
            </div>

            {/* Line items breakdown */}
            <div>
              <h3 className="text-sm font-700 text-secondary-900 mb-2 flex items-center gap-2">
                <FileText className="w-4 h-4 text-primary-600" />
                {t("order.invoiceGenerated")}
              </h3>
              <div className="rounded-xl bg-secondary-50 border border-secondary-200 p-4 space-y-2">
                <TotalLine
                  label={t("customer.subtotal")}
                  value={formatMoney(viewTarget.subtotal, viewTarget)}
                />
                {viewTarget.discount_amount > 0 && (
                  <TotalLine
                    label={t("order.discount")}
                    value={`- ${formatMoney(viewTarget.discount_amount, viewTarget)}`}
                  />
                )}
                <TotalLine
                  label={t("order.tax")}
                  value={formatMoney(viewTarget.tax_amount, viewTarget)}
                />
                <TotalLine
                  label={t("customer.shipping")}
                  value={formatMoney(viewTarget.shipping_amount, viewTarget)}
                />
                <div className="border-t border-secondary-200 pt-2 mt-1">
                  <TotalLine
                    label={t("customer.grandTotal")}
                    value={formatMoney(viewTarget.total, viewTarget)}
                    bold
                  />
                </div>
              </div>
            </div>

            {/* Notes */}
            {viewTarget.notes && (
              <div className="p-3 rounded-lg bg-secondary-50">
                <p className="text-xs text-secondary-400 uppercase tracking-wide mb-1">
                  {t("common.notes")}
                </p>
                <p className="text-sm text-secondary-700">{viewTarget.notes}</p>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

function TotalLine({
  label,
  value,
  bold,
}: {
  label: string;
  value: string;
  bold?: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <span
        className={`text-sm ${bold ? "font-700 text-secondary-900" : "font-500 text-secondary-600"}`}
      >
        {label}
      </span>
      <span
        className={`tabular-nums ${
          bold ? "text-base font-800 text-secondary-900" : "text-sm font-600 text-secondary-800"
        }`}
      >
        {value}
      </span>
    </div>
  );
}
