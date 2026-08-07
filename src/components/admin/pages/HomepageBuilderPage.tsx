import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, ErrorState, EmptyState } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { GripVertical, Plus, Trash2, ArrowUp, ArrowDown, Eye, EyeOff, Layout } from "lucide-react";
import type { HomepageSectionRow } from "@/lib/types";
import {
  getHomepageSections, createHomepageSection, updateHomepageSection,
  deleteHomepageSection, reorderHomepageSections,
} from "@/lib/services/superAdminService";

const SECTION_TYPES = [
  { value: "hero_slider", label: "Hero Slider" },
  { value: "banner", label: "Banner" },
  { value: "featured_categories", label: "Featured Categories" },
  { value: "featured_products", label: "Featured Products" },
  { value: "featured_factories", label: "Featured Factories" },
  { value: "featured_merchants", label: "Featured Merchants" },
  { value: "featured_brands", label: "Featured Brands" },
  { value: "testimonials", label: "Testimonials" },
  { value: "partners", label: "Partners" },
  { value: "statistics", label: "Statistics" },
  { value: "newsletter", label: "Newsletter" },
  { value: "custom_html", label: "Custom HTML" },
];

export default function HomepageBuilderPage() {
  const { profile } = useAuth();
  const { notify } = useToast();
  const isAdmin = profile?.role === "admin" || profile?.role === "super_admin";

  const [sections, setSections] = useState<HomepageSectionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ section_type: "hero_slider", title: "", config: "{}" });
  const [editTarget, setEditTarget] = useState<HomepageSectionRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<HomepageSectionRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setSections(await getHomepageSections());
    setLoading(false);
  }, []);

  useEffect(() => { if (isAdmin) void load(); else setLoading(false); }, [isAdmin, load]);

  const save = async () => {
    let config: Record<string, unknown>;
    try { config = JSON.parse(form.config); } catch { notify("Invalid JSON config", "error"); return; }
    const s = await createHomepageSection({ section_type: form.section_type, title: form.title || undefined, config });
    if (s) {
      notify("Section added", "success");
      setCreateOpen(false);
      setForm({ section_type: "hero_slider", title: "", config: "{}" });
      void load();
    }
  };

  const toggleEnabled = async (s: HomepageSectionRow) => {
    await updateHomepageSection(s.id, { is_enabled: !s.is_enabled });
    void load();
  };

  const moveSection = async (index: number, dir: "up" | "down") => {
    const newSections = [...sections];
    const targetIdx = dir === "up" ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= newSections.length) return;
    [newSections[index], newSections[targetIdx]] = [newSections[targetIdx], newSections[index]];
    setSections(newSections);
    await reorderHomepageSections(newSections.map((s) => s.id));
  };

  const saveEdit = async () => {
    if (!editTarget) return;
    let config: Record<string, unknown>;
    try { config = JSON.parse(form.config); } catch { notify("Invalid JSON", "error"); return; }
    await updateHomepageSection(editTarget.id, { title: form.title || null, config });
    notify("Section updated", "success");
    setEditTarget(null);
    void load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await deleteHomepageSection(deleteTarget.id);
    notify("Section deleted", "success");
    setDeleteTarget(null);
    void load();
  };

  if (!isAdmin) return <ErrorState message="Access denied" />;

  return (
    <div>
      <PageHeader title="Homepage Builder" description="Drag and drop homepage sections. Enable, disable, reorder, and configure without code."
        action={<Button size="sm" onClick={() => { setForm({ section_type: "hero_slider", title: "", config: "{}" }); setCreateOpen(true); }}><Plus className="w-4 h-4" /> Add Section</Button>} />

      {loading ? <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <div key={i} className="skeleton h-16 rounded-xl" />)}</div> :
       sections.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No homepage sections" /></div> : (
        <div className="space-y-2">
          {sections.map((s, idx) => (
            <div key={s.id} className={`bg-white rounded-xl border p-4 flex items-center gap-3 ${s.is_enabled ? "border-secondary-200" : "border-secondary-100 opacity-60"}`}>
              <div className="flex flex-col gap-0.5">
                <button onClick={() => moveSection(idx, "up")} disabled={idx === 0} className="p-0.5 text-secondary-400 hover:text-primary-600 disabled:opacity-30"><ArrowUp className="w-3.5 h-3.5" /></button>
                <GripVertical className="w-3.5 h-3.5 text-secondary-300" />
                <button onClick={() => moveSection(idx, "down")} disabled={idx === sections.length - 1} className="p-0.5 text-secondary-400 hover:text-primary-600 disabled:opacity-30"><ArrowDown className="w-3.5 h-3.5" /></button>
              </div>
              <div className="w-10 h-10 rounded-lg bg-primary-50 flex items-center justify-center shrink-0"><Layout className="w-5 h-5 text-primary-600" /></div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-medium text-secondary-900">{s.title || s.section_type.replace(/_/g, " ")}</span>
                  <Badge tone="neutral">{s.section_type}</Badge>
                  <Badge tone={s.is_enabled ? "success" : "neutral"}>{s.is_enabled ? "Enabled" : "Disabled"}</Badge>
                </div>
                <p className="text-xs text-secondary-400 mt-0.5">Order: {s.sort_order}</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <Button size="sm" variant="ghost" onClick={() => toggleEnabled(s)}>{s.is_enabled ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}</Button>
                <Button size="sm" variant="outline" onClick={() => { setEditTarget(s); setForm({ section_type: s.section_type, title: s.title ?? "", config: JSON.stringify(s.config, null, 2) }); }}>Edit</Button>
                <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(s)}><Trash2 className="w-3.5 h-3.5 text-error-500" /></Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Modal */}
      <Modal open={createOpen} title="Add Homepage Section" onClose={() => setCreateOpen(false)} size="md"
        footer={<><Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button><Button onClick={save}>Add</Button></>}>
        <div className="space-y-4">
          <Field label="Section Type" required>
            <select value={form.section_type} onChange={(e) => setForm((f) => ({ ...f, section_type: e.target.value }))} className="w-full px-3 py-2 rounded-lg border border-secondary-200 text-sm">
              {SECTION_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </Field>
          <Field label="Title"><Input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} placeholder="Optional display title" /></Field>
          <Field label="Configuration (JSON)"><Textarea rows={6} value={form.config} onChange={(e) => setForm((f) => ({ ...f, config: e.target.value }))} className="font-mono text-xs" /></Field>
        </div>
      </Modal>

      {/* Edit Modal */}
      <Modal open={!!editTarget} title={`Edit: ${editTarget?.title ?? editTarget?.section_type}`} onClose={() => setEditTarget(null)} size="md"
        footer={<><Button variant="outline" onClick={() => setEditTarget(null)}>Cancel</Button><Button onClick={saveEdit}>Save</Button></>}>
        <div className="space-y-4">
          <Field label="Title"><Input value={form.title} onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))} /></Field>
          <Field label="Configuration (JSON)"><Textarea rows={8} value={form.config} onChange={(e) => setForm((f) => ({ ...f, config: e.target.value }))} className="font-mono text-xs" /></Field>
        </div>
      </Modal>

      {/* Delete Modal */}
      <Modal open={!!deleteTarget} title="Delete Section" onClose={() => setDeleteTarget(null)} size="sm"
        footer={<><Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button><Button variant="danger" onClick={confirmDelete}>Delete</Button></>}>
        <p className="text-sm text-secondary-600">Delete section <span className="font-semibold">{deleteTarget?.title ?? deleteTarget?.section_type}</span>?</p>
      </Modal>
    </div>
  );
}
