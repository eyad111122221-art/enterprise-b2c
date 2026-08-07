import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useCrud } from "@/lib/useCrud";
import type { Currency } from "@/lib/types";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Input, Field, Toggle } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { PageHeader, EmptyState, TableSkeleton } from "@/components/ui/states";
import { Plus, Pencil, Trash2, Coins } from "lucide-react";

export default function CurrenciesPage() {
  const { rows, loading, reload } = useCrud<Currency>({ table: "currencies", order: { column: "code" } });
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Currency | null>(null);
  const [form, setForm] = useState<Partial<Currency>>({});
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setForm({ decimal_places: 2, exchange_rate_to_usd: 1, is_active: true });
    setModalOpen(true);
  };
  const openEdit = (c: Currency) => {
    setEditing(c);
    setForm(c);
    setModalOpen(true);
  };

  const save = async () => {
    setSaving(true);
    const payload = {
      code: form.code?.toUpperCase(),
      name: form.name,
      symbol: form.symbol,
      symbol_native: form.symbol_native || null,
      decimal_places: form.decimal_places ?? 2,
      exchange_rate_to_usd: form.exchange_rate_to_usd ?? 1,
      is_active: form.is_active ?? true,
    };
    if (editing) await supabase.from("currencies").update(payload).eq("id", editing.id);
    else await supabase.from("currencies").insert(payload);
    setSaving(false);
    setModalOpen(false);
    await reload();
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    setDeleting(true);
    await supabase.from("currencies").delete().eq("id", deleteId);
    setDeleting(false);
    setDeleteId(null);
    await reload();
  };

  return (
    <div>
      <PageHeader
        title="Currencies"
        description="Currencies available across all markets. Each country selects its default from this list."
        action={<Button onClick={openCreate}><Plus className="w-4 h-4" /> Add currency</Button>}
      />
      <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
        {loading ? (
          <div className="p-4"><TableSkeleton /></div>
        ) : rows.length === 0 ? (
          <EmptyState title="No currencies" message="Add a currency to assign it to countries." />
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-200 bg-secondary-50/60 text-left">
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs tracking-wide">Code</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs tracking-wide">Name</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs tracking-wide">Symbol</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs tracking-wide">Decimals</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs tracking-wide">Rate / USD</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs tracking-wide">Status</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr key={c.id} className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50 transition-colors">
                    <td className="px-4 py-3 font-700 text-secondary-900">{c.code}</td>
                    <td className="px-4 py-3 text-secondary-700">{c.name}</td>
                    <td className="px-4 py-3 text-secondary-700">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="font-600">{c.symbol}</span>
                        {c.symbol_native && <span className="text-secondary-400" dir="rtl">{c.symbol_native}</span>}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-secondary-500">{c.decimal_places}</td>
                    <td className="px-4 py-3 text-secondary-500 font-mono text-xs">{c.exchange_rate_to_usd}</td>
                    <td className="px-4 py-3">
                      <Badge tone={c.is_active ? "success" : "neutral"} dot>{c.is_active ? "Active" : "Inactive"}</Badge>
                    </td>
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

      <Modal
        open={modalOpen}
        title={editing ? "Edit currency" : "Add currency"}
        description="ISO 4217 currency codes (e.g. EGP, SAR, AED)."
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={save} loading={saving} disabled={!form.code || !form.name || !form.symbol}>
              {editing ? "Save changes" : "Create"}
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-4">
          <Field label="Code" required hint="ISO 4217">
            <Input value={form.code ?? ""} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} placeholder="EGP" maxLength={4} disabled={!!editing} />
          </Field>
          <Field label="Name" required>
            <Input value={form.name ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Egyptian Pound" />
          </Field>
          <Field label="Symbol" required>
            <Input value={form.symbol ?? ""} onChange={(e) => setForm({ ...form, symbol: e.target.value })} placeholder="E£" />
          </Field>
          <Field label="Native symbol">
            <Input value={form.symbol_native ?? ""} onChange={(e) => setForm({ ...form, symbol_native: e.target.value })} placeholder="ج.م" dir="rtl" />
          </Field>
          <Field label="Decimal places">
            <Input type="number" min={0} max={4} value={form.decimal_places ?? 2} onChange={(e) => setForm({ ...form, decimal_places: Number(e.target.value) })} />
          </Field>
          <Field label="Exchange rate to USD">
            <Input type="number" step="0.00000001" value={form.exchange_rate_to_usd ?? 1} onChange={(e) => setForm({ ...form, exchange_rate_to_usd: Number(e.target.value) })} />
          </Field>
          <div className="col-span-2 flex items-center justify-between pt-2 bg-secondary-50 rounded-lg px-4 py-3">
            <p className="text-sm font-600 text-secondary-700">Active</p>
            <Toggle checked={form.is_active ?? true} onChange={(v) => setForm({ ...form, is_active: v })} />
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteId}
        title="Delete currency?"
        message="Countries using this currency will have their default cleared. This cannot be undone."
        destructive
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
