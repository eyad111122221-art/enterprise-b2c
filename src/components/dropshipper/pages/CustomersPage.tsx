import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { useToast } from "@/components/ui/Toast";
import type { DropshipperCustomer, DropshipperOrder } from "@/lib/types";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Input, Field, Textarea } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { PageHeader, EmptyState, TableSkeleton } from "@/components/ui/states";
import { UserPlus, Edit2, Trash2, Eye } from "lucide-react";

export default function CustomersPage() {
  const { profile, dropshipperEmployee } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();
  const dropshipperId = profile?.account_type === "dropshipper" ? profile.id : dropshipperEmployee?.dropshipper_id;

  const [rows, setRows] = useState<DropshipperCustomer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DropshipperCustomer | null>(null);
  const [form, setForm] = useState<Partial<DropshipperCustomer>>({});
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DropshipperCustomer | null>(null);
  const [viewOrders, setViewOrders] = useState<DropshipperCustomer | null>(null);
  const [orders, setOrders] = useState<DropshipperOrder[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  const load = useCallback(async () => {
    if (!dropshipperId) return;
    setLoading(true);
    const { data } = await supabase.from("dropshipper_customers").select("*").eq("dropshipper_id", dropshipperId).order("created_at", { ascending: false });
    setRows((data as DropshipperCustomer[]) ?? []);
    setLoading(false);
  }, [dropshipperId]);

  useEffect(() => { load(); }, [load]);

  const filtered = rows.filter((r) =>
    r.name.toLowerCase().includes(search.toLowerCase()) ||
    (r.email ?? "").toLowerCase().includes(search.toLowerCase())
  );

  const fmt = (v: number) => new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US").format(v);

  const openAdd = () => { setEditing(null); setForm({}); setModalOpen(true); };
  const openEdit = (c: DropshipperCustomer) => { setEditing(c); setForm(c); setModalOpen(true); };

  const save = async () => {
    if (!dropshipperId || !form.name?.trim()) return;
    setSaving(true);
    if (editing) {
      const { error } = await supabase.from("dropshipper_customers").update({
        name: form.name, email: form.email, phone: form.phone, address: form.address, notes: form.notes,
      }).eq("id", editing.id);
      if (error) notify(error.message, "error"); else { notify(t("common.save")); setModalOpen(false); await load(); }
    } else {
      const { error } = await supabase.from("dropshipper_customers").insert({
        dropshipper_id: dropshipperId, name: form.name, email: form.email, phone: form.phone, address: form.address, notes: form.notes,
      });
      if (error) notify(error.message, "error"); else { notify(t("dropshipper.addCustomer")); setModalOpen(false); await load(); }
    }
    setSaving(false);
  };

  const remove = async () => {
    if (!deleteTarget) return;
    const { error } = await supabase.from("dropshipper_customers").delete().eq("id", deleteTarget.id);
    if (error) notify(error.message, "error"); else { notify(t("common.deleted"), "success"); await load(); }
    setDeleteTarget(null);
  };

  const viewCustomerOrders = async (c: DropshipperCustomer) => {
    setViewOrders(c);
    setOrdersLoading(true);
    const { data } = await supabase.from("dropshipper_orders").select("*").eq("customer_id", c.id).order("created_at", { ascending: false });
    setOrders((data as DropshipperOrder[]) ?? []);
    setOrdersLoading(false);
  };

  return (
    <div>
      <PageHeader title={t("dropshipper.customers")} description={t("dropshipper.customersSub")} action={<Button size="sm" onClick={openAdd}><UserPlus className="w-4 h-4" /> {t("dropshipper.addCustomer")}</Button>} />

      <div className="mb-4">
        <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("dropshipper.customerName")} />
      </div>

      <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
        {loading ? <div className="p-4"><TableSkeleton cols={5} /></div> : filtered.length === 0 ? (
          <EmptyState title={t("dropshipper.noCustomers")} />
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-secondary-200 bg-secondary-50/60 text-left">
                <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("dropshipper.customerName")}</th>
                <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("dropshipper.customerEmail")}</th>
                <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("dropshipper.customerPhone")}</th>
                <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("dropshipper.totalOrders")}</th>
                <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("dropshipper.totalSpent")}</th>
                <th className="px-4 py-3"></th>
              </tr></thead>
              <tbody>{filtered.map((c) => (
                <tr key={c.id} className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50">
                  <td className="px-4 py-3 font-600 text-secondary-900">{c.name}</td>
                  <td className="px-4 py-3 text-secondary-600">{c.email ?? "—"}</td>
                  <td className="px-4 py-3 text-secondary-600">{c.phone ?? "—"}</td>
                  <td className="px-4 py-3"><Badge tone="primary">{c.total_orders}</Badge></td>
                  <td className="px-4 py-3 font-700 text-secondary-900">{fmt(c.total_spent)}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      <button onClick={() => viewCustomerOrders(c)} className="p-1.5 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50"><Eye className="w-4 h-4" /></button>
                      <button onClick={() => openEdit(c)} className="p-1.5 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50"><Edit2 className="w-4 h-4" /></button>
                      <button onClick={() => setDeleteTarget(c)} className="p-1.5 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit modal */}
      <Modal open={modalOpen} title={editing ? t("dropshipper.editCustomer") : t("dropshipper.addCustomer")} onClose={() => setModalOpen(false)}
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>{t("common.cancel")}</Button><Button onClick={save} loading={saving}>{t("common.save")}</Button></>}>
        <div className="space-y-4">
          <Field label={t("dropshipper.customerName")}><Input value={form.name ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} /></Field>
          <Field label={t("dropshipper.customerEmail")}><Input type="email" value={form.email ?? ""} onChange={(e) => setForm({ ...form, email: e.target.value })} /></Field>
          <Field label={t("dropshipper.customerPhone")}><Input value={form.phone ?? ""} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
          <Field label={t("dropshipper.customerAddress")}><Input value={form.address ?? ""} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field>
          <Field label={t("dropshipper.customerNotes")}><Textarea value={form.notes ?? ""} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} /></Field>
        </div>
      </Modal>

      {/* View orders modal */}
      <Modal open={!!viewOrders} title={`${t("dropshipper.viewOrders")} — ${viewOrders?.name ?? ""}`} onClose={() => setViewOrders(null)} size="lg">
        {ordersLoading ? <div className="p-4"><TableSkeleton cols={3} /></div> : orders.length === 0 ? (
          <EmptyState title={t("dropshipper.noOrders")} />
        ) : (
          <div className="space-y-2">
            {orders.map((o) => (
              <div key={o.id} className="flex items-center justify-between p-3 rounded-lg border border-secondary-100">
                <div><p className="font-600 text-secondary-900 text-sm">{o.order_number}</p><p className="text-xs text-secondary-400">{new Date(o.created_at).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US")}</p></div>
                <div className="text-right"><Badge tone="primary">{t(`dropshipper.${o.status}`)}</Badge><p className="font-700 text-secondary-900 text-sm mt-1">{fmt(o.total)}</p></div>
              </div>
            ))}
          </div>
        )}
      </Modal>

      <ConfirmDialog open={!!deleteTarget} title={t("common.delete")} message={`${t("common.delete")} ${deleteTarget?.name}?`} confirmLabel={t("common.delete")} destructive onConfirm={remove} onCancel={() => setDeleteTarget(null)} />
    </div>
  );
}
