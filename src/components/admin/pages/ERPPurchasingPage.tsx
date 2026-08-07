import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input, Textarea, Select } from "@/components/ui/Field";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import type { ERPSupplierRow, ERPPurchaseOrderRow, ERPSupplierInvoiceRow, ERPSupplierPaymentRow, PurchaseOrderStatus } from "@/lib/types";
import { getSuppliers, createSupplier, updateSupplier, deleteSupplier, getPurchaseOrders, getSupplierInvoices, getSupplierPayments } from "@/lib/services/erpService";
import { Plus, Pencil, Trash2, Truck, FileText, DollarSign } from "lucide-react";

const PO_STATUSES: PurchaseOrderStatus[] = ["draft", "sent", "partially_received", "received", "cancelled", "closed"];

const STATUS_TONE: Record<string, "neutral" | "primary" | "warning" | "success" | "error"> = {
  draft: "neutral", sent: "primary", partially_received: "warning", received: "success", cancelled: "error", closed: "success",
  unpaid: "error", partial: "warning", paid: "success", overdue: "error", disputed: "warning",
};

interface SupplierForm {
  code: string; name: string; name_ar: string; contact_person: string; email: string;
  phone: string; city: string; payment_terms: string; tax_id: string; rating: number;
}
const emptySupplierForm: SupplierForm = { code: "", name: "", name_ar: "", contact_person: "", email: "", phone: "", city: "", payment_terms: "net30", tax_id: "", rating: 3 };

export default function ERPPurchasingPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const { notify } = useToast();
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [suppliers, setSuppliers] = useState<ERPSupplierRow[]>([]);
  const [pos, setPOs] = useState<ERPPurchaseOrderRow[]>([]);
  const [invoices, setInvoices] = useState<ERPSupplierInvoiceRow[]>([]);
  const [payments, setPayments] = useState<ERPSupplierPaymentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"suppliers" | "orders" | "invoices" | "payments">("suppliers");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ERPSupplierRow | null>(null);
  const [form, setForm] = useState<SupplierForm>(emptySupplierForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ERPSupplierRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [s, p, i, pay] = await Promise.all([getSuppliers(), getPurchaseOrders(), getSupplierInvoices(), getSupplierPayments()]);
    setSuppliers(s); setPOs(p); setInvoices(i); setPayments(pay);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  const openAdd = () => { setEditing(null); setForm(emptySupplierForm); setModalOpen(true); };

  const openEdit = (s: ERPSupplierRow) => {
    setEditing(s);
    setForm({ code: s.code, name: s.name, name_ar: s.name_ar ?? "", contact_person: s.contact_person ?? "", email: s.email ?? "", phone: s.phone ?? "", city: s.city ?? "", payment_terms: s.payment_terms, tax_id: s.tax_id ?? "", rating: s.rating });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.code.trim() || !form.name.trim()) { notify("Code and name are required", "error"); return; }
    setSaving(true);
    const payload = { code: form.code.trim(), name: form.name.trim(), name_ar: form.name_ar.trim() || null, contact_person: form.contact_person.trim() || null, email: form.email.trim() || null, phone: form.phone.trim() || null, city: form.city.trim() || null, payment_terms: form.payment_terms, tax_id: form.tax_id.trim() || null, rating: Math.max(1, Math.min(5, form.rating)) };
    let res;
    if (editing) {
      res = await supabase.from("erp_suppliers").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", editing.id).select().maybeSingle();
    } else {
      res = await supabase.from("erp_suppliers").insert(payload).select().maybeSingle();
    }
    setSaving(false);
    if (res.error) { notify(res.error.message, "error"); return; }
    notify("Supplier saved", "success");
    setModalOpen(false);
    void load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    await supabase.from("erp_suppliers").delete().eq("id", deleteTarget.id);
    setDeleting(false);
    notify("Supplier deleted", "success");
    setDeleteTarget(null);
    void load();
  };

  if (!isAdmin) return <ErrorState message="Access denied" />;

  const tabs = [
    { key: "suppliers" as const, label: "Suppliers", icon: Truck, count: suppliers.length },
    { key: "orders" as const, label: "Purchase Orders", icon: FileText, count: pos.length },
    { key: "invoices" as const, label: "Invoices", icon: FileText, count: invoices.length },
    { key: "payments" as const, label: "Payments", icon: DollarSign, count: payments.length },
  ];

  return (
    <div>
      <PageHeader
        title="Purchasing"
        description="Suppliers, purchase orders, supplier invoices, and payments."
        action={tab === "suppliers" ? <Button onClick={openAdd} size="sm"><Plus className="w-4 h-4" /> Add Supplier</Button> : undefined}
      />

      <div className="flex gap-2 mb-4 flex-wrap">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button key={t.key} onClick={() => setTab(t.key)} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium ${tab === t.key ? "bg-primary-600 text-white" : "bg-white border border-secondary-200 text-secondary-600"}`}>
              <Icon className="w-4 h-4" /> {t.label} <span className={`px-1.5 py-0.5 rounded text-xs ${tab === t.key ? "bg-white/20" : "bg-secondary-100"}`}>{t.count}</span>
            </button>
          );
        })}
      </div>

      {loading ? <div className="bg-white rounded-xl border border-secondary-200 p-4"><TableSkeleton rows={5} cols={4} /></div> : (
        <>
          {tab === "suppliers" && (suppliers.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No suppliers found" /></div> : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {suppliers.map((s) => (
                <div key={s.id} className="bg-white rounded-xl border border-secondary-200 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-accent-50 flex items-center justify-center shrink-0">
                        <Truck className="w-5 h-5 text-accent-600" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-secondary-900 truncate">{s.name}</p>
                        <p className="text-xs text-secondary-400 mt-0.5">{s.code}</p>
                      </div>
                    </div>
                    <div className="shrink-0 flex items-center gap-0.5">
                      <Button variant="ghost" size="sm" onClick={() => openEdit(s)}><Pencil className="w-3.5 h-3.5" /></Button>
                      <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(s)}><Trash2 className="w-3.5 h-3.5 text-error-500" /></Button>
                    </div>
                  </div>
                  <div className="mt-3 space-y-1 text-xs text-secondary-400">
                    {s.contact_person && <p>{s.contact_person}</p>}
                    {s.email && <p>{s.email}</p>}
                    {s.phone && <p>{s.phone}</p>}
                    {s.city && <p>{s.city}, {s.country}</p>}
                  </div>
                  <div className="mt-3 flex items-center justify-between">
                    <Badge tone="neutral">{s.payment_terms}</Badge>
                    <div className="flex items-center gap-1 text-sm">
                      <span className="text-warning-500">{"★".repeat(s.rating)}</span>
                      <span className="text-secondary-300">{"★".repeat(5 - s.rating)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ))}

          {tab === "orders" && (pos.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No purchase orders" /></div> : (
            <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-secondary-200 text-left text-xs text-secondary-400 uppercase">
                      <th className="px-4 py-3 font-semibold">PO Number</th>
                      <th className="px-4 py-3 font-semibold">Supplier</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Order Date</th>
                      <th className="px-4 py-3 font-semibold">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pos.map((p) => (
                      <tr key={p.id} className="border-b border-secondary-50 last:border-0 hover:bg-secondary-50">
                        <td className="px-4 py-3 font-medium text-secondary-700">{p.po_number}</td>
                        <td className="px-4 py-3 text-secondary-600">{(p as unknown as { supplier?: { name?: string } }).supplier?.name ?? "—"}</td>
                        <td className="px-4 py-3"><Badge tone={STATUS_TONE[p.status] ?? "neutral"}>{p.status.replace(/_/g, " ")}</Badge></td>
                        <td className="px-4 py-3 text-secondary-400">{new Date(p.order_date).toLocaleDateString()}</td>
                        <td className="px-4 py-3 font-semibold">EGP {Number(p.total).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}

          {tab === "invoices" && (invoices.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No supplier invoices" /></div> : (
            <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-secondary-200 text-left text-xs text-secondary-400 uppercase">
                      <th className="px-4 py-3 font-semibold">Invoice #</th>
                      <th className="px-4 py-3 font-semibold">Supplier</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Due Date</th>
                      <th className="px-4 py-3 font-semibold">Total</th>
                      <th className="px-4 py-3 font-semibold">Paid</th>
                    </tr>
                  </thead>
                  <tbody>
                    {invoices.map((inv) => (
                      <tr key={inv.id} className="border-b border-secondary-50 last:border-0 hover:bg-secondary-50">
                        <td className="px-4 py-3 font-medium text-secondary-700">{inv.invoice_number}</td>
                        <td className="px-4 py-3 text-secondary-600">{(inv as unknown as { supplier?: { name?: string } }).supplier?.name ?? "—"}</td>
                        <td className="px-4 py-3"><Badge tone={STATUS_TONE[inv.status] ?? "neutral"}>{inv.status}</Badge></td>
                        <td className="px-4 py-3 text-secondary-400">{inv.due_date ? new Date(inv.due_date).toLocaleDateString() : "—"}</td>
                        <td className="px-4 py-3 font-semibold">EGP {Number(inv.total).toLocaleString()}</td>
                        <td className="px-4 py-3 text-secondary-600">EGP {Number(inv.amount_paid).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}

          {tab === "payments" && (payments.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No supplier payments" /></div> : (
            <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-secondary-200 text-left text-xs text-secondary-400 uppercase">
                      <th className="px-4 py-3 font-semibold">Payment #</th>
                      <th className="px-4 py-3 font-semibold">Amount</th>
                      <th className="px-4 py-3 font-semibold">Method</th>
                      <th className="px-4 py-3 font-semibold">Date</th>
                      <th className="px-4 py-3 font-semibold">Reference</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payments.map((p) => (
                      <tr key={p.id} className="border-b border-secondary-50 last:border-0 hover:bg-secondary-50">
                        <td className="px-4 py-3 font-medium text-secondary-700">{p.payment_number}</td>
                        <td className="px-4 py-3 font-semibold">EGP {Number(p.amount).toLocaleString()}</td>
                        <td className="px-4 py-3"><Badge tone="neutral">{p.payment_method.replace(/_/g, " ")}</Badge></td>
                        <td className="px-4 py-3 text-secondary-400">{new Date(p.payment_date).toLocaleDateString()}</td>
                        <td className="px-4 py-3 text-secondary-400">{p.reference ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </>
      )}

      <Modal open={modalOpen} title={editing ? "Edit Supplier" : "Add Supplier"} onClose={() => setModalOpen(false)} size="md"
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button onClick={save} loading={saving}>Save</Button></>}>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Code" required><Input value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))} /></Field>
            <Field label="Name" required><Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></Field>
          </div>
          <Field label="Name (Arabic)"><Input value={form.name_ar} onChange={(e) => setForm((f) => ({ ...f, name_ar: e.target.value }))} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Contact Person"><Input value={form.contact_person} onChange={(e) => setForm((f) => ({ ...f, contact_person: e.target.value }))} /></Field>
            <Field label="Phone"><Input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Email"><Input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} /></Field>
            <Field label="City"><Input value={form.city} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))} /></Field>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <Field label="Payment Terms">
              <Select value={form.payment_terms} onChange={(e) => setForm((f) => ({ ...f, payment_terms: e.target.value }))}
                options={["net15", "net30", "net60", "cod", "prepaid"].map((t) => ({ value: t, label: t.toUpperCase() }))} />
            </Field>
            <Field label="Tax ID"><Input value={form.tax_id} onChange={(e) => setForm((f) => ({ ...f, tax_id: e.target.value }))} /></Field>
            <Field label="Rating (1-5)"><Input type="number" min={1} max={5} value={form.rating} onChange={(e) => setForm((f) => ({ ...f, rating: Number(e.target.value) }))} /></Field>
          </div>
        </div>
      </Modal>

      <Modal open={!!deleteTarget} title="Delete Supplier" onClose={() => setDeleteTarget(null)} size="sm"
        footer={<><Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button><Button variant="danger" onClick={confirmDelete} loading={deleting}>Delete</Button></>}>
        <p className="text-sm text-secondary-600">Delete supplier <span className="font-semibold">{deleteTarget?.name}</span>?</p>
      </Modal>
    </div>
  );
}
