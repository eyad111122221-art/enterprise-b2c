import { useState } from "react";
import { useCountry } from "@/context/CountryContext";
import { useCrud } from "@/lib/useCrud";
import type { BusinessRule, BusinessRuleValueType } from "@/lib/types";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Input, Field, Select, Textarea, Toggle } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { PageHeader, EmptyState, TableSkeleton } from "@/components/ui/states";
import { Plus, Pencil, Trash2 } from "lucide-react";

const VALUE_TYPES: BusinessRuleValueType[] = ["string", "number", "boolean", "json"];

export default function BusinessRulesPage() {
  const { activeCountry } = useCountry();
  const { rows, loading, create, update, remove } = useCrud<BusinessRule>({
    table: "business_rules",
    filter: { column: "country_id", value: activeCountry?.id ?? null },
    order: { column: "key" },
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BusinessRule | null>(null);
  const [form, setForm] = useState<Partial<BusinessRule>>({});
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  if (!activeCountry) return <div><PageHeader title="Business Rules" /><div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="Select a country" message="Choose a market to manage business rules." /></div></div>;

  const openCreate = () => {
    setEditing(null);
    setForm({ value_type: "string", is_active: true });
    setModalOpen(true);
  };
  const openEdit = (r: BusinessRule) => {
    setEditing(r);
    setForm(r);
    setModalOpen(true);
  };

  const save = async () => {
    setSaving(true);
    const payload = {
      country_id: activeCountry.id,
      key: form.key,
      value: form.value ?? "",
      value_type: form.value_type ?? "string",
      description: form.description || null,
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

  const renderValue = (r: BusinessRule) => {
    if (r.value_type === "boolean") return <Badge tone={r.value === "true" ? "success" : "neutral"} dot>{r.value === "true" ? "True" : "False"}</Badge>;
    if (r.value_type === "json") return <code className="text-xs text-secondary-500 font-mono break-all">{r.value}</code>;
    return <span className="font-mono text-sm text-secondary-700">{r.value}</span>;
  };

  return (
    <div>
      <PageHeader title="Business Rules" description={`${activeCountry.name} — flexible market behavior settings. Tune without code changes.`} action={<Button onClick={openCreate}><Plus className="w-4 h-4" /> Add rule</Button>} />
      <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
        {loading ? <div className="p-4"><TableSkeleton cols={4} /></div> : rows.length === 0 ? (
          <EmptyState title="No business rules" message={`Add market behavior rules for ${activeCountry.name}.`} action={<Button onClick={openCreate}><Plus className="w-4 h-4" /> Add rule</Button>} />
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-200 bg-secondary-50/60 text-left">
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Key</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Value</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Type</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Description</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Status</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.id} className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50">
                    <td className="px-4 py-3 font-700 text-secondary-900 font-mono text-xs">{r.key}</td>
                    <td className="px-4 py-3">{renderValue(r)}</td>
                    <td className="px-4 py-3"><Badge tone="neutral">{r.value_type}</Badge></td>
                    <td className="px-4 py-3 text-secondary-500 max-w-xs truncate">{r.description ?? "—"}</td>
                    <td className="px-4 py-3"><Badge tone={r.is_active ? "success" : "neutral"} dot>{r.is_active ? "Active" : "Inactive"}</Badge></td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => openEdit(r)} className="p-1.5 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50"><Pencil className="w-4 h-4" /></button>
                        <button onClick={() => setDeleteId(r.id)} className="p-1.5 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={modalOpen} title={editing ? "Edit business rule" : "Add business rule"} onClose={() => setModalOpen(false)} footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button onClick={save} loading={saving} disabled={!form.key || form.value === undefined}><Plus className="hidden" />{editing ? "Save changes" : "Create"}</Button></>}>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Key" required hint="Unique identifier, e.g. min_order_value"><Input value={form.key ?? ""} onChange={(e) => setForm({ ...form, key: e.target.value })} placeholder="min_order_value" disabled={!!editing} /></Field>
          <Field label="Type"><Select value={form.value_type ?? "string"} onChange={(e) => setForm({ ...form, value_type: e.target.value as BusinessRuleValueType })} options={VALUE_TYPES.map((t) => ({ value: t, label: t }))} /></Field>
          <div className="col-span-2">
            <Field label="Value" required hint={form.value_type === "boolean" ? "Use 'true' or 'false'" : form.value_type === "json" ? "Valid JSON string" : "The value as text"}>
              {form.value_type === "json" ? (
                <Textarea value={form.value ?? ""} onChange={(e) => setForm({ ...form, value: e.target.value })} rows={4} placeholder='{"key": "value"}' />
              ) : form.value_type === "boolean" ? (
                <Select value={form.value ?? "false"} onChange={(e) => setForm({ ...form, value: e.target.value })} options={[{ value: "true", label: "True" }, { value: "false", label: "False" }]} />
              ) : (
                <Input value={form.value ?? ""} onChange={(e) => setForm({ ...form, value: e.target.value })} placeholder="50.00" />
              )}
            </Field>
          </div>
          <div className="col-span-2"><Field label="Description"><Textarea value={form.description ?? ""} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} placeholder="Minimum order subtotal in EGP" /></Field></div>
          <div className="col-span-2 flex items-center justify-between bg-secondary-50 rounded-lg px-4 py-3"><p className="text-sm font-600 text-secondary-700">Active</p><Toggle checked={form.is_active ?? true} onChange={(v) => setForm({ ...form, is_active: v })} /></div>
        </div>
      </Modal>

      <ConfirmDialog open={!!deleteId} title="Delete business rule?" message="This cannot be undone." destructive confirmLabel="Delete" loading={deleting} onConfirm={confirmDelete} onCancel={() => setDeleteId(null)} />
    </div>
  );
}
