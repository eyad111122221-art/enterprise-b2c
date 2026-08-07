import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { supabase } from "@/lib/supabase";
import type {
  MerchantOrder,
  MerchantOrderItem,
  OrderStatus,
  Profile,
  Product,
} from "@/lib/types";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Input, Field, Select, Textarea } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { Plus, Eye, Trash2, ShoppingCart, X } from "lucide-react";

const STATUS_VALUES: OrderStatus[] = [
  "pending",
  "confirmed",
  "processing",
  "shipped",
  "delivered",
  "cancelled",
];

const STATUS_TONE: Record<OrderStatus, "neutral" | "primary" | "success" | "warning" | "error" | "accent"> = {
  pending: "warning",
  confirmed: "primary",
  processing: "accent",
  shipped: "primary",
  delivered: "success",
  cancelled: "error",
};

interface OrderItemDraft {
  product_id: string;
  product_name: string;
  quantity: string;
  unit_price: string;
}

const emptyItem: OrderItemDraft = {
  product_id: "",
  product_name: "",
  quantity: "1",
  unit_price: "0",
};

interface OrderForm {
  factory_id: string;
  shipping_address: string;
  notes: string;
}

const emptyForm: OrderForm = {
  factory_id: "",
  shipping_address: "",
  notes: "",
};

export default function MerchantOrdersPage() {
  const { profile, merchantEmployee } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();

  const merchantId = profile?.account_type === "merchant" ? profile.id : merchantEmployee?.merchant_id;

  const [orders, setOrders] = useState<MerchantOrder[]>([]);
  const [factories, setFactories] = useState<Profile[]>([]);
  const [factoryProducts, setFactoryProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "all">("all");

  // Add modal
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState<OrderForm>(emptyForm);
  const [items, setItems] = useState<OrderItemDraft[]>([{ ...emptyItem }]);
  const [saving, setSaving] = useState(false);

  // View modal
  const [viewOrder, setViewOrder] = useState<MerchantOrder | null>(null);
  const [viewItems, setViewItems] = useState<MerchantOrderItem[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Cancel
  const [cancelTarget, setCancelTarget] = useState<MerchantOrder | null>(null);
  const [canceling, setCanceling] = useState(false);

  useEffect(() => {
    if (!merchantId) {
      setLoading(false);
      return;
    }
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [merchantId]);

  async function loadFactories() {
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("account_type", "factory")
      .eq("approval_status", "approved")
      .eq("is_active", true)
      .order("company_name", { ascending: true });
    setFactories((data as Profile[]) ?? []);
  }

  async function loadOrders() {
    setLoading(true);
    setError(null);
    const { data, error } = await supabase
      .from("merchant_orders")
      .select("*, factory:profiles!factory_id(*), currency:currencies(*), items:merchant_order_items(*)")
      .eq("merchant_id", merchantId)
      .order("created_at", { ascending: false });
    if (error) {
      setError(error.message);
    } else {
      setOrders((data as MerchantOrder[]) ?? []);
    }
    setLoading(false);
  }

  async function loadAll() {
    await Promise.all([loadOrders(), loadFactories()]);
  }

  // Load products when factory changes in the add modal
  useEffect(() => {
    if (!form.factory_id) {
      setFactoryProducts([]);
      return;
    }
    let active = true;
    (async () => {
      const { data } = await supabase
        .from("products")
        .select("*")
        .eq("factory_id", form.factory_id)
        .eq("status", "active")
        .order("name", { ascending: true });
      if (active) setFactoryProducts((data as Product[]) ?? []);
    })();
    return () => {
      active = false;
    };
  }, [form.factory_id]);

  const filtered = useMemo(() => {
    if (statusFilter === "all") return orders;
    return orders.filter((o) => o.status === statusFilter);
  }, [orders, statusFilter]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: orders.length };
    STATUS_VALUES.forEach((s) => (counts[s] = orders.filter((o) => o.status === s).length));
    return counts;
  }, [orders]);

  const fmtDate = (iso?: string | null) =>
    iso ? new Date(iso).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US", { day: "numeric", month: "short", year: "numeric" }) : "—";

  const fmtMoney = (n: number) =>
    new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US", { maximumFractionDigits: 2 }).format(n ?? 0);

  const computedSubtotal = useMemo(
    () => items.reduce((sum, it) => sum + (Number(it.quantity) || 0) * (Number(it.unit_price) || 0), 0),
    [items]
  );

  async function generateOrderNumber(): Promise<string> {
    const { count } = await supabase
      .from("merchant_orders")
      .select("*", { count: "exact", head: true })
      .eq("merchant_id", merchantId);
    const next = (count ?? 0) + 1;
    return `MO-${String(next).padStart(3, "0")}`;
  }

  function openAdd() {
    setForm(emptyForm);
    setItems([{ ...emptyItem }]);
    setFactoryProducts([]);
    setAddOpen(true);
  }

  function addRow() {
    setItems((prev) => [...prev, { ...emptyItem }]);
  }

  function removeRow(idx: number) {
    setItems((prev) => (prev.length === 1 ? prev : prev.filter((_, i) => i !== idx)));
  }

  function updateRow(idx: number, patch: Partial<OrderItemDraft>) {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  }

  function selectProduct(idx: number, productId: string) {
    const product = factoryProducts.find((p) => p.id === productId);
    if (product) {
      updateRow(idx, {
        product_id: product.id,
        product_name: product.name,
        unit_price: String(product.base_price ?? 0),
      });
    } else {
      updateRow(idx, { product_id: "", product_name: "", unit_price: "0" });
    }
  }

  async function handleSave() {
    if (!merchantId || !form.factory_id) {
      notify(t("merchant.selectFactory"), "error");
      return;
    }
    const validItems = items.filter((it) => it.product_name.trim() && Number(it.quantity) > 0);
    if (validItems.length === 0) {
      notify(t("merchant.noValidItems"), "error");
      return;
    }
    setSaving(true);
    try {
      const orderNumber = await generateOrderNumber();
      const subtotal = validItems.reduce((s, it) => s + (Number(it.quantity) || 0) * (Number(it.unit_price) || 0), 0);
      const { data: orderRow, error: orderErr } = await supabase
        .from("merchant_orders")
        .insert({
          order_number: orderNumber,
          merchant_id: merchantId,
          factory_id: form.factory_id,
          status: "pending",
          subtotal,
          tax_amount: 0,
          shipping_amount: 0,
          total: subtotal,
          shipping_address: form.shipping_address.trim() || null,
          notes: form.notes.trim() || null,
        })
        .select("*")
        .single();
      if (orderErr) throw orderErr;
      const order = orderRow as MerchantOrder;

      const itemPayload = validItems.map((it) => ({
        order_id: order.id,
        product_id: it.product_id || null,
        product_name: it.product_name.trim(),
        quantity: Number(it.quantity) || 0,
        unit_price: Number(it.unit_price) || 0,
        line_total: (Number(it.quantity) || 0) * (Number(it.unit_price) || 0),
      }));
      const { error: itemErr } = await supabase.from("merchant_order_items").insert(itemPayload);
      if (itemErr) throw itemErr;

      notify(t("common.save"), "success");
      setAddOpen(false);
      await loadOrders();
    } catch (e) {
      notify(e instanceof Error ? e.message : t("error.generic"), "error");
    } finally {
      setSaving(false);
    }
  }

  async function openView(order: MerchantOrder) {
    setViewOrder(order);
    setViewItems(order.items ?? []);
    setLoadingDetail(true);
    try {
      if (!order.items || order.items.length === 0) {
        const { data } = await supabase
          .from("merchant_order_items")
          .select("*")
          .eq("order_id", order.id)
          .order("created_at", { ascending: true });
        setViewItems((data as MerchantOrderItem[]) ?? []);
      }
    } catch (e) {
      notify(e instanceof Error ? e.message : t("error.generic"), "error");
    } finally {
      setLoadingDetail(false);
    }
  }

  async function confirmCancel() {
    if (!cancelTarget) return;
    setCanceling(true);
    try {
      const { error } = await supabase
        .from("merchant_orders")
        .update({ status: "cancelled", updated_at: new Date().toISOString() })
        .eq("id", cancelTarget.id);
      if (error) throw error;
      notify(t("merchant.cancelled"), "success");
      setCancelTarget(null);
      await loadOrders();
    } catch (e) {
      notify(e instanceof Error ? e.message : t("error.generic"), "error");
    } finally {
      setCanceling(false);
    }
  }

  const factoryOptions = factories.map((f) => ({
    value: f.id,
    label: f.company_name || f.full_name || f.email,
  }));

  const productOptions = factoryProducts.map((p) => ({ value: p.id, label: p.name }));

  if (loading) {
    return (
      <div>
        <PageHeader title={t("merchant.orders")} description={t("merchant.ordersSub")} />
        <TableSkeleton rows={6} cols={5} />
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title={t("merchant.orders")} description={t("merchant.ordersSub")} />
        <ErrorState message={error} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={t("merchant.orders")}
        description={t("merchant.ordersSub")}
        action={
          <Button onClick={openAdd} size="sm">
            <Plus className="w-4 h-4" /> {t("merchant.addOrder")}
          </Button>
        }
      />

      {/* Status filter tabs */}
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <button
          onClick={() => setStatusFilter("all")}
          className={`px-3 py-1.5 rounded-lg text-sm font-600 transition-all ${
            statusFilter === "all" ? "bg-secondary-900 text-white" : "bg-white border border-secondary-200 text-secondary-600 hover:bg-secondary-50"
          }`}
        >
          {t("common.all")} ({statusCounts.all})
        </button>
        {STATUS_VALUES.map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`px-3 py-1.5 rounded-lg text-sm font-600 transition-all ${
              statusFilter === s ? "bg-secondary-900 text-white" : "bg-white border border-secondary-200 text-secondary-600 hover:bg-secondary-50"
            }`}
          >
            {t(`merchant.${s}`)} ({statusCounts[s] ?? 0})
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200">
          <EmptyState
            title={t("merchant.orders")}
            action={
              <Button onClick={openAdd} size="sm">
                <Plus className="w-4 h-4" /> {t("merchant.addOrder")}
              </Button>
            }
          />
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-100 bg-secondary-50/50">
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("merchant.orderNumber")}</th>
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("merchant.orderFactory")}</th>
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("merchant.orderStatus")}</th>
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("merchant.orderTotal")}</th>
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("merchant.orderDate")}</th>
                  <th className="px-4 py-3 text-end font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("common.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-secondary-50">
                {filtered.map((order) => (
                  <tr key={order.id} className="hover:bg-secondary-50/50 transition-colors">
                    <td className="px-4 py-3 font-600 text-secondary-900">{order.order_number}</td>
                    <td className="px-4 py-3 text-secondary-700">
                      {order.factory?.company_name || order.factory?.full_name || order.factory?.email || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={STATUS_TONE[order.status]} dot>
                        {t(`merchant.${order.status}`)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-700 text-secondary-900 tabular-nums">{fmtMoney(order.total)}</td>
                    <td className="px-4 py-3 text-secondary-500">{fmtDate(order.created_at)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => openView(order)}
                          className="p-2 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50"
                          title={t("merchant.viewOrder")}
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {order.status !== "cancelled" && order.status !== "delivered" && (
                          <button
                            onClick={() => setCancelTarget(order)}
                            className="p-2 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50"
                            title={t("merchant.cancelOrder")}
                          >
                            <X className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add Order Modal */}
      <Modal
        open={addOpen}
        title={t("merchant.addOrder")}
        description={t("merchant.ordersSub")}
        size="xl"
        onClose={() => setAddOpen(false)}
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setAddOpen(false)} disabled={saving}>
              {t("common.cancel")}
            </Button>
            <Button size="sm" onClick={handleSave} loading={saving} disabled={!form.factory_id}>
              {t("common.save")}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4">
            <Field label={t("merchant.selectFactory")} required>
              <Select
                value={form.factory_id}
                options={factoryOptions}
                placeholder="—"
                onChange={(e) => setForm({ ...form, factory_id: e.target.value })}
              />
            </Field>
            <Field label={t("common.notes")}>
              <Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
            </Field>
            <Field label={t("merchant.shippingAddress")}>
              <Textarea rows={2} value={form.shipping_address} onChange={(e) => setForm({ ...form, shipping_address: e.target.value })} />
            </Field>
          </div>

          {/* Items */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <p className="block text-xs font-600 text-secondary-700 uppercase tracking-wide">{t("merchant.orderItems")}</p>
              <Button variant="outline" size="sm" onClick={addRow} disabled={!form.factory_id}>
                <Plus className="w-3.5 h-3.5" /> {t("common.add")}
              </Button>
            </div>
            <div className="space-y-2">
              {items.map((it, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-start bg-secondary-50 rounded-xl p-3 border border-secondary-200">
                  <div className="col-span-12 sm:col-span-5">
                    <Field label={t("merchant.productName")}>
                      {factoryProducts.length > 0 ? (
                        <Select
                          value={it.product_id}
                          options={[{ value: "", label: t("common.custom") }, ...productOptions]}
                          placeholder="—"
                          onChange={(e) => {
                            if (e.target.value) selectProduct(idx, e.target.value);
                            else updateRow(idx, { product_id: "", product_name: "", unit_price: "0" });
                          }}
                        />
                      ) : (
                        <Input
                          value={it.product_name}
                          onChange={(e) => updateRow(idx, { product_name: e.target.value, product_id: "" })}
                          placeholder={t("merchant.productName")}
                        />
                      )}
                    </Field>
                    {it.product_id && (
                      <Input
                        className="mt-1.5"
                        value={it.product_name}
                        onChange={(e) => updateRow(idx, { product_name: e.target.value })}
                      />
                    )}
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <Field label={t("merchant.quantity")}>
                      <Input type="number" min="1" value={it.quantity} onChange={(e) => updateRow(idx, { quantity: e.target.value })} />
                    </Field>
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <Field label={t("merchant.targetPrice")}>
                      <Input type="number" min="0" step="0.01" value={it.unit_price} onChange={(e) => updateRow(idx, { unit_price: e.target.value })} />
                    </Field>
                  </div>
                  <div className="col-span-3 sm:col-span-2 flex items-end h-10">
                    <div className="w-full text-end">
                      <p className="text-[10px] text-secondary-400 uppercase">{t("merchant.orderTotal")}</p>
                      <p className="text-sm font-700 text-secondary-900 tabular-nums">
                        {fmtMoney((Number(it.quantity) || 0) * (Number(it.unit_price) || 0))}
                      </p>
                    </div>
                  </div>
                  <div className="col-span-1 flex items-end h-10">
                    <button
                      onClick={() => removeRow(idx)}
                      disabled={items.length === 1}
                      className="p-2 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50 disabled:opacity-40 disabled:cursor-not-allowed"
                      title={t("common.delete")}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between mt-3 rounded-lg bg-primary-50 px-4 py-2.5">
              <span className="text-sm font-600 text-primary-700">{t("merchant.orderTotal")}</span>
              <span className="text-sm font-800 text-primary-900 tabular-nums">{fmtMoney(computedSubtotal)}</span>
            </div>
          </div>
        </div>
      </Modal>

      {/* View Order Modal */}
      <Modal
        open={!!viewOrder}
        title={viewOrder ? `${t("merchant.viewOrder")} · ${viewOrder.order_number}` : t("merchant.viewOrder")}
        description={viewOrder ? fmtDate(viewOrder.created_at) : undefined}
        size="lg"
        onClose={() => setViewOrder(null)}
        footer={
          <>
            {viewOrder && viewOrder.status !== "cancelled" && viewOrder.status !== "delivered" && (
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  setCancelTarget(viewOrder);
                  setViewOrder(null);
                }}
              >
                <X className="w-3.5 h-3.5" /> {t("merchant.cancelOrder")}
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={() => setViewOrder(null)}>
              {t("common.cancel")}
            </Button>
          </>
        }
      >
        {viewOrder && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-secondary-50 p-3">
                <p className="text-xs text-secondary-400 uppercase tracking-wide">{t("merchant.orderFactory")}</p>
                <p className="text-sm font-600 text-secondary-900 mt-1">
                  {viewOrder.factory?.company_name || viewOrder.factory?.full_name || viewOrder.factory?.email || "—"}
                </p>
              </div>
              <div className="rounded-lg bg-secondary-50 p-3">
                <p className="text-xs text-secondary-400 uppercase tracking-wide">{t("merchant.orderStatus")}</p>
                <p className="text-sm font-600 mt-1">
                  <Badge tone={STATUS_TONE[viewOrder.status]} dot>
                    {t(`merchant.${viewOrder.status}`)}
                  </Badge>
                </p>
              </div>
              <div className="rounded-lg bg-secondary-50 p-3">
                <p className="text-xs text-secondary-400 uppercase tracking-wide">{t("merchant.orderDate")}</p>
                <p className="text-sm font-600 text-secondary-900 mt-1">{fmtDate(viewOrder.created_at)}</p>
              </div>
              <div className="rounded-lg bg-secondary-50 p-3">
                <p className="text-xs text-secondary-400 uppercase tracking-wide">{t("merchant.orderNumber")}</p>
                <p className="text-sm font-600 text-secondary-900 mt-1">{viewOrder.order_number}</p>
              </div>
              {viewOrder.shipping_address && (
                <div className="col-span-2 rounded-lg bg-secondary-50 p-3">
                  <p className="text-xs text-secondary-400 uppercase tracking-wide">{t("merchant.shippingAddress")}</p>
                  <p className="text-sm text-secondary-700 mt-1">{viewOrder.shipping_address}</p>
                </div>
              )}
              {viewOrder.notes && (
                <div className="col-span-2 rounded-lg bg-secondary-50 p-3">
                  <p className="text-xs text-secondary-400 uppercase tracking-wide">{t("common.notes")}</p>
                  <p className="text-sm text-secondary-700 mt-1">{viewOrder.notes}</p>
                </div>
              )}
            </div>

            <div>
              <h3 className="text-sm font-700 text-secondary-900 mb-2">{t("merchant.orderItems")}</h3>
              {loadingDetail ? (
                <div className="space-y-2">
                  {Array.from({ length: 2 }).map((_, i) => (
                    <div key={i} className="skeleton h-14 rounded-lg" />
                  ))}
                </div>
              ) : viewItems.length === 0 ? (
                <div className="rounded-lg border border-secondary-200 py-8 text-center">
                  <ShoppingCart className="w-6 h-6 text-secondary-300 mx-auto mb-2" />
                  <p className="text-sm text-secondary-400">{t("merchant.orderItems")}</p>
                </div>
              ) : (
                <div className="rounded-lg border border-secondary-200 overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-secondary-100 bg-secondary-50/50">
                        <th className="px-3 py-2 text-start font-600 text-secondary-500 uppercase text-xs">{t("merchant.productName")}</th>
                        <th className="px-3 py-2 text-end font-600 text-secondary-500 uppercase text-xs">{t("merchant.quantity")}</th>
                        <th className="px-3 py-2 text-end font-600 text-secondary-500 uppercase text-xs">{t("merchant.targetPrice")}</th>
                        <th className="px-3 py-2 text-end font-600 text-secondary-500 uppercase text-xs">{t("merchant.orderTotal")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-secondary-50">
                      {viewItems.map((item) => (
                        <tr key={item.id}>
                          <td className="px-3 py-2.5 font-600 text-secondary-900">{item.product_name}</td>
                          <td className="px-3 py-2.5 text-end tabular-nums text-secondary-600">{item.quantity}</td>
                          <td className="px-3 py-2.5 text-end tabular-nums text-secondary-600">{fmtMoney(item.unit_price)}</td>
                          <td className="px-3 py-2.5 text-end tabular-nums font-600 text-secondary-900">{fmtMoney(item.line_total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Totals */}
            <div className="rounded-lg border border-secondary-200 divide-y divide-secondary-50">
              <div className="flex items-center justify-between px-4 py-2.5">
                <span className="text-sm text-secondary-500">{t("merchant.orderTotal")}</span>
                <span className="text-sm font-600 text-secondary-900 tabular-nums">{fmtMoney(viewOrder.subtotal)}</span>
              </div>
              <div className="flex items-center justify-between px-4 py-2.5">
                <span className="text-sm text-secondary-500">{t("merchant.orderTotal")}</span>
                <span className="text-sm font-600 text-secondary-900 tabular-nums">{fmtMoney(viewOrder.tax_amount)}</span>
              </div>
              <div className="flex items-center justify-between px-4 py-2.5">
                <span className="text-sm text-secondary-500">{t("merchant.orderTotal")}</span>
                <span className="text-sm font-600 text-secondary-900 tabular-nums">{fmtMoney(viewOrder.shipping_amount)}</span>
              </div>
              <div className="flex items-center justify-between px-4 py-3 bg-secondary-50/50">
                <span className="text-sm font-700 text-secondary-900">{t("merchant.orderTotal")}</span>
                <span className="text-base font-800 text-secondary-900 tabular-nums">{fmtMoney(viewOrder.total)}</span>
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!cancelTarget}
        title={t("merchant.cancelOrder")}
        message={`${t("merchant.cancelOrder")}: ${cancelTarget?.order_number ?? ""}?`}
        destructive
        confirmLabel={t("common.confirm")}
        cancelLabel={t("common.cancel")}
        loading={canceling}
        onConfirm={confirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
