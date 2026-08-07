import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input, Select } from "@/components/ui/Field";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import type { MarketingCouponRow, CouponType, CouponDiscountType } from "@/lib/types";
import { getCoupons, createCoupon, updateCoupon, deleteCoupon } from "@/lib/services/marketingService";
import { Plus, Pencil, Trash2, Ticket } from "lucide-react";

const COUPON_TYPES: CouponType[] = ["campaign", "automatic", "referral", "loyalty"];
const DISCOUNT_TYPES: CouponDiscountType[] = ["percentage", "fixed", "free_shipping"];

interface CouponForm {
  code: string; name: string; name_ar: string; type: CouponType; discount_type: CouponDiscountType;
  discount_value: string; min_order: string; max_discount: string; usage_limit: string; per_user: string;
  starts_at: string; expires_at: string;
}
const emptyForm: CouponForm = { code: "", name: "", name_ar: "", type: "campaign", discount_type: "percentage", discount_value: "10", min_order: "0", max_discount: "0", usage_limit: "100", per_user: "1", starts_at: "", expires_at: "" };

export default function MarketingCouponsPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const { notify } = useToast();
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [coupons, setCoupons] = useState<MarketingCouponRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MarketingCouponRow | null>(null);
  const [form, setForm] = useState<CouponForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<MarketingCouponRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setCoupons(await getCoupons());
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  const generateCode = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    const code = Array.from({ length: 8 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
    setForm((f) => ({ ...f, code }));
  };

  const save = async () => {
    if (!form.code.trim() || !form.name.trim()) { notify("Code and name are required", "error"); return; }
    setSaving(true);
    const payload = {
      code: form.code.trim().toUpperCase(), name: form.name.trim(), name_ar: form.name_ar.trim() || null,
      type: form.type, discount_type: form.discount_type, discount_value: Number(form.discount_value) || 0,
      min_order_value: Number(form.min_order) || 0, max_discount: Number(form.max_discount) || 0,
      usage_limit: Number(form.usage_limit) || 0, per_user_limit: Number(form.per_user) || 1,
      starts_at: form.starts_at ? new Date(form.starts_at).toISOString() : null,
      expires_at: form.expires_at ? new Date(form.expires_at).toISOString() : null,
    };
    if (editing) await updateCoupon(editing.id, payload);
    else await createCoupon(payload);
    setSaving(false);
    notify("Coupon saved", "success");
    setModalOpen(false);
    void load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await deleteCoupon(deleteTarget.id);
    notify("Coupon deleted", "success");
    setDeleteTarget(null);
    void load();
  };

  if (!isAdmin) return <ErrorState message="Access denied" />;

  return (
    <div>
      <PageHeader title="Coupons & Promotions" description="Campaign, automatic, referral, and loyalty coupons with usage limits and expiration."
        action={<Button size="sm" onClick={() => { setEditing(null); setForm(emptyForm); setModalOpen(true); }}><Plus className="w-4 h-4" /> New Coupon</Button>} />

      {loading ? <div className="bg-white rounded-xl border border-secondary-200 p-4"><TableSkeleton rows={5} cols={5} /></div> :
       coupons.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No coupons found" /></div> : (
        <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-200 text-left text-xs text-secondary-400 uppercase">
                  <th className="px-4 py-3 font-semibold">Code</th>
                  <th className="px-4 py-3 font-semibold">Type</th>
                  <th className="px-4 py-3 font-semibold">Discount</th>
                  <th className="px-4 py-3 font-semibold">Usage</th>
                  <th className="px-4 py-3 font-semibold">Expires</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {coupons.map((c) => (
                  <tr key={c.id} className="border-b border-secondary-50 last:border-0 hover:bg-secondary-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Ticket className="w-4 h-4 text-primary-500" />
                        <span className="font-mono font-bold text-secondary-900">{c.code}</span>
                      </div>
                      <p className="text-xs text-secondary-400 mt-0.5">{c.name}</p>
                    </td>
                    <td className="px-4 py-3"><Badge tone="accent">{c.type}</Badge></td>
                    <td className="px-4 py-3 font-semibold">
                      {c.discount_type === "percentage" ? `${Number(c.discount_value)}%` : c.discount_type === "free_shipping" ? "Free Ship" : `EGP ${Number(c.discount_value)}`}
                    </td>
                    <td className="px-4 py-3 text-secondary-400">{c.usage_count}/{c.usage_limit || "∞"}</td>
                    <td className="px-4 py-3 text-secondary-400">{c.expires_at ? new Date(c.expires_at).toLocaleDateString() : "—"}</td>
                    <td className="px-4 py-3"><Badge tone={c.is_active ? "success" : "neutral"}>{c.is_active ? "Active" : "Inactive"}</Badge></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-0.5">
                        <Button variant="ghost" size="sm" onClick={() => {
                          setEditing(c);
                          setForm({ code: c.code, name: c.name, name_ar: c.name_ar ?? "", type: c.type, discount_type: c.discount_type, discount_value: String(c.discount_value), min_order: String(c.min_order_value), max_discount: String(c.max_discount), usage_limit: String(c.usage_limit), per_user: String(c.per_user_limit), starts_at: c.starts_at ? c.starts_at.slice(0, 16) : "", expires_at: c.expires_at ? c.expires_at.slice(0, 16) : "" });
                          setModalOpen(true);
                        }}><Pencil className="w-3.5 h-3.5" /></Button>
                        <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(c)}><Trash2 className="w-3.5 h-3.5 text-error-500" /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={modalOpen} title={editing ? "Edit Coupon" : "New Coupon"} onClose={() => setModalOpen(false)} size="md"
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button onClick={save} loading={saving}>Save</Button></>}>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Code" required>
              <div className="flex gap-2">
                <Input value={form.code} onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))} />
                <Button variant="outline" size="sm" onClick={generateCode}>Gen</Button>
              </div>
            </Field>
            <Field label="Name" required><Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></Field>
          </div>
          <Field label="Name (Arabic)"><Input value={form.name_ar} onChange={(e) => setForm((f) => ({ ...f, name_ar: e.target.value }))} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Type"><Select value={form.type} onChange={(e) => setForm((f) => ({ ...f, type: e.target.value as CouponType }))} options={COUPON_TYPES.map((t) => ({ value: t, label: t }))} /></Field>
            <Field label="Discount Type"><Select value={form.discount_type} onChange={(e) => setForm((f) => ({ ...f, discount_type: e.target.value as CouponDiscountType }))} options={DISCOUNT_TYPES.map((d) => ({ value: d, label: d.replace(/_/g, " ") }))} /></Field>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <Field label="Discount Value"><Input type="number" value={form.discount_value} onChange={(e) => setForm((f) => ({ ...f, discount_value: e.target.value }))} /></Field>
            <Field label="Min Order"><Input type="number" value={form.min_order} onChange={(e) => setForm((f) => ({ ...f, min_order: e.target.value }))} /></Field>
            <Field label="Max Discount"><Input type="number" value={form.max_discount} onChange={(e) => setForm((f) => ({ ...f, max_discount: e.target.value }))} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Usage Limit (0=unlimited)"><Input type="number" value={form.usage_limit} onChange={(e) => setForm((f) => ({ ...f, usage_limit: e.target.value }))} /></Field>
            <Field label="Per User Limit"><Input type="number" value={form.per_user} onChange={(e) => setForm((f) => ({ ...f, per_user: e.target.value }))} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Starts At"><Input type="datetime-local" value={form.starts_at} onChange={(e) => setForm((f) => ({ ...f, starts_at: e.target.value }))} /></Field>
            <Field label="Expires At"><Input type="datetime-local" value={form.expires_at} onChange={(e) => setForm((f) => ({ ...f, expires_at: e.target.value }))} /></Field>
          </div>
        </div>
      </Modal>

      <Modal open={!!deleteTarget} title="Delete Coupon" onClose={() => setDeleteTarget(null)} size="sm"
        footer={<><Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button><Button variant="danger" onClick={confirmDelete}>Delete</Button></>}>
        <p className="text-sm text-secondary-600">Delete coupon <span className="font-mono font-semibold">{deleteTarget?.code}</span>?</p>
      </Modal>
    </div>
  );
}
