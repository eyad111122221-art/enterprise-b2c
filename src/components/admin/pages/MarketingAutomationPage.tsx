import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input, Select } from "@/components/ui/Field";
import { PageHeader, EmptyState, ErrorState } from "@/components/ui/states";
import type { MarketingWorkflowRow, WorkflowTrigger, WorkflowStatus } from "@/lib/types";
import { getWorkflows, createWorkflow, updateWorkflow, deleteWorkflow } from "@/lib/services/marketingService";
import { Plus, Zap, Play, Pause, Trash2, GitBranch } from "lucide-react";

const TRIGGERS: WorkflowTrigger[] = ["signup", "purchase", "abandoned_cart", "birthday", "loyalty_milestone", "coupon_expired", "low_stock", "inactivity", "manual", "scheduled", "referral"];

const TRIGGER_LABELS: Record<WorkflowTrigger, string> = {
  signup: "User Signup", purchase: "Purchase", abandoned_cart: "Abandoned Cart", birthday: "Birthday",
  loyalty_milestone: "Loyalty Milestone", coupon_expired: "Coupon Expired", low_stock: "Low Stock",
  inactivity: "Inactivity", manual: "Manual", scheduled: "Scheduled", referral: "Referral",
};

const STATUS_TONE: Record<WorkflowStatus, "neutral" | "success" | "warning"> = {
  draft: "neutral", active: "success", paused: "warning", archived: "neutral",
};

export default function MarketingAutomationPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const { notify } = useToast();
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [workflows, setWorkflows] = useState<MarketingWorkflowRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ name: "", name_ar: "", trigger_type: "signup" as WorkflowTrigger });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<MarketingWorkflowRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setWorkflows(await getWorkflows());
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  const save = async () => {
    if (!form.name.trim()) { notify("Workflow name is required", "error"); return; }
    setSaving(true);
    await createWorkflow({ name: form.name.trim(), name_ar: form.name_ar.trim() || null, trigger_type: form.trigger_type, status: "draft", steps: [], trigger_config: {} });
    setSaving(false);
    notify("Workflow created", "success");
    setModalOpen(false);
    setForm({ name: "", name_ar: "", trigger_type: "signup" });
    void load();
  };

  const toggleStatus = async (w: MarketingWorkflowRow) => {
    const newStatus: WorkflowStatus = w.status === "active" ? "paused" : "active";
    await updateWorkflow(w.id, { status: newStatus, is_active: newStatus === "active" });
    notify(`Workflow ${newStatus}`, "success");
    void load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await deleteWorkflow(deleteTarget.id);
    notify("Workflow deleted", "success");
    setDeleteTarget(null);
    void load();
  };

  if (!isAdmin) return <ErrorState message="Access denied" />;

  return (
    <div>
      <PageHeader title="Automation Workflows" description="Visual workflow engine with triggers, conditions, delays, actions, and branching."
        action={<Button size="sm" onClick={() => setModalOpen(true)}><Plus className="w-4 h-4" /> New Workflow</Button>} />

      {loading ? <div className="grid grid-cols-1 md:grid-cols-2 gap-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-40 rounded-xl" />)}</div> :
       workflows.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No workflows found" message="Create automation workflows to engage customers at the right moment." /></div> : (
        <div className="space-y-3">
          {workflows.map((w) => (
            <div key={w.id} className="bg-white rounded-xl border border-secondary-200 p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-lg bg-primary-50 flex items-center justify-center shrink-0">
                    <Zap className="w-5 h-5 text-primary-600" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-secondary-900 truncate">{w.name}</span>
                      <Badge tone={STATUS_TONE[w.status]}>{w.status}</Badge>
                    </div>
                    <div className="flex items-center gap-3 mt-2 text-xs text-secondary-400">
                      <span className="flex items-center gap-1"><GitBranch className="w-3 h-3" /> {TRIGGER_LABELS[w.trigger_type]}</span>
                      <span>Enrolled: {w.enrolled_count}</span>
                      <span>Completed: {w.completed_count}</span>
                      <span>Steps: {Array.isArray(w.steps) ? w.steps.length : 0}</span>
                    </div>
                  </div>
                </div>
                <div className="shrink-0 flex items-center gap-1">
                  <Button size="sm" variant="outline" onClick={() => toggleStatus(w)}>
                    {w.status === "active" ? <><Pause className="w-3.5 h-3.5" /> Pause</> : <><Play className="w-3.5 h-3.5" /> Activate</>}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(w)}><Trash2 className="w-3.5 h-3.5 text-error-500" /></Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} title="New Automation Workflow" onClose={() => setModalOpen(false)} size="md"
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button onClick={save} loading={saving}>Create</Button></>}>
        <div className="space-y-4">
          <Field label="Workflow Name" required><Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></Field>
          <Field label="Name (Arabic)"><Input value={form.name_ar} onChange={(e) => setForm((f) => ({ ...f, name_ar: e.target.value }))} /></Field>
          <Field label="Trigger">
            <Select value={form.trigger_type} onChange={(e) => setForm((f) => ({ ...f, trigger_type: e.target.value as WorkflowTrigger }))}
              options={TRIGGERS.map((t) => ({ value: t, label: TRIGGER_LABELS[t] }))} />
          </Field>
        </div>
      </Modal>

      <Modal open={!!deleteTarget} title="Delete Workflow" onClose={() => setDeleteTarget(null)} size="sm"
        footer={<><Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button><Button variant="danger" onClick={confirmDelete}>Delete</Button></>}>
        <p className="text-sm text-secondary-600">Delete workflow <span className="font-semibold">{deleteTarget?.name}</span>?</p>
      </Modal>
    </div>
  );
}
