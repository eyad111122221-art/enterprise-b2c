import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input, Textarea, Select } from "@/components/ui/Field";
import { PageHeader, EmptyState, ErrorState } from "@/components/ui/states";
import type { CRMPipelineStageRow, CRMPipelineDealRow } from "@/lib/types";
import { getPipelineStages, getPipelineDeals, createDeal, updateDeal, deleteDeal } from "@/lib/crm/crmService";
import { Plus, Trash2, GripVertical } from "lucide-react";

const STAGE_COLORS: Record<string, string> = {
  primary: "bg-primary-100 border-primary-300",
  secondary: "bg-secondary-100 border-secondary-300",
  success: "bg-success-100 border-success-300",
  warning: "bg-warning-100 border-warning-300",
  error: "bg-error-100 border-error-300",
  accent: "bg-accent-100 border-accent-300",
};

interface FormState {
  title: string;
  value: number;
  probability: number;
  expected_close_date: string;
  description: string;
  stage_id: string;
}

export default function CRMPipelinePage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const { notify } = useToast();
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [stages, setStages] = useState<CRMPipelineStageRow[]>([]);
  const [deals, setDeals] = useState<CRMPipelineDealRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CRMPipelineDealRow | null>(null);
  const [form, setForm] = useState<FormState>({ title: "", value: 0, probability: 0, expected_close_date: "", description: "", stage_id: "" });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CRMPipelineDealRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [stagesData, dealsData] = await Promise.all([getPipelineStages(), getPipelineDeals()]);
    setStages(stagesData);
    setDeals(dealsData);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  const openAdd = (stageId?: string) => {
    setEditing(null);
    setForm({ title: "", value: 0, probability: 0, expected_close_date: "", description: "", stage_id: stageId ?? stages[0]?.id ?? "" });
    setModalOpen(true);
  };

  const openEdit = (d: CRMPipelineDealRow) => {
    setEditing(d);
    setForm({ title: d.title, value: Number(d.value), probability: d.probability, expected_close_date: d.expected_close_date ?? "", description: d.description ?? "", stage_id: d.stage_id });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.title.trim() || !form.stage_id) { notify("Title and stage are required", "error"); return; }
    setSaving(true);
    const payload = {
      title: form.title.trim(), value: form.value, probability: form.probability,
      expected_close_date: form.expected_close_date || null, description: form.description.trim() || null,
      stage_id: form.stage_id, assigned_to: effectiveProfile?.id,
    };
    let res;
    if (editing) {
      res = await supabase.from("crm_pipeline_deals").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", editing.id).select().maybeSingle();
    } else {
      res = await supabase.from("crm_pipeline_deals").insert(payload).select().maybeSingle();
    }
    setSaving(false);
    if (res.error) { notify(res.error.message, "error"); return; }
    notify("Deal saved", "success");
    setModalOpen(false);
    void load();
  };

  const moveDeal = async (dealId: string, newStageId: string) => {
    const stage = stages.find((s) => s.id === newStageId);
    const prob = stage?.probability ?? 0;
    await supabase.from("crm_pipeline_deals").update({ stage_id: newStageId, probability: prob, updated_at: new Date().toISOString() }).eq("id", dealId);
    void load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    await supabase.from("crm_pipeline_deals").delete().eq("id", deleteTarget.id);
    setDeleting(false);
    notify("Deal deleted", "success");
    setDeleteTarget(null);
    void load();
  };

  if (!isAdmin) return <ErrorState message="Access denied" />;

  const totalValue = deals.reduce((s, d) => s + Number(d.value), 0);
  const weightedValue = deals.reduce((s, d) => s + Number(d.value) * (d.probability / 100), 0);

  return (
    <div>
      <PageHeader
        title="Sales Pipeline"
        description={`Kanban board · Total: EGP ${totalValue.toLocaleString()} · Forecast: EGP ${Math.round(weightedValue).toLocaleString()}`}
        action={<Button onClick={() => openAdd()} size="sm"><Plus className="w-4 h-4" /> Add Deal</Button>}
      />

      {loading ? (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton w-72 h-64 rounded-xl shrink-0" />)}
        </div>
      ) : stages.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No pipeline stages found" /></div>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-4">
          {stages.map((stage) => {
            const stageDeals = deals.filter((d) => d.stage_id === stage.id);
            const stageValue = stageDeals.reduce((s, d) => s + Number(d.value), 0);
            return (
              <div key={stage.id} className={`w-72 shrink-0 rounded-xl border-2 ${STAGE_COLORS[stage.color] ?? STAGE_COLORS.secondary} flex flex-col`}>
                <div className="px-4 py-3 border-b border-black/5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-secondary-800 text-sm">{stage.name}</span>
                    <Badge tone="neutral">{stageDeals.length}</Badge>
                  </div>
                  <p className="text-xs text-secondary-400 mt-0.5">EGP {stageValue.toLocaleString()} · {stage.probability}%</p>
                </div>
                <div className="p-2 space-y-2 flex-1 overflow-y-auto max-h-[500px]">
                  {stageDeals.map((d) => (
                    <div key={d.id} className="bg-white rounded-lg border border-secondary-200 p-3 shadow-sm cursor-pointer hover:shadow-md transition-shadow group">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-sm font-semibold text-secondary-800 truncate flex-1">{d.title}</span>
                        <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5 shrink-0">
                          <button onClick={() => openEdit(d)} className="p-1 rounded hover:bg-secondary-100"><GripVertical className="w-3 h-3 text-secondary-400" /></button>
                          <button onClick={() => setDeleteTarget(d)} className="p-1 rounded hover:bg-error-50"><Trash2 className="w-3 h-3 text-error-500" /></button>
                        </div>
                      </div>
                      <p className="text-sm text-secondary-600 font-semibold mt-1">EGP {Number(d.value).toLocaleString()}</p>
                      <div className="flex items-center justify-between mt-2">
                        <Badge tone="neutral">{d.probability}%</Badge>
                        {d.expected_close_date && <span className="text-xs text-secondary-400">{new Date(d.expected_close_date).toLocaleDateString()}</span>}
                      </div>
                      <div className="flex gap-1 mt-2">
                        <select
                          value={d.stage_id}
                          onChange={(e) => moveDeal(d.id, e.target.value)}
                          className="text-xs px-2 py-1 rounded border border-secondary-200 bg-secondary-50 text-secondary-600"
                        >
                          {stages.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                        </select>
                      </div>
                    </div>
                  ))}
                  {stageDeals.length === 0 && (
                    <button onClick={() => openAdd(stage.id)} className="w-full py-3 text-xs text-secondary-400 hover:text-secondary-600 border border-dashed border-secondary-200 rounded-lg hover:border-secondary-300 transition-colors">
                      + Add deal
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} title={editing ? "Edit Deal" : "Add Deal"} onClose={() => setModalOpen(false)} size="md"
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button onClick={save} loading={saving}>Save</Button></>}>
        <div className="space-y-4">
          <Field label="Title" required><Input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Value (EGP)"><Input type="number" value={form.value} onChange={(e) => setForm((f) => ({ ...f, value: Number(e.target.value) }))} /></Field>
            <Field label="Probability (%)"><Input type="number" min={0} max={100} value={form.probability} onChange={(e) => setForm((f) => ({ ...f, probability: Number(e.target.value) }))} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Stage" required>
              <Select value={form.stage_id} onChange={(e) => setForm((f) => ({ ...f, stage_id: e.target.value }))}
                options={stages.map((s) => ({ value: s.id, label: s.name }))} />
            </Field>
            <Field label="Expected Close"><Input type="date" value={form.expected_close_date} onChange={(e) => setForm((f) => ({ ...f, expected_close_date: e.target.value }))} /></Field>
          </div>
          <Field label="Description"><Textarea rows={3} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} /></Field>
        </div>
      </Modal>

      <Modal open={!!deleteTarget} title="Delete Deal" onClose={() => setDeleteTarget(null)} size="sm"
        footer={<><Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button><Button variant="danger" onClick={confirmDelete} loading={deleting}>Delete</Button></>}>
        <p className="text-sm text-secondary-600">Delete deal <span className="font-semibold">{deleteTarget?.title}</span>?</p>
      </Modal>
    </div>
  );
}
