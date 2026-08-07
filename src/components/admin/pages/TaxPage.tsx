import { useState } from "react";
import { useCountry } from "@/context/CountryContext";
import { useCrud } from "@/lib/useCrud";
import type { TaxRule } from "@/lib/types";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Input, Field, Select, Toggle } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { PageHeader, EmptyState, TableSkeleton } from "@/components/ui/states";
import { Plus, Pencil, Trash2 } from "lucide-react";

const APPLIES = ["all", "products", "services", "shipping"] as const;

export default function TaxPage() {
  const { activeCountry } = useCountry();
  const { rows, loading, create, update, remove, reload } = useCrud<TaxRule>({
    table: "tax_rules",
    countryKey: "country_id",
    filter: { column: "country_id", value: activeCountry?.id ?? null },
    order: { column: "name" },
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TaxRule | null>(null);
  const [form, setForm] = useState<Partial<TaxRule>>({});
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  if (!activeCountry) return <div><PageHeader title="Tax Rules" /><NoCountry /></div>;

  const openCreate = () => {
    setEditing(null);
    setForm({ rate_percent: 0, is_inclusive: true, applies_to: "all", is_active: true });
    setModalOpen(true);
  };
  const openEdit = (t: TaxRule) => {
    setEditing(t);
    setForm(t);
    setModalOpen(true);
  };

  const save = async () => {
    setSaving(true);
    const payload = {
      country_id: activeCountry.id,
      name: form.name,
      code: form.code || null,
      rate_percent: form.rate_percent ?? 0,
      is_inclusive: form.is_inclusive ?? true,
      applies_to: form.applies_to ?? "all",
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

  return (
    <div>
      <PageHeader
        title="Tax Rules"
        description={`${activeCountry.name} — VAT, sales tax, and duties applied at checkout.`}
        action={<Button onClick={openCreate}><Plus className="w-4 h-4" /> Add tax rule</Button>}
      />
      <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
        {loading ? <div className="p-4"><TableSkeleton cols={5} /></div> : rows.length === 0 ? (
          <EmptyState title="No tax rules" message={`Add the tax configuration for ${activeCountry.name}.`} action={<Button onClick={openCreate}><Plus className="w-4 h-4" /> Add tax rule</Button>} />
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-200 bg-secondary-50/60 text-left">
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Name</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Code</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Rate</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Type</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Applies to</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Status</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => (
                  <tr key={t.id} className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50">
                    <td className="px-4 py-3 font-600 text-secondary-900">{t.name}</td>
                    <td className="px-4 py-3 text-secondary-500 font-mono text-xs">{t.code ?? "—"}</td>
                    <td className="px-4 py-3 font-700 text-secondary-900">{t.rate_percent}%</td>
                    <td className="px-4 py-3"><Badge tone={t.is_inclusive ? "primary" : "neutral"}>{t.is_inclusive ? "Inclusive" : "Exclusive"}</Badge></td>
                    <td className="px-4 py-3 capitalize text-secondary-500">{t.applies_to}</td>
                    <td className="px-4 py-3"><Badge tone={t.is_active ? "success" : "neutral"} dot>{t.is_active ? "Active" : "Inactive"}</Badge></td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => openEdit(t)} className="p-1.5 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50"><Pencil className="w-4 h-4" /></button>
                        <button onClick={() => setDeleteId(t.id)} className="p-1.5 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50"><Trash2 className="w-4 h-4" /></button>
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
        title={editing ? "Edit tax rule" : "Add tax rule"}
        onClose={() => setModalOpen(false)}
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button onClick={save} loading={saving} disabled={!form.name}><Plus className="hidden" />{editing ? "Save changes" : "Create"}</Button></>}
      >
        <div className="grid grid-cols-2 gap-4">
          <Field label="Name" required>
            <Input value={form.name ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Value Added Tax" />
          </Field>
          <Field label="Code">
            <Input value={form.code ?? ""} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="VAT" />
          </Field>
          <Field label="Rate (%)" required>
            <Input type="number" step="0.01" min={0} max={100} value={form.rate_percent ?? 0} onChange={(e) => setForm({ ...form, rate_percent: Number(e.target.value) })} />
          </Field>
          <Field label="Applies to">
            <Select value={form.applies_to ?? "all"} onChange={(e) => setForm({ ...form, applies_to: e.target.value as TaxRule["applies_to"] })} options={APPLIES.map((a) => ({ value: a, label: a }))} />
          </Field>
          <div className="flex items-center justify-between bg-secondary-50 rounded-lg px-4 py-3">
            <div><p className="text-sm font-600 text-secondary-700">Inclusive</p><p className="text-xs text-secondary-400">Prices already include tax</p></div>
            <Toggle checked={form.is_inclusive ?? true} onChange={(v) => setForm({ ...form, is_inclusive: v })} />
          </div>
          <div className="flex items-center justify-between bg-secondary-50 rounded-lg px-4 py-3">
            <p className="text-sm font-600 text-secondary-700">Active</p>
            <Toggle checked={form.is_active ?? true} onChange={(v) => setForm({ ...form, is_active: v })} />
          </div>
        </div>
      </Modal>

      <ConfirmDialog open={!!deleteId} title="Delete tax rule?" message="This cannot be undone." destructive confirmLabel="Delete" loading={deleting} onConfirm={confirmDelete} onCancel={() => setDeleteId(null)} />
    </div>
  );
}

function NoCountry() {
  return <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="Select a country" message="Choose a market to manage its tax rules." /></div>;
}
