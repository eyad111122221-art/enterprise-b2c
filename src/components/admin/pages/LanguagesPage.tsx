import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useCrud } from "@/lib/useCrud";
import type { Language } from "@/lib/types";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Input, Field, Select, Toggle } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { PageHeader, EmptyState, TableSkeleton } from "@/components/ui/states";
import { Plus, Pencil, Trash2 } from "lucide-react";

export default function LanguagesPage() {
  const { rows, loading, reload } = useCrud<Language>({ table: "languages", order: { column: "code" } });
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Language | null>(null);
  const [form, setForm] = useState<Partial<Language>>({});
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setForm({ direction: "ltr", is_active: true });
    setModalOpen(true);
  };
  const openEdit = (l: Language) => {
    setEditing(l);
    setForm(l);
    setModalOpen(true);
  };

  const save = async () => {
    setSaving(true);
    const payload = {
      code: form.code,
      name: form.name,
      name_native: form.name_native,
      direction: form.direction ?? "ltr",
      is_active: form.is_active ?? true,
    };
    if (editing) await supabase.from("languages").update(payload).eq("id", editing.id);
    else await supabase.from("languages").insert(payload);
    setSaving(false);
    setModalOpen(false);
    await reload();
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    setDeleting(true);
    await supabase.from("languages").delete().eq("id", deleteId);
    setDeleting(false);
    setDeleteId(null);
    await reload();
  };

  return (
    <div>
      <PageHeader
        title="Languages"
        description="UI languages available across all markets. Countries pick which languages they support."
        action={<Button onClick={openCreate}><Plus className="w-4 h-4" /> Add language</Button>}
      />
      <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
        {loading ? (
          <div className="p-4"><TableSkeleton cols={5} /></div>
        ) : rows.length === 0 ? (
          <EmptyState title="No languages" message="Add languages to assign them to country markets." />
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-200 bg-secondary-50/60 text-left">
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs tracking-wide">Code</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs tracking-wide">Name</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs tracking-wide">Native</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs tracking-wide">Direction</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs tracking-wide">Status</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((l) => (
                  <tr key={l.id} className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50">
                    <td className="px-4 py-3 font-700 text-secondary-900 uppercase">{l.code}</td>
                    <td className="px-4 py-3 text-secondary-700">{l.name}</td>
                    <td className="px-4 py-3 text-secondary-700" dir={l.direction}>{l.name_native}</td>
                    <td className="px-4 py-3">
                      <Badge tone={l.direction === "rtl" ? "accent" : "neutral"}>{l.direction.toUpperCase()}</Badge>
                    </td>
                    <td className="px-4 py-3"><Badge tone={l.is_active ? "success" : "neutral"} dot>{l.is_active ? "Active" : "Inactive"}</Badge></td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => openEdit(l)} className="p-1.5 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50"><Pencil className="w-4 h-4" /></button>
                        <button onClick={() => setDeleteId(l.id)} className="p-1.5 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50"><Trash2 className="w-4 h-4" /></button>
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
        title={editing ? "Edit language" : "Add language"}
        description="BCP-47 style codes (e.g. en, ar, ar-EG)."
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={save} loading={saving} disabled={!form.code || !form.name || !form.name_native}>
              {editing ? "Save changes" : "Create"}
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-4">
          <Field label="Code" required hint="BCP-47">
            <Input value={form.code ?? ""} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="ar" disabled={!!editing} />
          </Field>
          <Field label="Direction" required>
            <Select
              value={form.direction ?? "ltr"}
              onChange={(e) => setForm({ ...form, direction: e.target.value as "ltr" | "rtl" })}
              options={[{ value: "ltr", label: "Left to right" }, { value: "rtl", label: "Right to left" }]}
            />
          </Field>
          <Field label="English name" required>
            <Input value={form.name ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Arabic" />
          </Field>
          <Field label="Native name" required>
            <Input value={form.name_native ?? ""} onChange={(e) => setForm({ ...form, name_native: e.target.value })} placeholder="العربية" dir="rtl" />
          </Field>
          <div className="col-span-2 flex items-center justify-between pt-2 bg-secondary-50 rounded-lg px-4 py-3">
            <p className="text-sm font-600 text-secondary-700">Active</p>
            <Toggle checked={form.is_active ?? true} onChange={(v) => setForm({ ...form, is_active: v })} />
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteId}
        title="Delete language?"
        message="Countries supporting this language will lose the association. This cannot be undone."
        destructive
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
