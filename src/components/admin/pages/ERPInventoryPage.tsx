import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input, Select } from "@/components/ui/Field";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import type { ERPWarehouseRow, ERPStockLevelRow } from "@/lib/types";
import { getWarehouses, createWarehouse, updateWarehouse, deleteWarehouse, getStockLevels } from "@/lib/services/erpService";
import { Plus, Pencil, Trash2, Boxes, AlertTriangle } from "lucide-react";

interface FormState {
  code: string; name: string; name_ar: string; address: string; city: string; phone: string;
}
const emptyForm: FormState = { code: "", name: "", name_ar: "", address: "", city: "", phone: "" };

export default function ERPInventoryPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const { notify } = useToast();
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [warehouses, setWarehouses] = useState<ERPWarehouseRow[]>([]);
  const [stock, setStock] = useState<ERPStockLevelRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ERPWarehouseRow | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ERPWarehouseRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [tab, setTab] = useState<"warehouses" | "stock">("warehouses");
  const [whFilter, setWhFilter] = useState<string>("all");

  const load = useCallback(async () => {
    setLoading(true);
    const [whData, stockData] = await Promise.all([getWarehouses(), getStockLevels()]);
    setWarehouses(whData);
    setStock(stockData);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  const openAdd = () => { setEditing(null); setForm(emptyForm); setModalOpen(true); };

  const openEdit = (w: ERPWarehouseRow) => {
    setEditing(w);
    setForm({ code: w.code, name: w.name, name_ar: w.name_ar ?? "", address: w.address ?? "", city: w.city ?? "", phone: w.phone ?? "" });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.code.trim() || !form.name.trim()) { notify("Code and name are required", "error"); return; }
    setSaving(true);
    const payload = { code: form.code.trim(), name: form.name.trim(), name_ar: form.name_ar.trim() || null, address: form.address.trim() || null, city: form.city.trim() || null, phone: form.phone.trim() || null };
    let res;
    if (editing) {
      res = await supabase.from("erp_warehouses").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", editing.id).select().maybeSingle();
    } else {
      res = await supabase.from("erp_warehouses").insert(payload).select().maybeSingle();
    }
    setSaving(false);
    if (res.error) { notify(res.error.message, "error"); return; }
    notify("Warehouse saved", "success");
    setModalOpen(false);
    void load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    await supabase.from("erp_warehouses").delete().eq("id", deleteTarget.id);
    setDeleting(false);
    notify("Warehouse deleted", "success");
    setDeleteTarget(null);
    void load();
  };

  if (!isAdmin) return <ErrorState message="Access denied" />;

  const filteredStock = whFilter === "all" ? stock : stock.filter((s) => s.warehouse_id === whFilter);
  const lowStock = stock.filter((s) => Number(s.quantity) <= Number(s.low_stock_threshold) && Number(s.low_stock_threshold) > 0);

  return (
    <div>
      <PageHeader
        title="Inventory & Warehouses"
        description="Manage warehouses, stock levels, batch tracking, and low-stock alerts."
        action={tab === "warehouses" ? <Button onClick={openAdd} size="sm"><Plus className="w-4 h-4" /> Add Warehouse</Button> : undefined}
      />

      <div className="flex gap-2 mb-4">
        <button onClick={() => setTab("warehouses")} className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === "warehouses" ? "bg-primary-600 text-white" : "bg-white border border-secondary-200 text-secondary-600"}`}>Warehouses</button>
        <button onClick={() => setTab("stock")} className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === "stock" ? "bg-primary-600 text-white" : "bg-white border border-secondary-200 text-secondary-600"}`}>Stock Levels</button>
      </div>

      {tab === "warehouses" && (
        loading ? <div className="bg-white rounded-xl border border-secondary-200 p-4"><TableSkeleton rows={4} cols={3} /></div> :
        warehouses.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No warehouses found" message="Add a warehouse to get started." /></div> : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {warehouses.map((w) => (
              <div key={w.id} className="bg-white rounded-xl border border-secondary-200 p-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-10 h-10 rounded-lg bg-primary-50 flex items-center justify-center shrink-0">
                      <Boxes className="w-5 h-5 text-primary-600" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-secondary-900 truncate">{w.name}</p>
                      <p className="text-xs text-secondary-400 mt-0.5">{w.code}</p>
                    </div>
                  </div>
                  <div className="shrink-0 flex items-center gap-0.5">
                    <Button variant="ghost" size="sm" onClick={() => openEdit(w)}><Pencil className="w-3.5 h-3.5" /></Button>
                    <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(w)}><Trash2 className="w-3.5 h-3.5 text-error-500" /></Button>
                  </div>
                </div>
                <div className="mt-3 space-y-1 text-xs text-secondary-400">
                  {w.city && <p>{w.city}, {w.country}</p>}
                  {w.phone && <p>{w.phone}</p>}
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {tab === "stock" && (
        <>
          <div className="mb-4 flex items-center gap-3">
            <Select value={whFilter} onChange={(e) => setWhFilter(e.target.value)} className="max-w-xs"
              options={[{ value: "all", label: "All Warehouses" }, ...warehouses.map((w) => ({ value: w.id, label: w.name }))]} />
            {lowStock.length > 0 && (
              <div className="flex items-center gap-2 text-sm text-error-600">
                <AlertTriangle className="w-4 h-4" />
                {lowStock.length} low stock items
              </div>
            )}
          </div>
          {loading ? <div className="bg-white rounded-xl border border-secondary-200 p-4"><TableSkeleton rows={6} cols={5} /></div> :
           filteredStock.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No stock found" /></div> : (
            <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-secondary-200 text-left text-xs text-secondary-400 uppercase">
                      <th className="px-4 py-3 font-semibold">Product</th>
                      <th className="px-4 py-3 font-semibold">Warehouse</th>
                      <th className="px-4 py-3 font-semibold">Quantity</th>
                      <th className="px-4 py-3 font-semibold">Reserved</th>
                      <th className="px-4 py-3 font-semibold">Available</th>
                      <th className="px-4 py-3 font-semibold">Batch</th>
                      <th className="px-4 py-3 font-semibold">Expires</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredStock.map((s) => {
                      const available = Number(s.quantity) - Number(s.reserved_quantity);
                      const isLow = Number(s.quantity) <= Number(s.low_stock_threshold) && Number(s.low_stock_threshold) > 0;
                      return (
                        <tr key={s.id} className="border-b border-secondary-50 last:border-0 hover:bg-secondary-50">
                          <td className="px-4 py-3 font-medium text-secondary-700 truncate max-w-[180px]">{(s as unknown as { product?: { name?: string } }).product?.name ?? s.product_id.slice(0, 8)}</td>
                          <td className="px-4 py-3 text-secondary-600">{(s as unknown as { warehouse?: { name?: string } }).warehouse?.name ?? "—"}</td>
                          <td className="px-4 py-3 font-semibold">{Number(s.quantity)}</td>
                          <td className="px-4 py-3 text-secondary-400">{Number(s.reserved_quantity)}</td>
                          <td className="px-4 py-3 font-semibold text-primary-600">{available}</td>
                          <td className="px-4 py-3 text-secondary-400">{s.batch_number ?? "—"}</td>
                          <td className="px-4 py-3 text-secondary-400">{s.expiration_date ? new Date(s.expiration_date).toLocaleDateString() : "—"}</td>
                          <td className="px-4 py-3"><Badge tone={isLow ? "error" : available > 0 ? "success" : "warning"}>{isLow ? "Low Stock" : available > 0 ? "In Stock" : "Out"}</Badge></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      <Modal open={modalOpen} title={editing ? "Edit Warehouse" : "Add Warehouse"} onClose={() => setModalOpen(false)} size="md"
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button onClick={save} loading={saving}>Save</Button></>}>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Code" required><Input value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))} /></Field>
            <Field label="Name" required><Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></Field>
          </div>
          <Field label="Name (Arabic)"><Input value={form.name_ar} onChange={(e) => setForm((f) => ({ ...f, name_ar: e.target.value }))} /></Field>
          <Field label="Address"><Input value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="City"><Input value={form.city} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))} /></Field>
            <Field label="Phone"><Input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} /></Field>
          </div>
        </div>
      </Modal>

      <Modal open={!!deleteTarget} title="Delete Warehouse" onClose={() => setDeleteTarget(null)} size="sm"
        footer={<><Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button><Button variant="danger" onClick={confirmDelete} loading={deleting}>Delete</Button></>}>
        <p className="text-sm text-secondary-600">Delete warehouse <span className="font-semibold">{deleteTarget?.name}</span>?</p>
      </Modal>
    </div>
  );
}
