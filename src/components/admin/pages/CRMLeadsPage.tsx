import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input, Textarea, Select } from "@/components/ui/Field";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import type { CRMLeadRow, CRMLeadSourceRow, LeadStatus } from "@/lib/types";
import { getLeadSources, getLeads, createLead, updateLead, deleteLead, addLeadActivity, getLeadActivities, logActivity } from "@/lib/crm/crmService";
import type { CRMLeadActivityRow } from "@/lib/types";
import { Plus, Pencil, Trash2, Users, Phone, Mail, Building2 } from "lucide-react";

const STATUSES: LeadStatus[] = ["new", "qualified", "proposal", "negotiation", "won", "lost", "converted"];

interface FormState {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  company_name: string;
  source_id: string;
  status: LeadStatus;
  score: number;
  estimated_value: number;
  expected_close_date: string;
  notes: string;
  tags: string;
}

const emptyForm: FormState = {
  first_name: "", last_name: "", email: "", phone: "", company_name: "",
  source_id: "", status: "new", score: 0, estimated_value: 0, expected_close_date: "", notes: "", tags: "",
};

export default function CRMLeadsPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const { notify } = useToast();
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [leads, setLeads] = useState<CRMLeadRow[]>([]);
  const [sources, setSources] = useState<CRMLeadSourceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CRMLeadRow | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CRMLeadRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [detailLead, setDetailLead] = useState<CRMLeadRow | null>(null);
  const [activities, setActivities] = useState<CRMLeadActivityRow[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [leadsData, sourcesData] = await Promise.all([getLeads(), getLeadSources()]);
    setLeads(leadsData);
    setSources(sourcesData);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  const openAdd = () => { setEditing(null); setForm(emptyForm); setModalOpen(true); };

  const openEdit = (l: CRMLeadRow) => {
    setEditing(l);
    setForm({
      first_name: l.first_name, last_name: l.last_name, email: l.email ?? "", phone: l.phone ?? "",
      company_name: l.company_name ?? "", source_id: l.source_id ?? "", status: l.status, score: l.score,
      estimated_value: Number(l.estimated_value), expected_close_date: l.expected_close_date ?? "",
      notes: l.notes ?? "", tags: l.tags.join(", "),
    });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.first_name.trim() || !form.last_name.trim()) { notify("First and last name are required", "error"); return; }
    setSaving(true);
    const payload = {
      first_name: form.first_name.trim(), last_name: form.last_name.trim(),
      email: form.email.trim() || null, phone: form.phone.trim() || null,
      company_name: form.company_name.trim() || null,
      source_id: form.source_id || null,
      status: form.status, score: Math.max(0, Math.min(100, form.score)),
      estimated_value: form.estimated_value,
      expected_close_date: form.expected_close_date || null,
      notes: form.notes.trim() || null,
      tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean),
    };
    let res;
    if (editing) {
      res = await supabase.from("crm_leads").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", editing.id).select().maybeSingle();
      if (res.data) void logActivity("lead", editing.id, "updated", `Lead updated: ${payload.first_name} ${payload.last_name}`);
    } else {
      res = await supabase.from("crm_leads").insert({ ...payload, assigned_to: effectiveProfile?.id }).select().maybeSingle();
      if (res.data) void logActivity("lead", (res.data as CRMLeadRow).id, "created", `Lead created: ${payload.first_name} ${payload.last_name}`);
    }
    setSaving(false);
    if (res.error) { notify(res.error.message, "error"); return; }
    notify("Lead saved", "success");
    setModalOpen(false);
    void load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    await supabase.from("crm_leads").delete().eq("id", deleteTarget.id);
    setDeleting(false);
    notify("Lead deleted", "success");
    setDeleteTarget(null);
    void load();
  };

  const viewDetail = async (l: CRMLeadRow) => {
    setDetailLead(l);
    const acts = await getLeadActivities(l.id);
    setActivities(acts);
  };

  const filtered = filterStatus === "all" ? leads : leads.filter((l) => l.status === filterStatus);

  if (!isAdmin) return <ErrorState message="Access denied" />;
  if (error) return <ErrorState message={error} />;

  return (
    <div>
      <PageHeader
        title="Leads Management"
        description="Track and manage leads through the conversion pipeline."
        action={<Button onClick={openAdd} size="sm"><Plus className="w-4 h-4" /> Add Lead</Button>}
      />

      <div className="mb-4">
        <Select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="max-w-xs"
          options={[{ value: "all", label: "All Statuses" }, ...STATUSES.map((s) => ({ value: s, label: s.charAt(0).toUpperCase() + s.slice(1) }))]} />
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-secondary-200 p-4"><TableSkeleton rows={6} cols={4} /></div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No leads found" message="Add a lead to get started." /></div>
      ) : (
        <div className="space-y-3">
          {filtered.map((l) => (
            <div key={l.id} className="bg-white rounded-xl border border-secondary-200 p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-lg bg-primary-50 flex items-center justify-center shrink-0">
                    <Users className="w-5 h-5 text-primary-600" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-secondary-900">{l.first_name} {l.last_name}</span>
                      <Badge tone={l.status === "won" || l.status === "converted" ? "success" : l.status === "lost" ? "error" : "neutral"}>{l.status}</Badge>
                      {l.score > 70 && <Badge tone="accent">Hot ({l.score})</Badge>}
                    </div>
                    <div className="flex items-center gap-4 mt-1.5 text-xs text-secondary-400 flex-wrap">
                      {l.email && <span className="flex items-center gap-1"><Mail className="w-3 h-3" /> {l.email}</span>}
                      {l.phone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" /> {l.phone}</span>}
                      {l.company_name && <span className="flex items-center gap-1"><Building2 className="w-3 h-3" /> {l.company_name}</span>}
                    </div>
                    {l.estimated_value > 0 && <p className="text-sm text-secondary-500 mt-1">Est. value: EGP {Number(l.estimated_value).toLocaleString()}</p>}
                  </div>
                </div>
                <div className="shrink-0 flex items-center gap-1">
                  <Button variant="ghost" size="sm" onClick={() => viewDetail(l)}>View</Button>
                  <Button variant="ghost" size="sm" onClick={() => openEdit(l)}><Pencil className="w-3.5 h-3.5" /></Button>
                  <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(l)}><Trash2 className="w-3.5 h-3.5 text-error-500" /></Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit modal */}
      <Modal open={modalOpen} title={editing ? "Edit Lead" : "Add Lead"} onClose={() => setModalOpen(false)} size="lg"
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button onClick={save} loading={saving}>Save</Button></>}>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="First Name" required><Input value={form.first_name} onChange={(e) => setForm((f) => ({ ...f, first_name: e.target.value }))} /></Field>
            <Field label="Last Name" required><Input value={form.last_name} onChange={(e) => setForm((f) => ({ ...f, last_name: e.target.value }))} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Email"><Input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} /></Field>
            <Field label="Phone"><Input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} /></Field>
          </div>
          <Field label="Company Name"><Input value={form.company_name} onChange={(e) => setForm((f) => ({ ...f, company_name: e.target.value }))} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Source">
              <Select value={form.source_id} onChange={(e) => setForm((f) => ({ ...f, source_id: e.target.value }))}
                options={[{ value: "", label: "— Select —" }, ...sources.map((s) => ({ value: s.id, label: s.name }))]} />
            </Field>
            <Field label="Status">
              <Select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as LeadStatus }))}
                options={STATUSES.map((s) => ({ value: s, label: s.charAt(0).toUpperCase() + s.slice(1) }))} />
            </Field>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <Field label="Score (0-100)"><Input type="number" min={0} max={100} value={form.score} onChange={(e) => setForm((f) => ({ ...f, score: Number(e.target.value) }))} /></Field>
            <Field label="Est. Value (EGP)"><Input type="number" value={form.estimated_value} onChange={(e) => setForm((f) => ({ ...f, estimated_value: Number(e.target.value) }))} /></Field>
            <Field label="Expected Close"><Input type="date" value={form.expected_close_date} onChange={(e) => setForm((f) => ({ ...f, expected_close_date: e.target.value }))} /></Field>
          </div>
          <Field label="Tags (comma-separated)"><Input value={form.tags} onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))} placeholder="vip, wholesale, urgent" /></Field>
          <Field label="Notes"><Textarea rows={3} value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} /></Field>
        </div>
      </Modal>

      {/* Detail modal */}
      <Modal open={!!detailLead} title={detailLead ? `${detailLead.first_name} ${detailLead.last_name}` : ""} onClose={() => setDetailLead(null)} size="lg"
        footer={<Button variant="outline" onClick={() => setDetailLead(null)}>Close</Button>}>
        {detailLead && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div><p className="text-secondary-400">Status</p><Badge tone="neutral">{detailLead.status}</Badge></div>
              <div><p className="text-secondary-400">Score</p><p className="font-semibold">{detailLead.score}/100</p></div>
              <div><p className="text-secondary-400">Email</p><p>{detailLead.email ?? "—"}</p></div>
              <div><p className="text-secondary-400">Phone</p><p>{detailLead.phone ?? "—"}</p></div>
              <div><p className="text-secondary-400">Company</p><p>{detailLead.company_name ?? "—"}</p></div>
              <div><p className="text-secondary-400">Est. Value</p><p>EGP {Number(detailLead.estimated_value).toLocaleString()}</p></div>
            </div>
            {detailLead.notes && <div><p className="text-secondary-400 text-sm mb-1">Notes</p><p className="text-sm text-secondary-600">{detailLead.notes}</p></div>}
            <div>
              <p className="text-secondary-400 text-sm mb-2">Activities</p>
              {activities.length === 0 ? <p className="text-sm text-secondary-400">No activities yet.</p> : (
                <div className="space-y-2">
                  {activities.map((a) => (
                    <div key={a.id} className="flex items-start gap-2 text-sm py-1.5 border-b border-secondary-50 last:border-0">
                      <Badge tone="neutral">{a.activity_type}</Badge>
                      <span className="text-secondary-600">{a.description}</span>
                      <span className="text-xs text-secondary-300 ml-auto shrink-0">{new Date(a.created_at).toLocaleDateString()}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Delete modal */}
      <Modal open={!!deleteTarget} title="Delete Lead" onClose={() => setDeleteTarget(null)} size="sm"
        footer={<><Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button><Button variant="danger" onClick={confirmDelete} loading={deleting}>Delete</Button></>}>
        <p className="text-sm text-secondary-600">Delete lead <span className="font-semibold">{deleteTarget?.first_name} {deleteTarget?.last_name}</span>?</p>
      </Modal>
    </div>
  );
}
