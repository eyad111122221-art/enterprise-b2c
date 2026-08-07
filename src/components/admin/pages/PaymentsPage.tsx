import { useState } from "react";
import { useCountry } from "@/context/CountryContext";
import { useCrud } from "@/lib/useCrud";
import type { PaymentMethod } from "@/lib/types";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Input, Field, Select, Toggle } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { PageHeader, EmptyState, TableSkeleton } from "@/components/ui/states";
import { Plus, Pencil, Trash2, CreditCard, Wallet, Banknote, Clock } from "lucide-react";

const TYPES = ["online", "cod", "wallet", "installment"] as const;

const typeIcon: Record<string, React.ComponentType<{ className?: string }>> = {
  online: CreditCard,
  cod: Banknote,
  wallet: Wallet,
  installment: Clock,
};

export default function PaymentsPage() {
  const { activeCountry } = useCountry();
  const { rows, loading, create, update, remove } = useCrud<PaymentMethod>({
    table: "payment_methods",
    filter: { column: "country_id", value: activeCountry?.id ?? null },
    order: { column: "display_order" },
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PaymentMethod | null>(null);
  const [form, setForm] = useState<Partial<PaymentMethod>>({});
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  if (!activeCountry) return <div><PageHeader title="Payment Methods" /><div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="Select a country" message="Choose a market to manage payments." /></div></div>;

  const openCreate = () => {
    setEditing(null);
    setForm({ type: "online", supports_refunds: true, processing_fee_percent: 0, is_active: true, display_order: rows.length + 1 });
    setModalOpen(true);
  };
  const openEdit = (p: PaymentMethod) => {
    setEditing(p);
    setForm(p);
    setModalOpen(true);
  };

  const save = async () => {
    setSaving(true);
    const payload = {
      country_id: activeCountry.id,
      name: form.name,
      code: form.code || null,
      type: form.type ?? "online",
      provider: form.provider || null,
      supports_refunds: form.supports_refunds ?? true,
      processing_fee_percent: form.processing_fee_percent ?? 0,
      is_active: form.is_active ?? true,
      display_order: form.display_order ?? 0,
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
      <PageHeader title="Payment Methods" description={`${activeCountry.name} — gateways, COD, wallets, and installments.`} action={<Button onClick={openCreate}><Plus className="w-4 h-4" /> Add method</Button>} />
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton h-36 rounded-xl" />)}</div>
      ) : rows.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No payment methods" message={`Add payment options for ${activeCountry.name}.`} action={<Button onClick={openCreate}><Plus className="w-4 h-4" /> Add method</Button>} /></div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {rows.map((p) => {
            const Icon = typeIcon[p.type] ?? CreditCard;
            return (
              <div key={p.id} className="bg-white rounded-xl border border-secondary-200 p-5 hover:shadow-card transition-all">
                <div className="flex items-start justify-between">
                  <div className="w-11 h-11 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center"><Icon className="w-5 h-5" /></div>
                  <Badge tone={p.is_active ? "success" : "neutral"} dot>{p.is_active ? "Active" : "Inactive"}</Badge>
                </div>
                <p className="font-700 text-secondary-900 mt-3">{p.name}</p>
                <p className="text-xs text-secondary-400 font-mono mt-0.5">{p.code ?? "—"}{p.provider ? ` · ${p.provider}` : ""}</p>
                <div className="flex flex-wrap gap-1.5 mt-3">
                  <Badge tone="primary" className="capitalize">{p.type}</Badge>
                  {p.supports_refunds && <Badge tone="success">Refunds</Badge>}
                  {p.processing_fee_percent > 0 && <Badge tone="accent">{p.processing_fee_percent}% fee</Badge>}
                </div>
                <div className="flex items-center gap-2 mt-4 pt-4 border-t border-secondary-100">
                  <div className="flex-1" />
                  <button onClick={() => openEdit(p)} className="p-2 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50"><Pencil className="w-4 h-4" /></button>
                  <button onClick={() => setDeleteId(p.id)} className="p-2 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} title={editing ? "Edit payment method" : "Add payment method"} onClose={() => setModalOpen(false)} footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button onClick={save} loading={saving} disabled={!form.name}>{editing ? "Save changes" : "Create"}</Button></>}>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Name" required><Input value={form.name ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Visa/Mastercard (Paymob)" /></Field>
          <Field label="Code"><Input value={form.code ?? ""} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="paymob_cards" /></Field>
          <Field label="Type"><Select value={form.type ?? "online"} onChange={(e) => setForm({ ...form, type: e.target.value as PaymentMethod["type"] })} options={TYPES.map((t) => ({ value: t, label: t }))} /></Field>
          <Field label="Provider"><Input value={form.provider ?? ""} onChange={(e) => setForm({ ...form, provider: e.target.value })} placeholder="paymob" /></Field>
          <Field label="Processing fee (%)" hint="Charged to merchants"><Input type="number" step="0.01" min={0} max={100} value={form.processing_fee_percent ?? 0} onChange={(e) => setForm({ ...form, processing_fee_percent: Number(e.target.value) })} /></Field>
          <Field label="Display order"><Input type="number" value={form.display_order ?? 0} onChange={(e) => setForm({ ...form, display_order: Number(e.target.value) })} /></Field>
          <div className="flex items-center justify-between bg-secondary-50 rounded-lg px-4 py-3"><p className="text-sm font-600 text-secondary-700">Supports refunds</p><Toggle checked={form.supports_refunds ?? true} onChange={(v) => setForm({ ...form, supports_refunds: v })} /></div>
          <div className="flex items-center justify-between bg-secondary-50 rounded-lg px-4 py-3"><p className="text-sm font-600 text-secondary-700">Active</p><Toggle checked={form.is_active ?? true} onChange={(v) => setForm({ ...form, is_active: v })} /></div>
        </div>
      </Modal>

      <ConfirmDialog open={!!deleteId} title="Delete payment method?" message="This cannot be undone." destructive confirmLabel="Delete" loading={deleting} onConfirm={confirmDelete} onCancel={() => setDeleteId(null)} />
    </div>
  );
}
