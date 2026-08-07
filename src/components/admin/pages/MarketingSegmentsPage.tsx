import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input, Select } from "@/components/ui/Field";
import { PageHeader, EmptyState, ErrorState } from "@/components/ui/states";
import type { MarketingSegmentRow, SegmentType, SegmentAudience } from "@/lib/types";
import { getSegments, createSegment, updateSegment, deleteSegment } from "@/lib/services/marketingService";
import { Plus, Pencil, Trash2, Users } from "lucide-react";

const AUDIENCES: SegmentAudience[] = ["customer", "merchant", "factory", "dropshipper", "all"];

export default function MarketingSegmentsPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const { notify } = useToast();
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [segments, setSegments] = useState<MarketingSegmentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MarketingSegmentRow | null>(null);
  const [form, setForm] = useState({ name: "", name_ar: "", type: "dynamic" as SegmentType, target_audience: "customer" as SegmentAudience });
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<MarketingSegmentRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setSegments(await getSegments());
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  const save = async () => {
    if (!form.name.trim()) { notify("Segment name is required", "error"); return; }
    setSaving(true);
    const payload = { name: form.name.trim(), name_ar: form.name_ar.trim() || null, type: form.type, target_audience: form.target_audience, rules: [] };
    if (editing) await updateSegment(editing.id, payload);
    else await createSegment(payload);
    setSaving(false);
    notify("Segment saved", "success");
    setModalOpen(false);
    void load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await deleteSegment(deleteTarget.id);
    notify("Segment deleted", "success");
    setDeleteTarget(null);
    void load();
  };

  if (!isAdmin) return <ErrorState message="Access denied" />;

  return (
    <div>
      <PageHeader title="Audience Segments" description="Dynamic and static segments for targeting customers, merchants, factories, and dropshippers."
        action={<Button size="sm" onClick={() => { setEditing(null); setForm({ name: "", name_ar: "", type: "dynamic", target_audience: "customer" }); setModalOpen(true); }}><Plus className="w-4 h-4" /> New Segment</Button>} />

      {loading ? <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-32 rounded-xl" />)}</div> :
       segments.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No segments found" /></div> : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {segments.map((s) => (
            <div key={s.id} className="bg-white rounded-xl border border-secondary-200 p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-primary-50 flex items-center justify-center shrink-0">
                    <Users className="w-5 h-5 text-primary-600" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-secondary-900 truncate">{s.name}</p>
                    <p className="text-xs text-secondary-400 mt-0.5">{s.member_count} members</p>
                  </div>
                </div>
                <div className="shrink-0 flex items-center gap-0.5">
                  <Button variant="ghost" size="sm" onClick={() => { setEditing(s); setForm({ name: s.name, name_ar: s.name_ar ?? "", type: s.type, target_audience: s.target_audience }); setModalOpen(true); }}><Pencil className="w-3.5 h-3.5" /></Button>
                  <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(s)}><Trash2 className="w-3.5 h-3.5 text-error-500" /></Button>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <Badge tone={s.type === "dynamic" ? "primary" : "neutral"}>{s.type}</Badge>
                <Badge tone="accent">{s.target_audience}</Badge>
                {s.is_active ? <Badge tone="success">Active</Badge> : <Badge tone="neutral">Inactive</Badge>}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} title={editing ? "Edit Segment" : "New Segment"} onClose={() => setModalOpen(false)} size="md"
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button onClick={save} loading={saving}>Save</Button></>}>
        <div className="space-y-4">
          <Field label="Segment Name" required><Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></Field>
          <Field label="Name (Arabic)"><Input value={form.name_ar} onChange={(e) => setForm((f) => ({ ...f, name_ar: e.target.value }))} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Type"><Select value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as SegmentType }))} options={[{ value: "dynamic", label: "Dynamic" }, { value: "static", label: "Static" }]} /></Field>
            <Field label="Target Audience"><Select value={form.target_audience} onChange={(e) => setForm((f) => ({ ...f, target_audience: e.target.value as SegmentAudience }))} options={AUDIENCES.map((a) => ({ value: a, label: a.charAt(0).toUpperCase() + a.slice(1) }))} /></Field>
          </div>
        </div>
      </Modal>

      <Modal open={!!deleteTarget} title="Delete Segment" onClose={() => setDeleteTarget(null)} size="sm"
        footer={<><Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button><Button variant="danger" onClick={confirmDelete}>Delete</Button></>}>
        <p className="text-sm text-secondary-600">Delete segment <span className="font-semibold">{deleteTarget?.name}</span>?</p>
      </Modal>
    </div>
  );
}
