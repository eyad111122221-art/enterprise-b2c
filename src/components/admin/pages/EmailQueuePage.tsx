import { useEffect, useMemo, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import Modal from "@/components/ui/Modal";
import { Input, Select, Textarea, Field } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { Mail, Clock, CheckCircle2, XCircle, Send, RotateCcw, Ban, Eye, Plus, RefreshCw } from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Types                                                             */
/* ------------------------------------------------------------------ */

interface EmailQueueRow {
  id: string;
  to_address: string;
  subject: string | null;
  body_html: string | null;
  status: string;
  attempts: number;
  last_error: string | null;
  sent_at: string | null;
  created_at: string;
}

type StatusFilter = "all" | "pending" | "sent" | "failed" | "cancelled";

/* ------------------------------------------------------------------ */
/*  Maps                                                              */
/* ------------------------------------------------------------------ */

const STATUS_TONE: Record<string, "warning" | "success" | "error" | "neutral"> = {
  pending: "warning",
  sent: "success",
  failed: "error",
  cancelled: "neutral",
};

const STATUS_LABEL_KEY: Record<string, string> = {
  pending: "infra.emailPending",
  sent: "infra.emailSent",
  failed: "infra.emailFailed",
  cancelled: "infra.emailCancelled",
};

/* ================================================================== */
/*  Component                                                         */
/* ================================================================== */

export default function EmailQueuePage() {
  const { profile } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();

  const [rows, setRows] = useState<EmailQueueRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<StatusFilter>("all");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  // Send email modal
  const [showSend, setShowSend] = useState(false);
  const [sending, setSending] = useState(false);
  const [form, setForm] = useState({ to_address: "", subject: "", body_html: "" });

  // View modal
  const [viewEmail, setViewEmail] = useState<EmailQueueRow | null>(null);

  // Action busy row ids
  const [busyId, setBusyId] = useState<string | null>(null);

  /* ------------------------------ load ------------------------------ */

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      const { data, error: err } = await supabase
        .from("email_queue")
        .select("*")
        .order("created_at", { ascending: false })
        .range((page - 1) * pageSize, page * pageSize - 1);

      if (err) {
        setError(err.message);
        setRows([]);
      } else {
        setRows((data as EmailQueueRow[]) ?? []);
      }

      setLoading(false);
      setRefreshing(false);
    },
    [page],
  );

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

  /* --------------------------- derived stats ------------------------ */

  const stats = useMemo(() => {
    const total = rows.length;
    const pending = rows.filter((r) => r.status === "pending").length;
    const sent = rows.filter((r) => r.status === "sent").length;
    const failed = rows.filter((r) => r.status === "failed").length;
    return { total, pending, sent, failed };
  }, [rows]);

  const filtered = useMemo(
    () => (filter === "all" ? rows : rows.filter((r) => r.status === filter)),
    [rows, filter],
  );

  /* --------------------------- send email --------------------------- */

  const openSend = () => {
    setForm({ to_address: "", subject: "", body_html: "" });
    setShowSend(true);
  };

  const submitSend = useCallback(async () => {
    if (!form.to_address.trim() || !form.subject.trim()) {
      notify(t("common.required") ?? "Required", "error");
      return;
    }
    setSending(true);
    try {
      const { error: insErr } = await supabase.from("email_queue").insert({
        to_address: form.to_address.trim(),
        subject: form.subject.trim(),
        body_html: form.body_html || null,
        status: "pending",
        attempts: 0,
      });
      if (insErr) throw insErr;
      notify(t("infra.emailSent"), "success");
      setShowSend(false);
      await load(true);
    } catch (e) {
      notify(`${t("infra.emailFailed")}: ${(e as Error).message}`, "error");
    } finally {
      setSending(false);
    }
  }, [form, notify, t, load]);

  /* ----------------------------- retry ------------------------------ */

  const retryEmail = useCallback(
    async (row: EmailQueueRow) => {
      setBusyId(row.id);
      try {
        const { error: updErr } = await supabase
          .from("email_queue")
          .update({ status: "pending", attempts: 0, last_error: null })
          .eq("id", row.id);
        if (updErr) throw updErr;
        notify(t("infra.emailPending"), "success");
        await load(true);
      } catch (e) {
        notify(`${t("infra.emailFailed")}: ${(e as Error).message}`, "error");
      } finally {
        setBusyId(null);
      }
    },
    [notify, t, load],
  );

  /* ---------------------------- cancel ------------------------------ */

  const cancelEmail = useCallback(
    async (row: EmailQueueRow) => {
      setBusyId(row.id);
      try {
        const { error: updErr } = await supabase
          .from("email_queue")
          .update({ status: "cancelled" })
          .eq("id", row.id);
        if (updErr) throw updErr;
        notify(t("infra.emailCancelled"), "success");
        await load(true);
      } catch (e) {
        notify(`${t("infra.emailFailed")}: ${(e as Error).message}`, "error");
      } finally {
        setBusyId(null);
      }
    },
    [notify, t, load],
  );

  /* ------------------------------ guard ----------------------------- */

  if (profile && profile.role !== "admin" && profile.role !== "super_admin") {
    return (
      <div>
        <PageHeader title={t("infra.emailService")} />
        <ErrorState message={t("common.accessDenied")} />
      </div>
    );
  }

  /* ----------------------------- render ----------------------------- */

  const filterOptions = [
    { value: "all", label: t("common.all") },
    { value: "pending", label: t("infra.emailPending") },
    { value: "sent", label: t("infra.emailSent") },
    { value: "failed", label: t("infra.emailFailed") },
    { value: "cancelled", label: t("infra.emailCancelled") },
  ];

  const statCards = [
    { label: t("infra.emailQueue"), value: String(stats.total), icon: Mail, tone: "primary" as const },
    { label: t("infra.emailPending"), value: String(stats.pending), icon: Clock, tone: "warning" as const },
    { label: t("infra.emailSent"), value: String(stats.sent), icon: CheckCircle2, tone: "success" as const },
    { label: t("infra.emailFailed"), value: String(stats.failed), icon: XCircle, tone: "error" as const },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("infra.emailService")}
        action={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => load(true)} loading={refreshing}>
              <RefreshCw className="w-4 h-4" />
              {t("common.retry")}
            </Button>
            <Button size="sm" onClick={openSend}>
              <Plus className="w-4 h-4" />
              {t("infra.sendEmail")}
            </Button>
          </div>
        }
      />

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((c) => {
          const toneBg =
            c.tone === "success"
              ? "bg-success-50 text-success-600"
              : c.tone === "error"
                ? "bg-error-50 text-error-600"
                : c.tone === "warning"
                  ? "bg-warning-50 text-warning-600"
                  : "bg-primary-50 text-primary-600";
          return (
            <div key={c.label} className="bg-white rounded-xl border border-secondary-200 p-4 animate-fade-in">
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${toneBg}`}>
                <c.icon className="w-4.5 h-4.5" />
              </div>
              <p className="text-2xl font-700 text-secondary-900 mt-3">
                {loading ? <span className="skeleton inline-block w-10 h-7" /> : c.value}
              </p>
              <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide mt-0.5">{c.label}</p>
            </div>
          );
        })}
      </div>

      {/* Filter */}
      <div className="sm:w-56">
        <Select value={filter} onChange={(e) => { setFilter(e.target.value as StatusFilter); setPage(1); }} options={filterOptions} />
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
        {loading ? (
          <div className="p-4">
            <TableSkeleton rows={6} cols={7} />
          </div>
        ) : error ? (
          <ErrorState message={error} />
        ) : filtered.length === 0 ? (
          <EmptyState title={t("infra.noEmails")} />
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-200 bg-secondary-50/60 text-start">
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("infra.emailTo")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("infra.emailSubject")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("infra.emailStatus")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("infra.emailAttempts")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("infra.emailSentAt")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("infra.metricRecordedAt")}
                  </th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((e) => (
                  <tr key={e.id} className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50">
                    <td className="px-4 py-3 text-secondary-700 truncate max-w-[180px]">{e.to_address}</td>
                    <td className="px-4 py-3 text-secondary-700 max-w-[220px] truncate" title={e.subject ?? undefined}>
                      {e.subject ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={STATUS_TONE[e.status] ?? "neutral"} dot>
                        {t(STATUS_LABEL_KEY[e.status] ?? e.status)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-secondary-700 tabular-nums">{e.attempts ?? 0}</td>
                    <td className="px-4 py-3 text-secondary-400 whitespace-nowrap">{dateFmt(e.sent_at)}</td>
                    <td className="px-4 py-3 text-secondary-400 whitespace-nowrap">{dateFmt(e.created_at)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setViewEmail(e)}
                          className="text-primary-600 hover:bg-primary-50"
                          aria-label={t("common.view")}
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                        {e.status === "failed" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => retryEmail(e)}
                            loading={busyId === e.id}
                            className="text-warning-600 hover:bg-warning-50"
                            aria-label={t("common.retry")}
                          >
                            <RotateCcw className="w-4 h-4" />
                          </Button>
                        )}
                        {e.status === "pending" && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => cancelEmail(e)}
                            loading={busyId === e.id}
                            className="text-error-600 hover:bg-error-50"
                            aria-label={t("common.cancel")}
                          >
                            <Ban className="w-4 h-4" />
                          </Button>
                        )}
                      </div>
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

      {/* ----------------------- Send email modal -------------------- */}
      <Modal
        open={showSend}
        title={t("infra.sendEmail")}
        onClose={() => setShowSend(false)}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setShowSend(false)}>
              {t("common.cancel")}
            </Button>
            <Button onClick={submitSend} loading={sending}>
              <Send className="w-4 h-4" />
              {t("infra.sendEmail")}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label={t("infra.emailRecipient")} required>
            <Input
              type="email"
              value={form.to_address}
              onChange={(e) => setForm((f) => ({ ...f, to_address: e.target.value }))}
              placeholder="user@example.com"
            />
          </Field>
          <Field label={t("infra.emailSubject")} required>
            <Input
              value={form.subject}
              onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
            />
          </Field>
          <Field label={t("infra.emailBody")}>
            <Textarea
              rows={8}
              value={form.body_html}
              onChange={(e) => setForm((f) => ({ ...f, body_html: e.target.value }))}
              placeholder="<h1>Hello</h1><p>...</p>"
            />
          </Field>
        </div>
      </Modal>

      {/* ----------------------- View email modal -------------------- */}
      <Modal
        open={!!viewEmail}
        title={viewEmail?.subject ?? t("infra.emailQueue")}
        description={viewEmail?.to_address}
        onClose={() => setViewEmail(null)}
        size="lg"
        footer={
          <>
            {viewEmail?.status === "failed" && (
              <Button
                variant="outline"
                onClick={() => {
                  void retryEmail(viewEmail);
                }}
                loading={busyId === viewEmail?.id}
              >
                <RotateCcw className="w-4 h-4" />
                {t("common.retry")}
              </Button>
            )}
            <Button variant="outline" onClick={() => setViewEmail(null)}>
              {t("common.close")}
            </Button>
          </>
        }
      >
        {viewEmail && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-secondary-50 rounded-lg px-3 py-2.5">
                <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide">{t("infra.emailTo")}</p>
                <p className="text-sm font-600 text-secondary-900 mt-0.5 break-all">{viewEmail.to_address}</p>
              </div>
              <div className="bg-secondary-50 rounded-lg px-3 py-2.5">
                <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide">{t("infra.emailStatus")}</p>
                <div className="mt-0.5">
                  <Badge tone={STATUS_TONE[viewEmail.status] ?? "neutral"} dot>
                    {t(STATUS_LABEL_KEY[viewEmail.status] ?? viewEmail.status)}
                  </Badge>
                </div>
              </div>
              <div className="bg-secondary-50 rounded-lg px-3 py-2.5">
                <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide">{t("infra.emailAttempts")}</p>
                <p className="text-sm font-600 text-secondary-900 mt-0.5 tabular-nums">{viewEmail.attempts ?? 0}</p>
              </div>
              <div className="bg-secondary-50 rounded-lg px-3 py-2.5">
                <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide">{t("infra.emailSentAt")}</p>
                <p className="text-sm font-600 text-secondary-900 mt-0.5">{dateFmt(viewEmail.sent_at)}</p>
              </div>
            </div>

            {viewEmail.last_error && (
              <div className="p-3 rounded-lg bg-error-50 border border-error-200">
                <p className="text-xs font-600 text-error-600 uppercase tracking-wide mb-1">
                  {t("infra.emailLastError")}
                </p>
                <p className="text-sm text-error-700 break-words">{viewEmail.last_error}</p>
              </div>
            )}

            <div>
              <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide mb-2">{t("infra.emailBody")}</p>
              {viewEmail.body_html ? (
                <iframe
                  title="email-preview"
                  className="w-full h-72 rounded-lg border border-secondary-200 bg-white"
                  srcDoc={viewEmail.body_html}
                  sandbox=""
                />
              ) : (
                <pre className="w-full h-48 overflow-auto rounded-lg border border-secondary-200 bg-secondary-50 p-3 text-xs text-secondary-600 whitespace-pre-wrap">
                  —
                </pre>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
