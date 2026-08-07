import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { useToast } from "@/components/ui/Toast";
import type { BackgroundJob, JobStatus, JobType } from "@/lib/types";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import Modal from "@/components/ui/Modal";
import { Input, Select, Textarea, Field } from "@/components/ui/Field";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { Plus, RotateCw, XCircle } from "lucide-react";

const STATUSES: JobStatus[] = ["queued", "running", "completed", "failed", "cancelled"];
const JOB_TYPES: JobType[] = ["email", "invoice", "report", "cleanup", "export", "notification", "custom"];

const statusTone: Record<JobStatus, "neutral" | "primary" | "success" | "warning" | "error" | "accent"> = {
  queued: "neutral",
  running: "primary",
  completed: "success",
  failed: "error",
  cancelled: "neutral",
};

export default function BackgroundJobsPage() {
  const { profile } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();
  const [rows, setRows] = useState<BackgroundJob[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<"all" | JobStatus>("all");
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [actingId, setActingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    job_type: "email" as JobType,
    priority: 5,
    payload: "{}",
  });

  if (profile && profile.role !== "admin" && profile.role !== "super_admin") {
    return <ErrorState message={t("common.accessDenied")} />;
  }

  const fmtDate = (d: string) =>
    new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-US", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(d));

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    let q = supabase
      .from("background_jobs")
      .select("*")
      .order("created_at", { ascending: false })
      .range((page - 1) * pageSize, page * pageSize - 1);
    if (statusFilter !== "all") q = q.eq("status", statusFilter);
    const { data, error: err } = await q;
    if (err) {
      setError(err.message);
      setRows([]);
    } else {
      setRows((data as BackgroundJob[]) ?? []);
    }
    setLoading(false);
  }, [statusFilter, page]);

  useEffect(() => {
    load();
  }, [load]);

  const retry = async (job: BackgroundJob) => {
    setActingId(job.id);
    const { error: err } = await supabase
      .from("background_jobs")
      .update({ status: "queued", attempts: 0, last_error: null })
      .eq("id", job.id);
    if (err) {
      notify(err.message, "error");
    } else {
      notify(t("infra.jobRetried"), "success");
      await load();
    }
    setActingId(null);
  };

  const cancel = async (job: BackgroundJob) => {
    setActingId(job.id);
    const { error: err } = await supabase
      .from("background_jobs")
      .update({ status: "cancelled" })
      .eq("id", job.id);
    if (err) {
      notify(err.message, "error");
    } else {
      notify(t("infra.jobCancelledMsg"), "success");
      await load();
    }
    setActingId(null);
  };

  const create = async () => {
    let payload: Record<string, unknown> = {};
    try {
      payload = JSON.parse(form.payload || "{}");
    } catch {
      notify("Invalid JSON payload", "error");
      return;
    }
    setCreating(true);
    const { error: err } = await supabase.from("background_jobs").insert({
      job_type: form.job_type,
      status: "queued",
      payload,
      priority: form.priority,
      attempts: 0,
      max_attempts: 3,
      scheduled_at: new Date().toISOString(),
      created_by: profile?.id ?? null,
    });
    if (err) {
      notify(err.message, "error");
    } else {
      notify(t("infra.jobQueued"), "success");
      setCreateOpen(false);
      await load();
    }
    setCreating(false);
  };

  const statusLabel = (s: JobStatus) => {
    const map: Record<JobStatus, string> = {
      queued: t("infra.jobQueued"),
      running: t("infra.jobRunning"),
      completed: t("infra.jobCompleted"),
      failed: t("infra.jobFailed"),
      cancelled: t("infra.jobCancelled"),
    };
    return map[s];
  };

  return (
    <div>
      <PageHeader
        title={t("infra.backgroundJobs")}
        action={
          <Button onClick={() => { setForm({ job_type: "email", priority: 5, payload: "{}" }); setCreateOpen(true); }}>
            <Plus className="w-4 h-4" /> {t("infra.createJob")}
          </Button>
        }
      />

      <div className="flex gap-3 mb-4">
        <div className="w-48">
          <Select
            value={statusFilter}
            onChange={(e) => { setStatusFilter(e.target.value as "all" | JobStatus); setPage(1); }}
            options={[
              { value: "all", label: t("common.all") },
              ...STATUSES.map((s) => ({ value: s, label: statusLabel(s) })),
            ]}
          />
        </div>
      </div>

      <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
        {loading ? (
          <div className="p-4"><TableSkeleton cols={6} /></div>
        ) : error ? (
          <ErrorState message={error} />
        ) : rows.length === 0 ? (
          <EmptyState title={t("infra.noJobs")} />
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-200 bg-secondary-50/60 text-left">
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.jobType")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.jobStatus")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.jobPriority")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.jobAttempts")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.jobScheduledAt")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.fileUploadedAt")}</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((job) => (
                  <tr key={job.id} className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50">
                    <td className="px-4 py-3">
                      <Badge tone="primary" className="capitalize">{job.job_type}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={statusTone[job.status]} dot>{statusLabel(job.status)}</Badge>
                    </td>
                    <td className="px-4 py-3 text-secondary-600 font-mono text-xs">{job.priority}</td>
                    <td className="px-4 py-3 text-secondary-600 font-mono text-xs">
                      {job.attempts}/{job.max_attempts}
                    </td>
                    <td className="px-4 py-3 text-secondary-400 text-xs whitespace-nowrap">{fmtDate(job.scheduled_at)}</td>
                    <td className="px-4 py-3 text-secondary-400 text-xs whitespace-nowrap">{fmtDate(job.created_at)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {job.status === "failed" && (
                          <button
                            onClick={() => retry(job)}
                            disabled={actingId === job.id}
                            className="p-1.5 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50 disabled:opacity-50"
                            title={t("infra.retryJob")}
                          >
                            <RotateCw className="w-4 h-4" />
                          </button>
                        )}
                        {(job.status === "queued" || job.status === "running") && (
                          <button
                            onClick={() => cancel(job)}
                            disabled={actingId === job.id}
                            className="p-1.5 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50 disabled:opacity-50"
                            title={t("infra.cancelJob")}
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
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

      <Modal
        open={createOpen}
        title={t("infra.createJob")}
        onClose={() => setCreateOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>{t("common.cancel")}</Button>
            <Button onClick={create} loading={creating}>{t("common.create")}</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label={t("infra.jobType")}>
            <Select
              value={form.job_type}
              onChange={(e) => setForm({ ...form, job_type: e.target.value as JobType })}
              options={JOB_TYPES.map((jt) => ({ value: jt, label: jt }))}
            />
          </Field>
          <Field label={t("infra.jobPriority")} hint="0 = highest">
            <Input
              type="number"
              min={0}
              value={form.priority}
              onChange={(e) => setForm({ ...form, priority: Number(e.target.value) })}
            />
          </Field>
          <Field label="Payload (JSON)">
            <Textarea
              value={form.payload}
              onChange={(e) => setForm({ ...form, payload: e.target.value })}
              rows={5}
              className="font-mono text-xs"
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
