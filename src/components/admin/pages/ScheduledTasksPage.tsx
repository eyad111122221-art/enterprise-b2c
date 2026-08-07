import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { useToast } from "@/components/ui/Toast";
import type { ScheduledTask, TaskType, TaskStatus } from "@/lib/types";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import Modal from "@/components/ui/Modal";
import { Input, Select, Textarea, Field, Toggle } from "@/components/ui/Field";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { Plus, Pencil, Play, Clock } from "lucide-react";

const TASK_TYPES: TaskType[] = ["cleanup", "report", "backup", "health_check", "custom"];

const taskTypeTone: Record<TaskType, "neutral" | "primary" | "success" | "warning" | "error" | "accent"> = {
  cleanup: "warning",
  report: "primary",
  backup: "accent",
  health_check: "success",
  custom: "neutral",
};

const statusTone: Record<NonNullable<TaskStatus>, "neutral" | "primary" | "success" | "warning" | "error" | "accent"> = {
  success: "success",
  failed: "error",
  running: "primary",
};

const taskTypeLabelKey: Record<TaskType, string> = {
  cleanup: "infra.taskTypeCleanup",
  report: "infra.taskTypeReport",
  backup: "infra.taskTypeBackup",
  health_check: "infra.taskTypeHealthCheck",
  custom: "infra.taskTypeCustom",
};

export default function ScheduledTasksPage() {
  const { profile } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();
  const [rows, setRows] = useState<ScheduledTask[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ScheduledTask | null>(null);
  const [saving, setSaving] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [runningId, setRunningId] = useState<string | null>(null);
  const [form, setForm] = useState({
    name: "",
    description: "",
    task_type: "cleanup" as TaskType,
    cron_expression: "0 * * * *",
    is_enabled: true,
  });

  if (profile && profile.role !== "admin" && profile.role !== "super_admin") {
    return <ErrorState message={t("common.accessDenied")} />;
  }

  const fmtDate = (d: string | null) =>
    d
      ? new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-US", {
          dateStyle: "short",
          timeStyle: "short",
        }).format(new Date(d))
      : "—";

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from("scheduled_tasks")
      .select("*")
      .order("created_at", { ascending: false });
    if (err) {
      setError(err.message);
      setRows([]);
    } else {
      setRows((data as ScheduledTask[]) ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: "", description: "", task_type: "cleanup", cron_expression: "0 * * * *", is_enabled: true });
    setModalOpen(true);
  };

  const openEdit = (task: ScheduledTask) => {
    setEditing(task);
    setForm({
      name: task.name,
      description: task.description ?? "",
      task_type: task.task_type,
      cron_expression: task.cron_expression,
      is_enabled: task.is_enabled,
    });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.name.trim() || !form.cron_expression.trim()) {
      notify(t("error.requiredFields"), "error");
      return;
    }
    setSaving(true);
    const payload = {
      name: form.name.trim(),
      description: form.description.trim() || null,
      task_type: form.task_type,
      cron_expression: form.cron_expression.trim(),
      is_enabled: form.is_enabled,
    };
    let err;
    if (editing) {
      ({ error: err } = await supabase.from("scheduled_tasks").update(payload).eq("id", editing.id));
    } else {
      ({ error: err } = await supabase.from("scheduled_tasks").insert({
        ...payload,
        last_status: null,
        config: {},
        created_by: profile?.id ?? null,
      }));
    }
    if (err) {
      notify(err.message, "error");
    } else {
      notify(editing ? t("infra.taskUpdated") : t("infra.taskCreated"), "success");
      setModalOpen(false);
      await load();
    }
    setSaving(false);
  };

  const toggleEnabled = async (task: ScheduledTask) => {
    setTogglingId(task.id);
    const { error: err } = await supabase
      .from("scheduled_tasks")
      .update({ is_enabled: !task.is_enabled })
      .eq("id", task.id);
    if (err) {
      notify(err.message, "error");
    } else {
      setRows((prev) => prev.map((r) => (r.id === task.id ? { ...r, is_enabled: !r.is_enabled } : r)));
    }
    setTogglingId(null);
  };

  const runNow = async (task: ScheduledTask) => {
    setRunningId(task.id);
    const { error: err } = await supabase
      .from("scheduled_tasks")
      .update({ last_run_at: new Date().toISOString(), last_status: "running" })
      .eq("id", task.id);
    if (err) {
      notify(err.message, "error");
    } else {
      notify(t("infra.taskRunTriggered"), "success");
      setRows((prev) =>
        prev.map((r) =>
          r.id === task.id
            ? { ...r, last_run_at: new Date().toISOString(), last_status: "running" }
            : r
        )
      );
    }
    setRunningId(null);
  };

  const statusLabel = (s: TaskStatus) => {
    if (s === "success") return t("infra.taskStatusSuccess");
    if (s === "failed") return t("infra.taskStatusFailed");
    if (s === "running") return t("infra.taskStatusRunning");
    return "—";
  };

  return (
    <div>
      <PageHeader
        title={t("infra.scheduledTasks")}
        action={
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4" /> {t("infra.createTask")}
          </Button>
        }
      />

      <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
        {loading ? (
          <div className="p-4"><TableSkeleton cols={6} /></div>
        ) : error ? (
          <ErrorState message={error} />
        ) : rows.length === 0 ? (
          <EmptyState title={t("infra.noTasks")} />
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-200 bg-secondary-50/60 text-left">
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.taskName")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.taskType")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.cronExpression")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("common.status")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.taskLastRun")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.taskNextRun")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.taskLastStatus")}</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((task) => (
                  <tr key={task.id} className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50">
                    <td className="px-4 py-3">
                      <p className="font-600 text-secondary-900 truncate max-w-[180px]">{task.name}</p>
                      {task.description && (
                        <p className="text-xs text-secondary-400 truncate max-w-[180px]">{task.description}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={taskTypeTone[task.task_type]}>{t(taskTypeLabelKey[task.task_type])}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <code className="text-xs font-mono bg-secondary-100 px-2 py-0.5 rounded">{task.cron_expression}</code>
                    </td>
                    <td className="px-4 py-3">
                      <Toggle
                        checked={task.is_enabled}
                        onChange={() => toggleEnabled(task)}
                        disabled={togglingId === task.id}
                        label={task.is_enabled ? t("infra.taskEnabled") : t("infra.taskDisabled")}
                      />
                    </td>
                    <td className="px-4 py-3 text-secondary-400 text-xs whitespace-nowrap">{fmtDate(task.last_run_at)}</td>
                    <td className="px-4 py-3 text-secondary-400 text-xs whitespace-nowrap">{fmtDate(task.next_run_at)}</td>
                    <td className="px-4 py-3">
                      {task.last_status ? (
                        <Badge tone={statusTone[task.last_status]} dot>{statusLabel(task.last_status)}</Badge>
                      ) : (
                        <span className="text-secondary-300">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => runNow(task)}
                          disabled={runningId === task.id}
                          className="p-1.5 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50 disabled:opacity-50"
                          title={t("infra.runNow")}
                        >
                          <Play className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openEdit(task)}
                          className="p-1.5 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50"
                          title={t("infra.editTask")}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        title={editing ? t("infra.editTask") : t("infra.createTask")}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>{t("common.cancel")}</Button>
            <Button onClick={save} loading={saving}>{t("common.save")}</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label={t("infra.taskName")} required>
            <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
          </Field>
          <Field label={t("infra.activity")}>
            <Textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={2}
            />
          </Field>
          <Field label={t("infra.taskType")}>
            <Select
              value={form.task_type}
              onChange={(e) => setForm({ ...form, task_type: e.target.value as TaskType })}
              options={TASK_TYPES.map((tp) => ({ value: tp, label: t(taskTypeLabelKey[tp]) }))}
            />
          </Field>
          <Field label={t("infra.cronExpression")} required hint="e.g. 0 * * * *">
            <Input
              value={form.cron_expression}
              onChange={(e) => setForm({ ...form, cron_expression: e.target.value })}
              className="font-mono"
            />
          </Field>
          <div className="flex items-center justify-between bg-secondary-50 rounded-lg px-4 py-3">
            <span className="text-sm font-600 text-secondary-700">{t("infra.taskEnabled")}</span>
            <Toggle
              checked={form.is_enabled}
              onChange={(v) => setForm({ ...form, is_enabled: v })}
            />
          </div>
        </div>
      </Modal>
    </div>
  );
}
