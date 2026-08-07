import { useState } from "react";
import { useCountry } from "@/context/CountryContext";
import { useCrud } from "@/lib/useCrud";
import type { CommissionRule } from "@/lib/types";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Input, Field, Toggle } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { PageHeader, EmptyState, TableSkeleton } from "@/components/ui/states";
import { Plus, Pencil, Trash2 } from "lucide-react";

export default function CommissionsPage() {
  const { activeCountry } = useCountry();
  const { rows, loading, create, update, remove } = useCrud<CommissionRule>({
    table: "commission_rules",
    filter: { column: "country_id", value: activeCountry?.id ?? null },
    order: { column: "priority", ascending: false },
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CommissionRule | null>(null);
  const [form, setForm] = useState<Partial<CommissionRule>>({});
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  if (!activeCountry) return <div><PageHeader title="Commission Rules" /><div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="Select a country" message="Choose a market to manage commissions." /></div></div>;

  const openCreate = () => {
    setEditing(null);
    setForm({ rate_percent: 0, min_commission: 0, priority: 0, is_active: true });
    setModalOpen(true);
  };
  const openEdit = (c: CommissionRule) => {
    setEditing(c);
    setForm(c);
    setModalOpen(true);
  };

  const save = async () => {
    setSaving(true);
    const payload = {
      country_id: activeCountry.id,
      name: form.name,
      category: form.category || null,
      rate_percent: form.rate_percent ?? 0,
      min_commission: form.min_commission ?? 0,
      priority: form.priority ?? 0,
      is_active: form.is_active ?? true,
    };
    if (editing) await update(editing.id, payload);
    else await create(payload);
    setSaving(false);
    setModalOpen(false);
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    setDeleting(true);
    await remove(deleteId);
    setDeleting(false);
    setDeleteId(null);
  };

  const cur = activeCountry.default_currency?.symbol ?? "";

  return (
    <div>
      <PageHeader title="Commission Rules" description={`${activeCountry.name} — platform fees on each sale. Higher priority wins when rules overlap.`} action={<Button onClick={openCreate}><Plus className="w-4 h-4" /> Add rule</Button>} />
      <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
        {loading ? <div className="p-4"><TableSkeleton cols={5} /></div> : rows.length === 0 ? (
          <EmptyState title="No commission rules" message={`Add the platform commission for ${activeCountry.name}.`} action={<Button onClick={openCreate}><Plus className="w-4 h-4" /> Add rule</Button>} />
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-200 bg-secondary-50/60 text-left">
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Name</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Category</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Rate</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Min fee</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Priority</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Status</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.id} className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50">
                    <td className="px-4 py-3 font-600 text-secondary-900">{c.name}</td>
                    <td className="px-4 py-3 text-secondary-500">{c.category ?? "All"}</td>
                    <td className="px-4 py-3 font-700 text-secondary-900">{c.rate_percent}%</td>
                    <td className="px-4 py-3 text-secondary-500">{cur}{c.min_commission.toFixed(2)}</td>
                    <td className="px-4 py-3"><Badge tone={c.priority > 0 ? "accent" : "neutral"}>{c.priority}</Badge></td>
                    <td className="px-4 py-3"><Badge tone={c.is_active ? "success" : "neutral"} dot>{c.is_active ? "Active" : "Inactive"}</Badge></td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => openEdit(c)} className="p-1.5 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50"><Pencil className="w-4 h-4" /></button>
                        <button onClick={() => setDeleteId(c.id)} className="p-1.5 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={modalOpen} title={editing ? "Edit commission rule" : "Add commission rule"} onClose={() => setModalOpen(false)} footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button onClick={save} loading={saving} disabled={!form.name}>{editing ? "Save changes" : "Create"}</Button></>}>
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2"><Field label="Name" required><Input value={form.name ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Default Marketplace Commission" /></Field></div>
          <Field label="Category" hint="Optional scope to a product category"><Input value={form.category ?? ""} onChange={(e) => setForm({ ...form, category: e.target.value })} placeholder="electronics" /></Field>
          <Field label="Rate (%)" required><Input type="number" step="0.01" min={0} max={100} value={form.rate_percent ?? 0} onChange={(e) => setForm({ ...form, rate_percent: Number(e.target.value) })} /></Field>
          <Field label={`Min fee (${activeCountry.default_currency?.code ?? ""})`}><Input type="number" step="0.01" min={0} value={form.min_commission ?? 0} onChange={(e) => setForm({ ...form, min_commission: Number(e.target.value) })} /></Field>
          <Field label="Priority" hint="Higher wins on overlap"><Input type="number" value={form.priority ?? 0} onChange={(e) => setForm({ ...form, priority: Number(e.target.value) })} /></Field>
          <div className="col-span-2 flex items-center justify-between bg-secondary-50 rounded-lg px-4 py-3"><p className="text-sm font-600 text-secondary-700">Active</p><Toggle checked={form.is_active ?? true} onChange={(v) => setForm({ ...form, is_active: v })} /></div>
        </div>
      </Modal>

      <ConfirmDialog open={!!deleteId} title="Delete commission rule?" message="This cannot be undone." destructive confirmLabel="Delete" loading={deleting} onConfirm={confirmDelete} onCancel={() => setDeleteId(null)} />
    </div>
  );
}
