import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { useToast } from "@/components/ui/Toast";
import { formatDate } from "@/lib/formatUtils";
import type { FactoryOrder, FactoryOrderItem, OrderStatus, BuyerType, Shipment, ShipmentStatus } from "@/lib/types";
import { reserveInventory, deductInventory, releaseReservation, createOrderEvent, generateShipmentNumber } from "@/lib/orderUtils";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Input, Field, Select, Textarea } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import OrderTimeline from "@/components/orders/OrderTimeline";
import { Plus, Eye, Trash2, Search, ShoppingCart, Truck, Package } from "lucide-react";

const STATUS_VALUES: OrderStatus[] = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];
const BUYER_TYPES: BuyerType[] = ["merchant", "customer", "dropshipper", "wholesaler"];

const statusTone = (s: OrderStatus): "warning" | "primary" | "accent" | "success" | "error" | "neutral" =>
  s === "delivered" ? "success" : s === "cancelled" ? "error" : s === "pending" ? "warning" : s === "shipped" ? "accent" : "primary";

const SHIPMENT_STATUS_TONE: Record<ShipmentStatus, "primary" | "accent" | "success" | "error" | "warning" | "neutral"> = {
  pending: "warning",
  ready: "primary",
  picked_up: "primary",
  in_transit: "accent",
  out_for_delivery: "accent",
  delivered: "success",
  cancelled: "neutral",
  returned: "warning",
  failed: "error",
  preparing: "primary",
  shipped: "accent",
};

const SHIPMENT_STATUS_KEY: Record<ShipmentStatus, string> = {
  pending: "order.shipmentPending",
  ready: "order.shipmentReady",
  picked_up: "order.shipmentPickedUp",
  in_transit: "order.shipmentInTransit",
  out_for_delivery: "order.shipmentOutForDelivery",
  delivered: "order.shipmentDelivered",
  cancelled: "order.shipmentCancelled",
  returned: "order.shipmentReturned",
  failed: "order.shipmentFailed",
  preparing: "order.shipmentPreparing",
  shipped: "order.shipmentShipped",
};

interface OrderForm {
  order_number: string;
  buyer_name: string;
  buyer_email: string;
  buyer_phone: string;
  buyer_type: BuyerType;
  status: OrderStatus;
  notes: string;
  shipping_address: string;
  subtotal: string;
  tax_amount: string;
  shipping_amount: string;
}

const emptyForm: OrderForm = {
  order_number: "",
  buyer_name: "",
  buyer_email: "",
  buyer_phone: "",
  buyer_type: "merchant",
  status: "pending",
  notes: "",
  shipping_address: "",
  subtotal: "0",
  tax_amount: "0",
  shipping_amount: "0",
};

export default function OrdersPage() {
  const { profile, factoryEmployee } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();
  const factoryId = profile?.account_type === "factory" ? profile.id : factoryEmployee?.factory_id;

  const [orders, setOrders] = useState<FactoryOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "all">("all");
  const [search, setSearch] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FactoryOrder | null>(null);
  const [form, setForm] = useState<OrderForm>(emptyForm);
  const [saving, setSaving] = useState(false);

  const [viewOrder, setViewOrder] = useState<FactoryOrder | null>(null);
  const [viewItems, setViewItems] = useState<FactoryOrderItem[]>([]);
  const [viewShipments, setViewShipments] = useState<Shipment[]>([]);
  const [loadingItems, setLoadingItems] = useState(false);

  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState<string | null>(null);

  useEffect(() => {
    if (!factoryId) {
      setLoading(false);
      return;
    }
    loadOrders();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [factoryId]);

  async function loadOrders() {
    setLoading(true);
    setError(null);
    const { data, error } = await supabase
      .from("factory_orders")
      .select("*, currency:currencies(*)")
      .eq("factory_id", factoryId)
      .order("created_at", { ascending: false });
    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }
    setOrders((data as FactoryOrder[]) ?? []);
    setLoading(false);
  }

  const filtered = useMemo(() => {
    let list = orders;
    if (statusFilter !== "all") list = list.filter((o) => o.status === statusFilter);
    const q = search.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (o) =>
          o.order_number.toLowerCase().includes(q) ||
          (o.buyer_name ?? "").toLowerCase().includes(q) ||
          (o.buyer_email ?? "").toLowerCase().includes(q)
      );
    }
    return list;
  }, [orders, statusFilter, search]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: orders.length };
    STATUS_VALUES.forEach((s) => (counts[s] = orders.filter((o) => o.status === s).length));
    return counts;
  }, [orders]);

  async function generateOrderNumber(): Promise<string> {
    const { count } = await supabase
      .from("factory_orders")
      .select("*", { count: "exact", head: true })
      .eq("factory_id", factoryId);
    const next = (count ?? 0) + 1;
    return `ORD-${String(next).padStart(3, "0")}`;
  }

  const openCreate = async () => {
    setEditing(null);
    const orderNum = await generateOrderNumber();
    setForm({ ...emptyForm, order_number: orderNum });
    setModalOpen(true);
  };

  const openEdit = (o: FactoryOrder) => {
    setEditing(o);
    setForm({
      order_number: o.order_number,
      buyer_name: o.buyer_name ?? "",
      buyer_email: o.buyer_email ?? "",
      buyer_phone: o.buyer_phone ?? "",
      buyer_type: o.buyer_type,
      status: o.status,
      notes: o.notes ?? "",
      shipping_address: o.shipping_address ?? "",
      subtotal: String(o.subtotal ?? 0),
      tax_amount: String(o.tax_amount ?? 0),
      shipping_amount: String(o.shipping_amount ?? 0),
    });
    setModalOpen(true);
  };

  const save = async () => {
    if (!factoryId) return;
    if (!form.buyer_name.trim()) {
      notify(t("error.requiredFields"), "error");
      return;
    }
    setSaving(true);
    const subtotal = parseFloat(form.subtotal) || 0;
    const tax = parseFloat(form.tax_amount) || 0;
    const shipping = parseFloat(form.shipping_amount) || 0;
    const total = subtotal + tax + shipping;

    const payload = {
      factory_id: factoryId,
      buyer_name: form.buyer_name.trim(),
      buyer_email: form.buyer_email.trim() || null,
      buyer_phone: form.buyer_phone.trim() || null,
      buyer_type: form.buyer_type,
      status: form.status,
      notes: form.notes.trim() || null,
      shipping_address: form.shipping_address.trim() || null,
      subtotal,
      tax_amount: tax,
      shipping_amount: shipping,
      total,
    };

    const { error } = editing
      ? await supabase.from("factory_orders").update(payload).eq("id", editing.id)
      : await supabase.from("factory_orders").insert(payload);

    setSaving(false);
    if (error) {
      notify(error.message, "error");
      return;
    }
    notify(editing ? t("common.save") : t("common.create"), "success");
    setModalOpen(false);
    loadOrders();
  };

  const changeStatus = async (order: FactoryOrder, status: OrderStatus) => {
    setUpdatingStatus(order.id);
    const { error } = await supabase.from("factory_orders").update({ status }).eq("id", order.id);
    if (error) {
      setUpdatingStatus(null);
      notify(error.message, "error");
      return;
    }

    // --- Inventory reservation on confirm ---
    if (status === "confirmed") {
      try {
        const { data: items } = await supabase
          .from("factory_order_items")
          .select("*")
          .eq("order_id", order.id);
        const orderItems = (items as FactoryOrderItem[]) ?? [];
        for (const item of orderItems) {
          if (!item.product_id) continue;
          const result = await reserveInventory(item.product_id, order.factory_id, "factory", order.id, item.quantity);
          if (!result.success) {
            notify(t("order.insufficientStock"), "error");
            break;
          }
        }
      } catch (e) {
        /* reservation failure handled */
        notify(t("order.insufficientStock"), "error");
      }
    }

    // --- Stock deduction on shipped ---
    if (status === "shipped") {
      try {
        const { data: reservations } = await supabase
          .from("inventory_reservations")
          .select("*")
          .eq("order_type", "factory")
          .eq("order_id", order.id)
          .eq("status", "active");
        const activeRes = (reservations as { id: string }[]) ?? [];
        for (const res of activeRes) {
          await deductInventory(res.id);
        }
      } catch (e) {
        /* stock deduction failure handled */
      }

      // --- Shipment creation ---
      try {
        const { count } = await supabase.from("shipments").select("id", { count: "exact", head: true });
        await supabase.from("shipments").insert({
          order_type: "factory",
          order_id: order.id,
          shipment_number: generateShipmentNumber(count ?? 0),
          status: "shipped",
          shipped_at: new Date().toISOString(),
          created_by: profile?.id,
        });
      } catch (e) {
        /* shipment creation failure handled */
      }
    }

    // --- Release reservations on cancelled ---
    if (status === "cancelled") {
      try {
        const { data: reservations } = await supabase
          .from("inventory_reservations")
          .select("*")
          .eq("order_type", "factory")
          .eq("order_id", order.id)
          .eq("status", "active");
        const activeRes = (reservations as { id: string }[]) ?? [];
        for (const res of activeRes) {
          await releaseReservation(res.id);
        }
      } catch (e) {
        /* reservation release failure handled */
      }
    }

    // --- Order events ---
    const eventMap: Partial<Record<OrderStatus, { eventType: string; titleKey: string }>> = {
      confirmed: { eventType: "confirmed", titleKey: "order.eventConfirmed" },
      processing: { eventType: "processing", titleKey: "order.eventProcessing" },
      shipped: { eventType: "shipped", titleKey: "order.eventShipped" },
      delivered: { eventType: "delivered", titleKey: "order.eventDelivered" },
      cancelled: { eventType: "cancelled", titleKey: "order.eventCancelled" },
    };
    const evt = eventMap[status];
    if (evt) {
      createOrderEvent("factory", order.id, evt.eventType, t(evt.titleKey)).catch(() => { /* handled */ });
    }

    setUpdatingStatus(null);
    notify(t(`factory.${status}`), "success");
    loadOrders();
    if (viewOrder?.id === order.id) {
      setViewOrder({ ...viewOrder, status });
      // Refresh shipments in the view modal if open
      if (status === "shipped") {
        loadViewShipments(order.id);
      }
    }
  };

  const openView = async (order: FactoryOrder) => {
    setViewOrder(order);
    setViewItems([]);
    setViewShipments([]);
    setLoadingItems(true);
    const [itemsRes, shipmentsRes] = await Promise.all([
      supabase
        .from("factory_order_items")
        .select("*")
        .eq("order_id", order.id)
        .order("created_at", { ascending: true }),
      supabase
        .from("shipments")
        .select("*")
        .eq("order_type", "factory")
        .eq("order_id", order.id)
        .order("created_at", { ascending: false }),
    ]);
    setLoadingItems(false);
    if (itemsRes.error) {
      notify(itemsRes.error.message, "error");
      return;
    }
    if (shipmentsRes.error) {
      notify(shipmentsRes.error.message, "error");
      return;
    }
    setViewItems((itemsRes.data as FactoryOrderItem[]) ?? []);
    setViewShipments((shipmentsRes.data as Shipment[]) ?? []);
  };

  async function loadViewShipments(orderId: string) {
    const { data, error } = await supabase
      .from("shipments")
      .select("*")
      .eq("order_type", "factory")
      .eq("order_id", orderId)
      .order("created_at", { ascending: false });
    if (!error) {
      setViewShipments((data as Shipment[]) ?? []);
    }
  }

  const confirmDelete = async () => {
    if (!deleteId) return;
    setDeleting(true);
    const { error } = await supabase.from("factory_orders").delete().eq("id", deleteId);
    setDeleting(false);
    if (error) {
      notify(error.message, "error");
      return;
    }
    notify(t("common.deleted"), "success");
    setDeleteId(null);
    loadOrders();
  };

  const formatCurrency = (n: number) =>
    new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-GB", { style: "currency", currency: "EGP", maximumFractionDigits: 2 }).format(n ?? 0);

  const buyerTypeTone = (bt: BuyerType): "primary" | "accent" | "warning" | "neutral" =>
    bt === "merchant" ? "primary" : bt === "wholesaler" ? "accent" : bt === "dropshipper" ? "warning" : "neutral";

  // Available status actions based on current status
  const statusActions = (status: OrderStatus): { status: OrderStatus; key: string; variant: "primary" | "accent" | "success" | "danger" | "outline" }[] => {
    const map: Record<OrderStatus, { status: OrderStatus; key: string; variant: "primary" | "accent" | "success" | "danger" | "outline" }[]> = {
      pending: [{ status: "confirmed", key: "factory.confirm", variant: "primary" }],
      confirmed: [{ status: "processing", key: "factory.process", variant: "primary" }],
      processing: [{ status: "shipped", key: "factory.ship", variant: "accent" }],
      shipped: [{ status: "delivered", key: "factory.deliver", variant: "success" }],
      delivered: [],
      cancelled: [],
    };
    const actions = map[status] ?? [];
    if (status !== "cancelled" && status !== "delivered") {
      actions.push({ status: "cancelled", key: "factory.cancel", variant: "danger" });
    }
    return actions;
  };

  return (
    <div>
      <PageHeader
        title={t("factory.orders")}
        description={t("factory.ordersSub")}
        action={
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4" /> {t("factory.addOrder")}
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
            {t(`factory.${s}`)} ({statusCounts[s] ?? 0})
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative mb-4 max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary-400 pointer-events-none" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("common.search")}
          className="pl-9"
        />
      </div>

      {loading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : error ? (
        <ErrorState message={error} />
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200">
          <EmptyState
            title={t("factory.noOrders")}
            action={
              <Button onClick={openCreate}>
                <Plus className="w-4 h-4" /> {t("factory.addOrder")}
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
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("factory.orderNumber")}</th>
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("factory.buyerName")}</th>
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("factory.buyerType")}</th>
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("factory.orderStatus")}</th>
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("factory.orderTotal")}</th>
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("common.status")}</th>
                  <th className="px-4 py-3 text-end font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("common.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-secondary-50">
                {filtered.map((order) => (
                  <tr key={order.id} className="hover:bg-secondary-50/50 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-600 text-secondary-900">{order.order_number}</p>
                      <p className="text-xs text-secondary-400">{formatDate(order.created_at, lang)}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-secondary-900 font-600">{order.buyer_name || "—"}</p>
                      {order.buyer_email && <p className="text-xs text-secondary-400">{order.buyer_email}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={buyerTypeTone(order.buyer_type)}>{t(`factory.buyerType.${order.buyer_type}`) || order.buyer_type}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={statusTone(order.status)} dot>
                        {t(`factory.${order.status}`)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-700 text-secondary-900 tabular-nums">{formatCurrency(order.total)}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {statusActions(order.status).map((action) => (
                          <Button
                            key={action.status}
                            size="sm"
                            variant={action.variant}
                            onClick={() => changeStatus(order, action.status)}
                            loading={updatingStatus === order.id}
                            disabled={updatingStatus === order.id}
                          >
                            {t(action.key)}
                          </Button>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => openView(order)}
                          className="p-2 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50"
                          title={t("factory.viewOrder")}
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => openEdit(order)}
                          className="p-1.5 rounded-lg text-secondary-400 hover:text-secondary-700 hover:bg-secondary-100 text-xs font-600"
                        >
                          {t("common.edit")}
                        </button>
                        <button
                          onClick={() => setDeleteId(order.id)}
                          className="p-2 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50"
                          title={t("common.delete")}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add/Edit Modal */}
      <Modal
        open={modalOpen}
        title={editing ? t("factory.editProduct") : t("factory.addOrder")}
        description={t("factory.ordersSub")}
        size="lg"
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button onClick={save} loading={saving} disabled={!form.buyer_name.trim()}>
              {editing ? t("common.save") : t("common.create")}
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label={t("factory.orderNumber")}>
            <Input
              value={form.order_number}
              disabled
            />
          </Field>
          <Field label={t("factory.buyerType")}>
            <Select
              value={form.buyer_type}
              onChange={(e) => setForm({ ...form, buyer_type: e.target.value as BuyerType })}
              options={BUYER_TYPES.map((bt) => ({ value: bt, label: t(`factory.buyerType.${bt}`) || bt }))}
            />
          </Field>
          <Field label={t("factory.buyerName")} required>
            <Input
              value={form.buyer_name}
              onChange={(e) => setForm({ ...form, buyer_name: e.target.value })}
            />
          </Field>
          <Field label={t("factory.buyerEmail")}>
            <Input
              type="email"
              value={form.buyer_email}
              onChange={(e) => setForm({ ...form, buyer_email: e.target.value })}
            />
          </Field>
          <Field label={t("factory.buyerPhone")}>
            <Input
              value={form.buyer_phone}
              onChange={(e) => setForm({ ...form, buyer_phone: e.target.value })}
            />
          </Field>
          <Field label={t("factory.orderStatus")}>
            <Select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as OrderStatus })}
              options={STATUS_VALUES.map((s) => ({ value: s, label: t(`factory.${s}`) }))}
            />
          </Field>
          <Field label={t("factory.subtotal")}>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={form.subtotal}
              onChange={(e) => setForm({ ...form, subtotal: e.target.value })}
            />
          </Field>
          <Field label={t("factory.tax")}>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={form.tax_amount}
              onChange={(e) => setForm({ ...form, tax_amount: e.target.value })}
            />
          </Field>
          <Field label={t("factory.shipping")}>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={form.shipping_amount}
              onChange={(e) => setForm({ ...form, shipping_amount: e.target.value })}
            />
          </Field>
          {/* Computed total preview */}
          <div className="flex items-end">
            <div className="w-full flex items-center justify-between rounded-lg bg-primary-50 px-4 py-2.5">
              <span className="text-sm font-600 text-primary-700">{t("factory.orderTotal")}</span>
              <span className="text-sm font-800 text-primary-900 tabular-nums">
                {formatCurrency(
                  (parseFloat(form.subtotal) || 0) + (parseFloat(form.tax_amount) || 0) + (parseFloat(form.shipping_amount) || 0)
                )}
              </span>
            </div>
          </div>
          <div className="col-span-1 sm:col-span-2">
            <Field label={t("factory.shippingAddress")}>
              <Textarea
                value={form.shipping_address}
                onChange={(e) => setForm({ ...form, shipping_address: e.target.value })}
                rows={2}
              />
            </Field>
          </div>
          <div className="col-span-1 sm:col-span-2">
            <Field label={t("factory.notes")}>
              <Textarea
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                rows={2}
              />
            </Field>
          </div>
        </div>
      </Modal>

      {/* View Order Detail Modal */}
      <Modal
        open={!!viewOrder}
        title={viewOrder ? `${t("factory.viewOrder")} · ${viewOrder.order_number}` : t("factory.viewOrder")}
        description={viewOrder ? `${viewOrder.buyer_name ?? "—"} · ${formatDate(viewOrder.created_at, lang)}` : undefined}
        size="lg"
        onClose={() => setViewOrder(null)}
        footer={
          viewOrder && (
            <div className="flex items-center justify-between w-full">
              <div className="flex flex-wrap gap-1.5">
                {statusActions(viewOrder.status).map((action) => (
                  <Button
                    key={action.status}
                    size="sm"
                    variant={action.variant}
                    onClick={() => changeStatus(viewOrder, action.status)}
                    loading={updatingStatus === viewOrder.id}
                  >
                    {t(action.key)}
                  </Button>
                ))}
              </div>
              <Button variant="outline" size="sm" onClick={() => setViewOrder(null)}>
                {t("common.close")}
              </Button>
            </div>
          )
        }
      >
        {viewOrder && (
          <div className="space-y-5">
            {/* Buyer info */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-secondary-50 p-3">
                <p className="text-xs text-secondary-400 uppercase tracking-wide">{t("factory.buyerName")}</p>
                <p className="text-sm font-600 text-secondary-900 mt-1">{viewOrder.buyer_name || "—"}</p>
              </div>
              <div className="rounded-lg bg-secondary-50 p-3">
                <p className="text-xs text-secondary-400 uppercase tracking-wide">{t("factory.buyerType")}</p>
                <p className="text-sm font-600 text-secondary-900 mt-1">
                  <Badge tone={buyerTypeTone(viewOrder.buyer_type)}>
                    {t(`factory.buyerType.${viewOrder.buyer_type}`) || viewOrder.buyer_type}
                  </Badge>
                </p>
              </div>
              {viewOrder.buyer_email && (
                <div className="rounded-lg bg-secondary-50 p-3">
                  <p className="text-xs text-secondary-400 uppercase tracking-wide">{t("factory.buyerEmail")}</p>
                  <p className="text-sm font-600 text-secondary-900 mt-1">{viewOrder.buyer_email}</p>
                </div>
              )}
              {viewOrder.buyer_phone && (
                <div className="rounded-lg bg-secondary-50 p-3">
                  <p className="text-xs text-secondary-400 uppercase tracking-wide">{t("factory.buyerPhone")}</p>
                  <p className="text-sm font-600 text-secondary-900 mt-1">{viewOrder.buyer_phone}</p>
                </div>
              )}
            </div>

            {/* Order items */}
            <div>
              <h3 className="text-sm font-700 text-secondary-900 mb-2">{t("factory.orderItems")}</h3>
              {loadingItems ? (
                <div className="space-y-2">
                  {Array.from({ length: 2 }).map((_, i) => (
                    <div key={i} className="skeleton h-14 rounded-lg" />
                  ))}
                </div>
              ) : viewItems.length === 0 ? (
                <div className="rounded-lg border border-secondary-200 py-8 text-center">
                  <ShoppingCart className="w-6 h-6 text-secondary-300 mx-auto mb-2" />
                  <p className="text-sm text-secondary-400">{t("factory.orderItems")}</p>
                </div>
              ) : (
                <div className="rounded-lg border border-secondary-200 overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-secondary-100 bg-secondary-50/50">
                        <th className="px-3 py-2 text-start font-600 text-secondary-500 uppercase text-xs">{t("common.name")}</th>
                        <th className="px-3 py-2 text-end font-600 text-secondary-500 uppercase text-xs">{t("factory.quantity")}</th>
                        <th className="px-3 py-2 text-end font-600 text-secondary-500 uppercase text-xs">{t("factory.basePrice")}</th>
                        <th className="px-3 py-2 text-end font-600 text-secondary-500 uppercase text-xs">{t("factory.orderTotal")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-secondary-50">
                      {viewItems.map((item) => (
                        <tr key={item.id}>
                          <td className="px-3 py-2.5 font-600 text-secondary-900">{item.product_name}</td>
                          <td className="px-3 py-2.5 text-end tabular-nums text-secondary-600">{item.quantity}</td>
                          <td className="px-3 py-2.5 text-end tabular-nums text-secondary-600">{formatCurrency(item.unit_price)}</td>
                          <td className="px-3 py-2.5 text-end tabular-nums font-600 text-secondary-900">{formatCurrency(item.line_total)}</td>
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
                <span className="text-sm text-secondary-500">{t("factory.subtotal")}</span>
                <span className="text-sm font-600 text-secondary-900 tabular-nums">{formatCurrency(viewOrder.subtotal)}</span>
              </div>
              <div className="flex items-center justify-between px-4 py-2.5">
                <span className="text-sm text-secondary-500">{t("factory.tax")}</span>
                <span className="text-sm font-600 text-secondary-900 tabular-nums">{formatCurrency(viewOrder.tax_amount)}</span>
              </div>
              <div className="flex items-center justify-between px-4 py-2.5">
                <span className="text-sm text-secondary-500">{t("factory.shipping")}</span>
                <span className="text-sm font-600 text-secondary-900 tabular-nums">{formatCurrency(viewOrder.shipping_amount)}</span>
              </div>
              <div className="flex items-center justify-between px-4 py-3 bg-secondary-50/50">
                <span className="text-sm font-700 text-secondary-900">{t("factory.orderTotal")}</span>
                <span className="text-base font-800 text-secondary-900 tabular-nums">{formatCurrency(viewOrder.total)}</span>
              </div>
            </div>

            {/* Notes & shipping */}
            {(viewOrder.notes || viewOrder.shipping_address) && (
              <div className="space-y-3">
                {viewOrder.shipping_address && (
                  <div>
                    <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide mb-1">{t("factory.shippingAddress")}</p>
                    <p className="text-sm text-secondary-700">{viewOrder.shipping_address}</p>
                  </div>
                )}
                {viewOrder.notes && (
                  <div>
                    <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide mb-1">{t("factory.notes")}</p>
                    <p className="text-sm text-secondary-700">{viewOrder.notes}</p>
                  </div>
                )}
              </div>
            )}

            {/* Shipments */}
            <div>
              <h3 className="text-sm font-700 text-secondary-900 mb-2 flex items-center gap-2">
                <Truck className="w-4 h-4 text-accent-600" />
                {t("order.shipments")}
              </h3>
              {viewShipments.length === 0 ? (
                <div className="rounded-lg border border-secondary-200 py-6 text-center">
                  <Truck className="w-6 h-6 text-secondary-300 mx-auto mb-2" />
                  <p className="text-sm text-secondary-400">{t("order.noShipments")}</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {viewShipments.map((s) => (
                    <div key={s.id} className="rounded-lg border border-secondary-200 bg-white p-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                        <span className="font-600 text-secondary-900 text-sm">
                          {t("order.shipmentNumber")}: {s.shipment_number}
                        </span>
                        <Badge tone={SHIPMENT_STATUS_TONE[s.status]} dot>
                          {t(SHIPMENT_STATUS_KEY[s.status])}
                        </Badge>
                      </div>
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div>
                          <span className="text-secondary-400">{t("order.carrier")}: </span>
                          <span className="text-secondary-700">{s.carrier ?? "—"}</span>
                        </div>
                        <div>
                          <span className="text-secondary-400">{t("order.trackingNumber")}: </span>
                          <span className="text-secondary-700">{s.tracking_number ?? "—"}</span>
                        </div>
                        <div>
                          <span className="text-secondary-400">{t("order.shipmentStatus")}: </span>
                          <span className="text-secondary-700">{t(SHIPMENT_STATUS_KEY[s.status])}</span>
                        </div>
                        {s.shipped_at && (
                          <div>
                            <span className="text-secondary-400">{t("order.shipmentShipped")}: </span>
                            <span className="text-secondary-700">{s.shipped_at ? formatDate(s.shipped_at, lang) : "—"}</span>
                          </div>
                        )}
                      </div>
                      {s.notes && (
                        <p className="text-xs text-secondary-500 mt-2 pt-2 border-t border-secondary-100">
                          {s.notes}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Order Timeline */}
            <div>
              <h3 className="text-sm font-700 text-secondary-900 mb-3 flex items-center gap-2">
                <Package className="w-4 h-4 text-primary-600" />
                {t("order.timeline")}
              </h3>
              <OrderTimeline orderType="factory" orderId={viewOrder.id} />
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!deleteId}
        title={t("common.delete")}
        message={t("factory.ordersSub")}
        destructive
        confirmLabel={t("common.delete")}
        cancelLabel={t("common.cancel")}
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
