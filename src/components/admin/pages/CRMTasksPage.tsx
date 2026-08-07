import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input, Textarea, Select } from "@/components/ui/Field";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import type { CRMTaskRow, CRMTaskStatus, CRMTaskPriority, CRMTaskType } from "@/lib/types";
import { Plus, Pencil, Trash2, CheckCircle2, Circle, Clock, AlertCircle } from "lucide-react";

const STATUSES: CRMTaskStatus[] = ["pending", "in_progress", "completed", "cancelled"];
const PRIORITIES: CRMTaskPriority[] = ["low", "medium", "high", "urgent"];
const TYPES: CRMTaskType[] = ["call", "email", "meeting", "follow_up", "demo", "general", "custom"];

const PRIORITY_COLORS: Record<CRMTaskPriority, "neutral" | "primary" | "warning" | "error"> = {
  low: "neutral", medium: "primary", high: "warning", urgent: "error",
};

interface FormState {
  title: string; description: string; task_type: CRMTaskType; status: CRMTaskStatus;
  priority: CRMTaskPriority; due_date: string; lead_id: string; deal_id: string; company_id: string;
}

const emptyForm: FormState = {
  title: "", description: "", task_type: "general", status: "pending", priority: "medium",
  due_date: "", lead_id: "", deal_id: "", company_id: "",
};

export default function CRMTasksPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const { notify } = useToast();
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [tasks, setTasks] = useState<CRMTaskRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CRMTaskRow | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CRMTaskRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    let q = supabase.from("crm_tasks").select("*").order("due_date", { ascending: true, nullsFirst: false }).limit(100);
    if (filterStatus !== "all") q = q.eq("status", filterStatus);
    const { data } = await q;
    setTasks((data as CRMTaskRow[]) ?? []);
    setLoading(false);
  }, [filterStatus]);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  const openAdd = () => { setEditing(null); setForm(emptyForm); setModalOpen(true); };

  const openEdit = (t: CRMTaskRow) => {
    setEditing(t);
    setForm({
      title: t.title, description: t.description ?? "", task_type: t.task_type, status: t.status,
      priority: t.priority, due_date: t.due_date ? t.due_date.slice(0, 16) : "",
      lead_id: t.lead_id ?? "", deal_id: t.deal_id ?? "", company_id: t.company_id ?? "",
    });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.title.trim()) { notify("Title is required", "error"); return; }
    setSaving(true);
    const payload = {
      title: form.title.trim(), description: form.description.trim() || null,
      task_type: form.task_type, status: form.status, priority: form.priority,
      due_date: form.due_date ? new Date(form.due_date).toISOString() : null,
      lead_id: form.lead_id || null, deal_id: form.deal_id || null, company_id: form.company_id || null,
      assigned_to: effectiveProfile?.id,
    };
    let res;
    if (editing) {
      const updatePayload = { ...payload, completed_at: form.status === "completed" ? new Date().toISOString() : editing.completed_at };
      res = await supabase.from("crm_tasks").update({ ...updatePayload, updated_at: new Date().toISOString() }).eq("id", editing.id).select().maybeSingle();
    } else {
      res = await supabase.from("crm_tasks").insert({ ...payload, created_by: effectiveProfile?.id }).select().maybeSingle();
    }
    setSaving(false);
    if (res.error) { notify(res.error.message, "error"); return; }
    notify("Task saved", "success");
    setModalOpen(false);
    void load();
  };

  const toggleStatus = async (t: CRMTaskRow) => {
    const next = t.status === "completed" ? "pending" : "completed";
    await supabase.from("crm_tasks").update({
      status: next, completed_at: next === "completed" ? new Date().toISOString() : null, updated_at: new Date().toISOString(),
    }).eq("id", t.id);
    void load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    await supabase.from("crm_tasks").delete().eq("id", deleteTarget.id);
    setDeleting(false);
    notify("Task deleted", "success");
    setDeleteTarget(null);
    void load();
  };

  if (!isAdmin) return <ErrorState message="Access denied" />;

  const isOverdue = (t: CRMTaskRow) => t.status === "pending" && t.due_date && new Date(t.due_date) < new Date();

  return (
    <div>
      <PageHeader
        title="Tasks"
        description="Manage tasks, assignments, due dates, and priorities."
        action={<Button onClick={openAdd} size="sm"><Plus className="w-4 h-4" /> Add Task</Button>}
      />

      <div className="mb-4">
        <Select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="max-w-xs"
          options={[{ value: "all", label: "All Tasks" }, ...STATUSES.map((s) => ({ value: s, label: s.replace("_", " ").replace(/\b\w/g, (c) => c.toUpperCase()) }))]} />
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-secondary-200 p-4"><TableSkeleton rows={6} cols={3} /></div>
      ) : tasks.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No tasks found" message="Create a task to get started." /></div>
      ) : (
        <div className="space-y-2">
          {tasks.map((t) => {
            const overdue = isOverdue(t);
            return (
              <div key={t.id} className={`bg-white rounded-xl border ${overdue ? "border-error-200" : "border-secondary-200"} p-4 flex items-center gap-4`}>
                <button onClick={() => toggleStatus(t)} className="shrink-0">
                  {t.status === "completed" ? (
                    <CheckCircle2 className="w-5 h-5 text-success-600" />
                  ) : (
                    <Circle className="w-5 h-5 text-secondary-300 hover:text-secondary-400" />
                  )}
                </button>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className={`text-sm font-semibold ${t.status === "completed" ? "line-through text-secondary-400" : "text-secondary-800"}`}>{t.title}</span>
                    <Badge tone={PRIORITY_COLORS[t.priority]}>{t.priority}</Badge>
                    <Badge tone="neutral">{t.task_type}</Badge>
                    {overdue && <Badge tone="error" dot>Overdue</Badge>}
                  </div>
                  {t.description && <p className="text-xs text-secondary-400 mt-0.5 truncate">{t.description}</p>}
                </div>
                {t.due_date && (
                  <div className="shrink-0 flex items-center gap-1 text-xs text-secondary-400">
                    <Clock className="w-3.5 h-3.5" />
                    {new Date(t.due_date).toLocaleDateString()}
                  </div>
                )}
                <div className="shrink-0 flex items-center gap-1">
                  <Button variant="ghost" size="sm" onClick={() => openEdit(t)}><Pencil className="w-3.5 h-3.5" /></Button>
                  <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(t)}><Trash2 className="w-3.5 h-3.5 text-error-500" /></Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} title={editing ? "Edit Task" : "Add Task"} onClose={() => setModalOpen(false)} size="md"
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button onClick={save} loading={saving}>Save</Button></>}>
        <div className="space-y-4">
          <Field label="Title" required><Input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} /></Field>
          <Field label="Description"><Textarea rows={3} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} /></Field>
          <div className="grid grid-cols-3 gap-4">
            <Field label="Type">
              <Select value={form.task_type} onChange={(e) => setForm((f) => ({ ...f, task_type: e.target.value as CRMTaskType }))}
                options={TYPES.map((t) => ({ value: t, label: t.replace("_", " ").replace(/\b\w/g, (c) => c.toUpperCase()) }))} />
            </Field>
            <Field label="Status">
              <Select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as CRMTaskStatus }))}
                options={STATUSES.map((s) => ({ value: s, label: s.replace("_", " ").replace(/\b\w/g, (c) => c.toUpperCase()) }))} />
            </Field>
            <Field label="Priority">
              <Select value={form.priority} onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value as CRMTaskPriority }))}
                options={PRIORITIES.map((p) => ({ value: p, label: p.charAt(0).toUpperCase() + p.slice(1) }))} />
            </Field>
          </div>
          <Field label="Due Date"><Input type="datetime-local" value={form.due_date} onChange={(e) => setForm((f) => ({ ...f, due_date: e.target.value }))} /></Field>
        </div>
      </Modal>

      <Modal open={!!deleteTarget} title="Delete Task" onClose={() => setDeleteTarget(null)} size="sm"
        footer={<><Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button><Button variant="danger" onClick={confirmDelete} loading={deleting}>Delete</Button></>}>
        <p className="text-sm text-secondary-600">Delete task <span className="font-semibold">{deleteTarget?.title}</span>?</p>
      </Modal>
    </div>
  );
}
