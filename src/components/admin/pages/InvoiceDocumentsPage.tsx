import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import Modal from "@/components/ui/Modal";
import { Select } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { Eye, RefreshCw, ExternalLink, FileText } from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Types                                                             */
/* ------------------------------------------------------------------ */

interface GeneratorProfile {
  id: string;
  email: string;
  full_name: string | null;
}

interface InvoiceDocument {
  id: string;
  invoice_type: string;
  invoice_number: string;
  entity_type: string | null;
  status: string;
  file_url: string | null;
  metadata: Record<string, unknown> | null;
  generated_by: string | null;
  generator: GeneratorProfile | null;
  created_at: string;
}

type TypeFilter = "all" | "customer" | "merchant" | "dropshipper" | "factory";
type StatusFilter = "all" | "generated" | "sent" | "failed";

/* ------------------------------------------------------------------ */
/*  Maps                                                              */
/* ------------------------------------------------------------------ */

const TYPE_TONE: Record<string, "primary" | "accent" | "warning" | "neutral"> = {
  customer: "primary",
  merchant: "accent",
  dropshipper: "warning",
  factory: "neutral",
};

const TYPE_LABEL_KEY: Record<string, string> = {
  customer: "integ.invoiceTypeCustomer",
  merchant: "integ.invoiceTypeMerchant",
  dropshipper: "integ.invoiceTypeDropshipper",
  factory: "integ.invoiceTypeFactory",
};

const STATUS_TONE: Record<string, "neutral" | "success" | "error"> = {
  generated: "neutral",
  sent: "success",
  failed: "error",
};

const STATUS_LABEL_KEY: Record<string, string> = {
  generated: "integ.invoiceGenerated",
  sent: "integ.invoiceSent",
  failed: "integ.invoiceFailed",
};

/* ================================================================== */
/*  Component                                                         */
/* ================================================================== */

export default function InvoiceDocumentsPage() {
  const { profile } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();

  const [rows, setRows] = useState<InvoiceDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [typeFilter, setTypeFilter] = useState<TypeFilter>("all");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [viewInvoice, setViewInvoice] = useState<InvoiceDocument | null>(null);

  /* ------------------------------ load ------------------------------ */

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    const { data, error: err } = await supabase
      .from("invoice_documents")
      .select("*, generator:profiles!generated_by(id, email, full_name)")
      .order("created_at", { ascending: false })
      .range((page - 1) * pageSize, page * pageSize - 1);

    if (err) {
      setError(err.message);
      setRows([]);
    } else {
      setRows((data as InvoiceDocument[]) ?? []);
    }

    setLoading(false);
    setRefreshing(false);
  }, [page]);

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

  const filtered = useMemo(
    () =>
      rows.filter(
        (r) =>
          (typeFilter === "all" || r.invoice_type === typeFilter) &&
          (statusFilter === "all" || r.status === statusFilter),
      ),
    [rows, typeFilter, statusFilter],
  );

  /* ------------------------------ guard ----------------------------- */

  if (profile && profile.role !== "admin" && profile.role !== "super_admin") {
    return (
      <div>
        <PageHeader title={t("integ.invoiceDocuments")} />
        <ErrorState message={t("common.accessDenied")} />
      </div>
    );
  }

  /* ----------------------------- render ----------------------------- */

  const typeOptions = [
    { value: "all", label: t("common.all") },
    { value: "customer", label: t("integ.invoiceTypeCustomer") },
    { value: "merchant", label: t("integ.invoiceTypeMerchant") },
    { value: "dropshipper", label: t("integ.invoiceTypeDropshipper") },
    { value: "factory", label: t("integ.invoiceTypeFactory") },
  ];

  const statusOptions = [
    { value: "all", label: t("common.all") },
    { value: "generated", label: t("integ.invoiceGenerated") },
    { value: "sent", label: t("integ.invoiceSent") },
    { value: "failed", label: t("integ.invoiceFailed") },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("integ.invoiceDocuments")}
        action={
          <Button variant="outline" size="sm" onClick={() => load(true)} loading={refreshing}>
            <RefreshCw className="w-4 h-4" />
            {t("common.retry")}
          </Button>
        }
      />

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="w-44">
          <Select
            value={typeFilter}
            onChange={(e) => { setTypeFilter(e.target.value as TypeFilter); setPage(1); }}
            options={typeOptions}
          />
        </div>
        <div className="w-44">
          <Select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value as StatusFilter); setPage(1); }}
            options={statusOptions}
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
        {loading ? (
          <div className="p-4">
            <TableSkeleton rows={6} cols={6} />
          </div>
        ) : error ? (
          <ErrorState message={error} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title={t("integ.noInvoiceDocs")}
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
                    {t("integ.invoiceType")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("integ.invoiceNumber")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("integ.invoiceEntityType")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("integ.invoiceStatus")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("integ.invoiceGeneratedBy")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("common.status")}
                  </th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((inv) => (
                  <tr
                    key={inv.id}
                    className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50"
                  >
                    <td className="px-4 py-3">
                      <Badge tone={TYPE_TONE[inv.invoice_type] ?? "neutral"} dot>
                        {t(TYPE_LABEL_KEY[inv.invoice_type] ?? inv.invoice_type)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-600 text-secondary-900">
                      {inv.invoice_number}
                    </td>
                    <td className="px-4 py-3 text-secondary-700">
                      {inv.entity_type ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={STATUS_TONE[inv.status] ?? "neutral"} dot>
                        {t(STATUS_LABEL_KEY[inv.status] ?? inv.status)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-secondary-500 truncate max-w-[200px]">
                      {inv.generator?.email ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-secondary-400 whitespace-nowrap">
                      {dateFmt(inv.created_at)}
                    </td>
                    <td className="px-4 py-3">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setViewInvoice(inv)}
                        className="text-primary-600 hover:bg-primary-50"
                        aria-label={t("integ.viewInvoice")}
                      >
                        <Eye className="w-4 h-4" />
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {rows.length > 0 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-secondary-100">
            <p className="text-sm text-secondary-500">
              {t("common.page")} {page}
            </p>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => Math.max(1, p - 1))}>
                {t("common.previous")}
              </Button>
              <Button variant="outline" size="sm" disabled={rows.length < pageSize} onClick={() => setPage(p => p + 1)}>
                {t("common.next")}
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* ----------------------- View invoice modal -------------------- */}
      <Modal
        open={!!viewInvoice}
        title={viewInvoice?.invoice_number ?? t("integ.invoiceDocuments")}
        description={viewInvoice ? t(TYPE_LABEL_KEY[viewInvoice.invoice_type] ?? viewInvoice.invoice_type) : undefined}
        onClose={() => setViewInvoice(null)}
        size="lg"
        footer={
          <>
            {viewInvoice?.file_url && (
              <a
                href={viewInvoice.file_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center font-600 transition-all duration-150 h-10 px-4 text-sm gap-2 rounded-lg bg-primary-600 text-white hover:bg-primary-700 active:bg-primary-800 shadow-sm hover:shadow"
              >
                <ExternalLink className="w-4 h-4" />
                {t("integ.downloadInvoice")}
              </a>
            )}
            <Button variant="outline" onClick={() => setViewInvoice(null)}>
              {t("common.close")}
            </Button>
          </>
        }
      >
        {viewInvoice && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-secondary-50 rounded-lg px-3 py-2.5">
                <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide">
                  {t("integ.invoiceNumber")}
                </p>
                <p className="text-sm font-600 text-secondary-900 mt-0.5 break-all">
                  {viewInvoice.invoice_number}
                </p>
              </div>
              <div className="bg-secondary-50 rounded-lg px-3 py-2.5">
                <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide">
                  {t("integ.invoiceType")}
                </p>
                <div className="mt-0.5">
                  <Badge tone={TYPE_TONE[viewInvoice.invoice_type] ?? "neutral"} dot>
                    {t(TYPE_LABEL_KEY[viewInvoice.invoice_type] ?? viewInvoice.invoice_type)}
                  </Badge>
                </div>
              </div>
              <div className="bg-secondary-50 rounded-lg px-3 py-2.5">
                <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide">
                  {t("integ.invoiceEntityType")}
                </p>
                <p className="text-sm font-600 text-secondary-900 mt-0.5">
                  {viewInvoice.entity_type ?? "—"}
                </p>
              </div>
              <div className="bg-secondary-50 rounded-lg px-3 py-2.5">
                <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide">
                  {t("integ.invoiceStatus")}
                </p>
                <div className="mt-0.5">
                  <Badge tone={STATUS_TONE[viewInvoice.status] ?? "neutral"} dot>
                    {t(STATUS_LABEL_KEY[viewInvoice.status] ?? viewInvoice.status)}
                  </Badge>
                </div>
              </div>
              <div className="bg-secondary-50 rounded-lg px-3 py-2.5">
                <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide">
                  {t("integ.invoiceGeneratedBy")}
                </p>
                <p className="text-sm font-600 text-secondary-900 mt-0.5 break-all">
                  {viewInvoice.generator?.email ?? "—"}
                </p>
              </div>
              <div className="bg-secondary-50 rounded-lg px-3 py-2.5">
                <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide">
                  {t("common.status")}
                </p>
                <p className="text-sm font-600 text-secondary-900 mt-0.5">
                  {dateFmt(viewInvoice.created_at)}
                </p>
              </div>
            </div>

            {/* Metadata */}
            <div>
              <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide mb-2 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" />
                Metadata
              </p>
              <pre className="w-full max-h-64 overflow-auto rounded-lg border border-secondary-200 bg-secondary-50 p-3 text-xs text-secondary-600 whitespace-pre-wrap font-mono">
                {viewInvoice.metadata
                  ? JSON.stringify(viewInvoice.metadata, null, 2)
                  : "—"}
              </pre>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
