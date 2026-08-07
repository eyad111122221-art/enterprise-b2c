import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import type { MarketingCampaignRow, CampaignType, CampaignStatus, CampaignGoal } from "@/lib/types";
import { getCampaigns, createCampaign, updateCampaign, deleteCampaign } from "@/lib/services/marketingService";
import { Plus, Pencil, Trash2, Megaphone, Play, Pause, Square } from "lucide-react";

const TYPES: CampaignType[] = ["email", "sms", "push", "social", "multi_channel"];
const STATUSES: CampaignStatus[] = ["draft", "scheduled", "active", "paused", "completed", "cancelled"];
const GOALS: CampaignGoal[] = ["awareness", "conversion", "retention", "engagement", "acquisition", "upsell"];

const STATUS_TONE: Record<CampaignStatus, "neutral" | "primary" | "warning" | "success" | "error"> = {
  draft: "neutral", scheduled: "primary", active: "success", paused: "warning", completed: "neutral", cancelled: "error",
};

interface FormState {
  name: string; name_ar: string; type: CampaignType; goal: CampaignGoal;
  budget: string; start_date: string; end_date: string;
}
const emptyForm: FormState = { name: "", name_ar: "", type: "email", goal: "awareness", budget: "0", start_date: "", end_date: "" };

export default function MarketingCampaignsPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const { notify } = useToast();
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [campaigns, setCampaigns] = useState<MarketingCampaignRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MarketingCampaignRow | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<MarketingCampaignRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const load = useCallback(async () => {
    setLoading(true);
    setCampaigns(await getCampaigns());
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  const openAdd = () => { setEditing(null); setForm(emptyForm); setModalOpen(true); };

  const openEdit = (c: MarketingCampaignRow) => {
    setEditing(c);
    setForm({ name: c.name, name_ar: c.name_ar ?? "", type: c.type, goal: c.goal, budget: String(c.budget), start_date: c.start_date ? c.start_date.slice(0, 16) : "", end_date: c.end_date ? c.end_date.slice(0, 16) : "" });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.name.trim()) { notify("Campaign name is required", "error"); return; }
    setSaving(true);
    const payload = {
      name: form.name.trim(), name_ar: form.name_ar.trim() || null, type: form.type, goal: form.goal,
      budget: Number(form.budget) || 0, start_date: form.start_date ? new Date(form.start_date).toISOString() : null,
      end_date: form.end_date ? new Date(form.end_date).toISOString() : null,
    };
    if (editing) await updateCampaign(editing.id, payload);
    else await createCampaign(payload);
    setSaving(false);
    notify("Campaign saved", "success");
    setModalOpen(false);
    void load();
  };

  const changeStatus = async (c: MarketingCampaignRow, status: CampaignStatus) => {
    await updateCampaign(c.id, { status });
    notify(`Campaign ${status}`, "success");
    void load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    await deleteCampaign(deleteTarget.id);
    setDeleting(false);
    notify("Campaign deleted", "success");
    setDeleteTarget(null);
    void load();
  };

  if (!isAdmin) return <ErrorState message="Access denied" />;

  const filtered = statusFilter === "all" ? campaigns : campaigns.filter((c) => c.status === statusFilter);

  return (
    <div>
      <PageHeader title="Campaigns" description="Create and manage marketing campaigns across email, SMS, push, and social channels."
        action={<Button onClick={openAdd} size="sm"><Plus className="w-4 h-4" /> New Campaign</Button>} />

      <div className="mb-4">
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="max-w-xs"
          options={[{ value: "all", label: "All Statuses" }, ...STATUSES.map((s) => ({ value: s, label: s.charAt(0).toUpperCase() + s.slice(1) }))]} />
      </div>

      {loading ? <div className="bg-white rounded-xl border border-secondary-200 p-4"><TableSkeleton rows={5} cols={5} /></div> :
       filtered.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No campaigns found" /></div> : (
        <div className="space-y-3">
          {filtered.map((c) => {
            const openRate = c.sent_count > 0 ? (c.open_count / c.sent_count) * 100 : 0;
            const clickRate = c.open_count > 0 ? (c.click_count / c.open_count) * 100 : 0;
            const roi = c.spent > 0 ? (((Number(c.revenue_attributed) - Number(c.spent)) / Number(c.spent)) * 100) : 0;
            return (
              <div key={c.id} className="bg-white rounded-xl border border-secondary-200 p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-lg bg-primary-50 flex items-center justify-center shrink-0">
                      <Megaphone className="w-5 h-5 text-primary-600" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-secondary-900 truncate">{c.name}</span>
                        <Badge tone={STATUS_TONE[c.status]}>{c.status}</Badge>
                        <Badge tone="accent">{c.type.replace(/_/g, " ")}</Badge>
                        <Badge tone="neutral">{c.goal}</Badge>
                      </div>
                      <div className="flex items-center gap-4 mt-2 text-xs text-secondary-400">
                        <span>Sent: {c.sent_count.toLocaleString()}</span>
                        <span>Opens: {openRate.toFixed(0)}%</span>
                        <span>Clicks: {clickRate.toFixed(0)}%</span>
                        <span>Conversions: {c.conversion_count}</span>
                        {c.spent > 0 && <span className={roi >= 0 ? "text-success-600" : "text-error-600"}>ROI: {roi.toFixed(0)}%</span>}
                      </div>
                    </div>
                  </div>
                  <div className="shrink-0 flex items-center gap-1">
                    {c.status === "draft" && <Button size="sm" variant="outline" onClick={() => changeStatus(c, "active")}><Play className="w-3.5 h-3.5" /></Button>}
                    {c.status === "active" && <Button size="sm" variant="outline" onClick={() => changeStatus(c, "paused")}><Pause className="w-3.5 h-3.5" /></Button>}
                    {c.status === "paused" && <Button size="sm" variant="outline" onClick={() => changeStatus(c, "active")}><Play className="w-3.5 h-3.5" /></Button>}
                    {(c.status === "active" || c.status === "paused") && <Button size="sm" variant="outline" onClick={() => changeStatus(c, "completed")}><Square className="w-3.5 h-3.5" /></Button>}
                    <Button variant="ghost" size="sm" onClick={() => openEdit(c)}><Pencil className="w-3.5 h-3.5" /></Button>
                    <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(c)}><Trash2 className="w-3.5 h-3.5 text-error-500" /></Button>
                  </div>
                </div>
                {Number(c.budget) > 0 && (
                  <div className="mt-3 flex items-center gap-4 text-xs">
                    <span className="text-secondary-400">Budget: EGP {Number(c.budget).toLocaleString()}</span>
                    <span className="text-warning-600">Spent: EGP {Number(c.spent).toLocaleString()}</span>
                    <div className="flex-1 h-1.5 rounded-full bg-secondary-100 overflow-hidden">
                      <div className="h-full bg-warning-500 rounded-full" style={{ width: `${Math.min((Number(c.spent) / Number(c.budget)) * 100, 100)}%` }} />
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} title={editing ? "Edit Campaign" : "New Campaign"} onClose={() => setModalOpen(false)} size="md"
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button onClick={save} loading={saving}>Save</Button></>}>
        <div className="space-y-4">
          <Field label="Campaign Name" required><Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></Field>
          <Field label="Name (Arabic)"><Input value={form.name_ar} onChange={(e) => setForm((f) => ({ ...f, name_ar: e.target.value }))} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Type"><Select value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as CampaignType }))} options={TYPES.map((t) => ({ value: t, label: t.replace(/_/g, " ") }))} /></Field>
            <Field label="Goal"><Select value={form.goal} onChange={(e) => setForm((f) => ({ ...f, goal: e.target.value as CampaignGoal }))} options={GOALS.map((g) => ({ value: g, label: g }))} /></Field>
          </div>
          <Field label="Budget (EGP)"><Input type="number" value={form.budget} onChange={(e) => setForm((f) => ({ ...f, budget: e.target.value }))} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Start Date"><Input type="datetime-local" value={form.start_date} onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value }))} /></Field>
            <Field label="End Date"><Input type="datetime-local" value={form.end_date} onChange={(e) => setForm((f) => ({ ...f, end_date: e.target.value }))} /></Field>
          </div>
        </div>
      </Modal>

      <Modal open={!!deleteTarget} title="Delete Campaign" onClose={() => setDeleteTarget(null)} size="sm"
        footer={<><Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button><Button variant="danger" onClick={confirmDelete} loading={deleting}>Delete</Button></>}>
        <p className="text-sm text-secondary-600">Delete campaign <span className="font-semibold">{deleteTarget?.name}</span>?</p>
      </Modal>
    </div>
  );
}
