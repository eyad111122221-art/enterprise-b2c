import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { formatDate } from "@/lib/formatUtils";
import type {
  DropshipperOrder,
  DropshipperOrderItem,
  DropshipperCustomer,
  DropshipperCatalogItem,
  Product,
  Currency,
  OrderStatus,
} from "@/lib/types";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Input, Field, Select, Textarea } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import {
  Plus,
  Eye,
  Trash2,
  Package,
  XCircle,
} from "lucide-react";

type OrderRow = DropshipperOrder & {
  customer: DropshipperCustomer | null;
  currency: Currency | null;
  items: DropshipperOrderItem[];
};

type CatalogRow = DropshipperCatalogItem & {
  source_product: Pick<Product, "name" | "name_ar"> | null;
};

interface NewItemDraft {
  catalog_item_id: string;
  product_name: string;
  quantity: number;
  retail_price: number;
  cost_price: number;
}

const STATUS_TABS: { key: OrderStatus | "all"; labelKey: string }[] = [
  { key: "all", labelKey: "common.all" },
  { key: "pending", labelKey: "dropshipper.pending" },
  { key: "confirmed", labelKey: "dropshipper.confirmed" },
  { key: "processing", labelKey: "dropshipper.processing" },
  { key: "shipped", labelKey: "dropshipper.shipped" },
  { key: "delivered", labelKey: "dropshipper.delivered" },
  { key: "cancelled", labelKey: "dropshipper.cancelled" },
];

const statusTone = (status: string) =>
  status === "delivered"
    ? "success"
    : status === "cancelled"
      ? "error"
      : status === "pending"
        ? "warning"
        : status === "shipped"
          ? "accent"
          : "primary";

export default function DropshipperOrdersPage() {
  const { profile, dropshipperEmployee } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();
  const dropshipperId =
    profile?.account_type === "dropshipper" ? profile.id : dropshipperEmployee?.dropshipper_id;

  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [customers, setCustomers] = useState<DropshipperCustomer[]>([]);
  const [catalogItems, setCatalogItems] = useState<CatalogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "all">("all");

  // Add order modal
  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [customerId, setCustomerId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [shippingAddress, setShippingAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [shippingAmount, setShippingAmount] = useState("0");
  const [items, setItems] = useState<NewItemDraft[]>([]);

  // View modal
  const [viewTarget, setViewTarget] = useState<OrderRow | null>(null);

  // Cancel confirm
  const [cancelTarget, setCancelTarget] = useState<OrderRow | null>(null);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    if (!dropshipperId) {
      setLoading(false);
      return;
    }
    loadOrders();
    loadCustomers();
    loadCatalog();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dropshipperId]);

  async function loadOrders() {
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from("dropshipper_orders")
        .select(
          "*, customer:dropshipper_customers(*), currency:currencies(*), items:dropshipper_order_items(*)"
        )
        .eq("dropshipper_id", dropshipperId)
        .order("created_at", { ascending: false });
      if (err) throw err;
      setOrders((data as OrderRow[]) ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  async function loadCustomers() {
    try {
      const { data, error: err } = await supabase
        .from("dropshipper_customers")
        .select("*")
        .eq("dropshipper_id", dropshipperId)
        .order("name", { ascending: true });
      if (err) throw err;
      setCustomers((data as DropshipperCustomer[]) ?? []);
    } catch (e) {
      /* error handled */
    }
  }

  async function loadCatalog() {
    try {
      const { data, error: err } = await supabase
        .from("dropshipper_catalog")
        .select("*, source_product:products(name, name_ar)")
        .eq("dropshipper_id", dropshipperId)
        .eq("is_active", true)
        .order("created_at", { ascending: false });
      if (err) throw err;
      setCatalogItems((data as CatalogRow[]) ?? []);
    } catch (e) {
      /* error handled */
    }
  }

  const filtered = useMemo(() => {
    if (statusFilter === "all") return orders;
    return orders.filter((o) => o.status === statusFilter);
  }, [orders, statusFilter]);

  // Order form computations
  const computedTotals = useMemo(() => {
    const subtotal = items.reduce((sum, it) => sum + it.retail_price * it.quantity, 0);
    const totalCost = items.reduce((sum, it) => sum + it.cost_price * it.quantity, 0);
    const earnings = subtotal - totalCost;
    const shipping = parseFloat(shippingAmount) || 0;
    const total = subtotal + shipping;
    return { subtotal, totalCost, earnings, shipping, total };
  }, [items, shippingAmount]);

  function onCustomerChange(id: string) {
    setCustomerId(id);
    if (id) {
      const c = customers.find((x) => x.id === id);
      if (c) {
        setCustomerName(c.name);
        setCustomerEmail(c.email ?? "");
        setCustomerPhone(c.phone ?? "");
        setShippingAddress(c.address ?? "");
      }
    }
  }

  function addOrderItem(catalogItemId: string) {
    const ci = catalogItems.find((x) => x.id === catalogItemId);
    if (!ci) return;
    const productName =
      lang === "ar" && ci.source_product?.name_ar
        ? ci.source_product.name_ar
        : ci.source_product?.name ?? "—";
    setItems((prev) => [
      ...prev,
      {
        catalog_item_id: ci.id,
        product_name: productName,
        quantity: 1,
        retail_price: ci.retail_price,
        cost_price: ci.cost_price,
      },
    ]);
  }

  function updateItemQty(idx: number, qty: number) {
    setItems((prev) =>
      prev.map((it, i) => (i === idx ? { ...it, quantity: Math.max(1, qty) } : it))
    );
  }

  function removeItem(idx: number) {
    setItems((prev) => prev.filter((_, i) => i !== idx));
  }

  function resetForm() {
    setCustomerId("");
    setCustomerName("");
    setCustomerEmail("");
    setCustomerPhone("");
    setShippingAddress("");
    setNotes("");
    setShippingAmount("0");
    setItems([]);
  }

  async function generateOrderNumber(): Promise<string> {
    // Count existing orders to generate next number
    const { count } = await supabase
      .from("dropshipper_orders")
      .select("*", { count: "exact", head: true })
      .eq("dropshipper_id", dropshipperId);
    const next = (count ?? 0) + 1;
    return `DO-${String(next).padStart(3, "0")}`;
  }

  async function saveOrder() {
    if (items.length === 0) {
      notify(t("error.requiredFields"), "error");
      return;
    }
    if (!customerName.trim()) {
      notify(t("error.requiredFields"), "error");
      return;
    }
    setSaving(true);
    try {
      const orderNumber = await generateOrderNumber();
      const { subtotal, totalCost, earnings, shipping, total } = computedTotals;

      const { data: orderData, error: orderErr } = await supabase
        .from("dropshipper_orders")
        .insert({
          order_number: orderNumber,
          dropshipper_id: dropshipperId,
          customer_id: customerId || null,
          customer_name: customerName,
          customer_email: customerEmail || null,
          customer_phone: customerPhone || null,
          shipping_address: shippingAddress || null,
          status: "pending",
          subtotal,
          total_cost: totalCost,
          shipping_amount: shipping,
          total,
          earnings,
          notes: notes || null,
        })
        .select()
        .single();
      if (orderErr) throw orderErr;

      const orderItems = items.map((it) => ({
        order_id: orderData.id,
        catalog_item_id: it.catalog_item_id,
        source_product_id: null,
        product_name: it.product_name,
        quantity: it.quantity,
        retail_price: it.retail_price,
        cost_price: it.cost_price,
        line_total: Number((it.retail_price * it.quantity).toFixed(2)),
        line_cost: Number((it.cost_price * it.quantity).toFixed(2)),
        line_earnings: Number(((it.retail_price - it.cost_price) * it.quantity).toFixed(2)),
      }));
      const { error: itemsErr } = await supabase
        .from("dropshipper_order_items")
        .insert(orderItems);
      if (itemsErr) throw itemsErr;

      // Insert earnings record
      await supabase.from("dropshipper_earnings").insert({
        dropshipper_id: dropshipperId,
        order_id: orderData.id,
        amount: earnings,
        type: "order",
        description: `Earnings from order ${orderNumber}`,
      });

      // Update customer totals if linked
      if (customerId) {
        const cust = customers.find((c) => c.id === customerId);
        if (cust) {
          await supabase
            .from("dropshipper_customers")
            .update({
              total_orders: (cust.total_orders ?? 0) + 1,
              total_spent: Number(((cust.total_spent ?? 0) + total).toFixed(2)),
              updated_at: new Date().toISOString(),
            })
            .eq("id", customerId);
        }
      }

      notify(t("dropshipper.addOrder") + " ✓", "success");
      resetForm();
      setAddOpen(false);
      loadOrders();
      loadCustomers();
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e), "error");
    } finally {
      setSaving(false);
    }
  }

  async function cancelOrder() {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const { error: err } = await supabase
        .from("dropshipper_orders")
        .update({ status: "cancelled", updated_at: new Date().toISOString() })
        .eq("id", cancelTarget.id);
      if (err) throw err;

      // Insert negative earnings adjustment for the refund
      await supabase.from("dropshipper_earnings").insert({
        dropshipper_id: dropshipperId,
        order_id: cancelTarget.id,
        amount: -Math.abs(cancelTarget.earnings),
        type: "refund",
        description: `Refund for cancelled order ${cancelTarget.order_number}`,
      });

      setOrders((prev) =>
        prev.map((o) => (o.id === cancelTarget.id ? { ...o, status: "cancelled" } : o))
      );
      if (viewTarget?.id === cancelTarget.id) {
        setViewTarget({ ...viewTarget, status: "cancelled" });
      }
      notify(t("dropshipper.cancelOrder") + " ✓", "info");
      setCancelTarget(null);
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e), "error");
    } finally {
      setCancelling(false);
    }
  }

  const formatCurrency = (n: number) =>
    new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-GB", {
      style: "currency",
      currency: "EGP",
      maximumFractionDigits: 2,
    }).format(n ?? 0);

  if (loading) {
    return (
      <div>
        <PageHeader title={t("dropshipper.orders")} description={t("dropshipper.ordersSub")} />
        <TableSkeleton rows={6} cols={6} />
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title={t("dropshipper.orders")} description={t("dropshipper.ordersSub")} />
        <ErrorState message={error} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={t("dropshipper.orders")}
        description={t("dropshipper.ordersSub")}
        action={
          <Button size="sm" onClick={() => setAddOpen(true)}>
            <Plus className="w-4 h-4" /> {t("dropshipper.addOrder")}
          </Button>
        }
      />

      {/* Status tabs */}
      <div className="flex flex-wrap gap-2 mb-5">
        {STATUS_TABS.map((tab) => {
          const count =
            tab.key === "all"
              ? orders.length
              : orders.filter((o) => o.status === tab.key).length;
          return (
            <button
              key={tab.key}
              onClick={() => setStatusFilter(tab.key)}
              className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-500 transition-colors ${
                statusFilter === tab.key
                  ? "bg-success-50 text-success-700 border border-success-200"
                  : "bg-white text-secondary-600 border border-secondary-200 hover:bg-secondary-50"
              }`}
            >
              {t(tab.labelKey)}
              <span className="text-xs text-secondary-400 tabular-nums">{count}</span>
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <EmptyState title={t("dropshipper.noOrders")} />
      ) : (
        <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-100 bg-secondary-50/50">
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("dropshipper.orderNumber")}
                  </th>
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("dropshipper.customer")}
                  </th>
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("dropshipper.orderStatus")}
                  </th>
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("dropshipper.orderTotal")}
                  </th>
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("dropshipper.earnings")}
                  </th>
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("dropshipper.orderDate")}
                  </th>
                  <th className="text-end font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("common.actions")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-secondary-50">
                {filtered.map((order) => (
                  <tr key={order.id} className="hover:bg-secondary-50/50 transition-colors">
                    <td className="px-4 py-3 font-600 text-secondary-900">
                      {order.order_number}
                    </td>
                    <td className="px-4 py-3">
                      <div className="min-w-0">
                        <p className="text-secondary-900 truncate">{order.customer_name}</p>
                        <p className="text-xs text-secondary-400 truncate">
                          {order.customer_email ?? order.customer_phone ?? "—"}
                        </p>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={statusTone(order.status)} dot>
                        {t(`dropshipper.${order.status}`)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 tabular-nums font-700 text-secondary-900">
                      {formatCurrency(order.total)}
                    </td>
                    <td className="px-4 py-3 tabular-nums text-success-700 font-600">
                      {formatCurrency(order.earnings)}
                    </td>
                    <td className="px-4 py-3 text-secondary-500 text-xs">
                      {formatDate(order.created_at, lang)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => setViewTarget(order)}
                          className="p-1.5 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50 transition-colors"
                          title={t("dropshipper.viewOrder")}
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {order.status !== "cancelled" && order.status !== "delivered" && (
                          <button
                            onClick={() => setCancelTarget(order)}
                            className="p-1.5 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50 transition-colors"
                            title={t("dropshipper.cancelOrder")}
                          >
                            <XCircle className="w-4 h-4" />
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
        title={t("dropshipper.addOrder")}
        description={t("dropshipper.ordersSub")}
        onClose={() => setAddOpen(false)}
        size="xl"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setAddOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button size="sm" loading={saving} onClick={saveOrder}>
              {t("common.save")}
            </Button>
          </>
        }
      >
        <div className="space-y-5">
          {/* Customer */}
          <div>
            <h3 className="text-sm font-700 text-secondary-900 mb-3">{t("dropshipper.customer")}</h3>
            {customers.length > 0 && (
              <Field label={t("dropshipper.selectCustomer")}>
                <Select
                  value={customerId}
                  onChange={(e) => onCustomerChange(e.target.value)}
                  placeholder={t("dropshipper.selectCustomer")}
                  options={customers.map((c) => ({
                    value: c.id,
                    label: `${c.name}${c.phone ? ` · ${c.phone}` : ""}`,
                  }))}
                />
              </Field>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
              <Field label={t("dropshipper.customerName")} required>
                <Input value={customerName} onChange={(e) => setCustomerName(e.target.value)} />
              </Field>
              <Field label={t("dropshipper.customerEmail")}>
                <Input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                />
              </Field>
              <Field label={t("dropshipper.customerPhone")}>
                <Input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} />
              </Field>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-3">
              <Field label={t("dropshipper.shippingAddress")}>
                <Input
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                />
              </Field>
              <Field label={t("dropshipper.shipping")}>
                <Input
                  type="number"
                  value={shippingAmount}
                  onChange={(e) => setShippingAmount(e.target.value)}
                  min="0"
                  step="0.01"
                />
              </Field>
            </div>
          </div>

          {/* Items */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-sm font-700 text-secondary-900">
                {t("dropshipper.orderItems")}
              </h3>
              {catalogItems.length > 0 && (
                <Select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) addOrderItem(e.target.value);
                    e.target.value = "";
                  }}
                  placeholder={t("dropshipper.addOrderItem")}
                  options={catalogItems.map((ci) => ({
                    value: ci.id,
                    label: `${
                      lang === "ar" && ci.source_product?.name_ar
                        ? ci.source_product.name_ar
                        : ci.source_product?.name ?? "—"
                    } — ${formatCurrency(ci.retail_price)}`,
                  }))}
                  className="w-auto max-w-xs text-xs"
                />
              )}
            </div>

            {items.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-8 text-center border border-dashed border-secondary-200 rounded-xl">
                <Package className="w-8 h-8 text-secondary-300 mb-2" />
                <p className="text-sm text-secondary-400">
                  {t("dropshipper.selectCatalogItem")}
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {items.map((it, idx) => (
                  <div
                    key={idx}
                    className="flex items-center gap-3 p-3 rounded-lg border border-secondary-200"
                  >
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-600 text-secondary-900 truncate">
                        {it.product_name}
                      </p>
                      <p className="text-xs text-secondary-400">
                        {formatCurrency(it.retail_price)} × {it.quantity} ={" "}
                        <span className="font-600 text-secondary-600">
                          {formatCurrency(it.retail_price * it.quantity)}
                        </span>
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <label className="text-xs text-secondary-400">{t("dropshipper.quantity")}</label>
                      <Input
                        type="number"
                        value={it.quantity}
                        onChange={(e) =>
                          updateItemQty(idx, parseInt(e.target.value) || 1)
                        }
                        min="1"
                        className="w-16 text-center"
                      />
                      <button
                        onClick={() => removeItem(idx)}
                        className="p-1.5 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Notes */}
          <Field label={t("dropshipper.customerNotes")}>
            <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} />
          </Field>

          {/* Totals */}
          <div className="rounded-xl bg-secondary-50 border border-secondary-200 p-4 space-y-2">
            <TotalLine label={t("dropshipper.subtotal")} value={formatCurrency(computedTotals.subtotal)} />
            <TotalLine label={t("dropshipper.totalCost")} value={formatCurrency(computedTotals.totalCost)} />
            <TotalLine
              label={t("dropshipper.profit")}
              value={formatCurrency(computedTotals.earnings)}
              tone="success"
            />
            <TotalLine label={t("dropshipper.shipping")} value={formatCurrency(computedTotals.shipping)} />
            <div className="border-t border-secondary-200 pt-2 mt-1">
              <TotalLine
                label={t("dropshipper.grandTotal")}
                value={formatCurrency(computedTotals.total)}
                bold
              />
            </div>
          </div>
        </div>
      </Modal>

      {/* View Order Modal */}
      <Modal
        open={!!viewTarget}
        title={viewTarget?.order_number ?? ""}
        description={viewTarget ? formatDate(viewTarget.created_at, lang) : ""}
        onClose={() => setViewTarget(null)}
        size="lg"
        footer={
          <>
            {viewTarget && viewTarget.status !== "cancelled" && viewTarget.status !== "delivered" && (
              <Button
                variant="danger"
                size="sm"
                onClick={() => {
                  setCancelTarget(viewTarget);
                  setViewTarget(null);
                }}
              >
                <XCircle className="w-4 h-4" /> {t("dropshipper.cancelOrder")}
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={() => setViewTarget(null)}>
              {t("common.cancel")}
            </Button>
          </>
        }
      >
        {viewTarget && (
          <div className="space-y-4">
            {/* Customer info */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-secondary-50">
                <p className="text-xs text-secondary-400 uppercase tracking-wide">
                  {t("dropshipper.customer")}
                </p>
                <p className="text-sm font-600 text-secondary-900">{viewTarget.customer_name}</p>
                <p className="text-xs text-secondary-500">
                  {viewTarget.customer_email ?? "—"}
                </p>
                <p className="text-xs text-secondary-500">
                  {viewTarget.customer_phone ?? "—"}
                </p>
              </div>
              <div className="p-3 rounded-lg bg-secondary-50">
                <p className="text-xs text-secondary-400 uppercase tracking-wide">
                  {t("dropshipper.shippingAddress")}
                </p>
                <p className="text-sm text-secondary-700">
                  {viewTarget.shipping_address ?? "—"}
                </p>
              </div>
            </div>

            {/* Items */}
            <div>
              <h3 className="text-sm font-700 text-secondary-900 mb-2">
                {t("dropshipper.orderItems")}
              </h3>
              <div className="divide-y divide-secondary-100 border border-secondary-200 rounded-lg overflow-hidden">
                {(viewTarget.items ?? []).map((item) => (
                  <div key={item.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-600 text-secondary-900 truncate">
                        {item.product_name}
                      </p>
                      <p className="text-xs text-secondary-400">
                        {formatCurrency(item.retail_price)} × {item.quantity}
                      </p>
                    </div>
                    <p className="text-sm font-700 text-secondary-900 tabular-nums">
                      {formatCurrency(item.line_total)}
                    </p>
                  </div>
                ))}
                {(!viewTarget.items || viewTarget.items.length === 0) && (
                  <div className="px-4 py-6 text-center text-sm text-secondary-400">
                    {t("dropshipper.noOrders")}
                  </div>
                )}
              </div>
            </div>

            {/* Totals breakdown */}
            <div className="rounded-xl bg-secondary-50 border border-secondary-200 p-4 space-y-2">
              <TotalLine label={t("dropshipper.subtotal")} value={formatCurrency(viewTarget.subtotal)} />
              <TotalLine
                label={t("dropshipper.totalCost")}
                value={formatCurrency(viewTarget.total_cost)}
              />
              <TotalLine
                label={t("dropshipper.profit")}
                value={formatCurrency(viewTarget.earnings)}
                tone="success"
              />
              <TotalLine
                label={t("dropshipper.shipping")}
                value={formatCurrency(viewTarget.shipping_amount)}
              />
              <div className="border-t border-secondary-200 pt-2 mt-1">
                <TotalLine
                  label={t("dropshipper.grandTotal")}
                  value={formatCurrency(viewTarget.total)}
                  bold
                />
              </div>
            </div>

            {viewTarget.notes && (
              <div className="p-3 rounded-lg bg-secondary-50">
                <p className="text-xs text-secondary-400 uppercase tracking-wide mb-1">
                  {t("dropshipper.customerNotes")}
                </p>
                <p className="text-sm text-secondary-700">{viewTarget.notes}</p>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Cancel Confirm */}
      <ConfirmDialog
        open={!!cancelTarget}
        title={t("dropshipper.cancelOrder")}
        message={`${t("dropshipper.cancelOrder")}: ${cancelTarget?.order_number ?? ""}`}
        confirmLabel={t("dropshipper.cancelOrder")}
        cancelLabel={t("common.cancel")}
        destructive
        loading={cancelling}
        onConfirm={cancelOrder}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}

function TotalLine({
  label,
  value,
  bold,
  tone,
}: {
  label: string;
  value: string;
  bold?: boolean;
  tone?: "success";
}) {
  return (
    <div className="flex items-center justify-between">
      <span
        className={`text-sm ${bold ? "font-700 text-secondary-900" : "font-500 text-secondary-600"}`}
      >
        {label}
      </span>
      <span
        className={`tabular-nums ${bold ? "text-base font-800 text-secondary-900" : "text-sm font-600"} ${
          tone === "success" ? "text-success-700" : "text-secondary-800"
        }`}
      >
        {value}
      </span>
    </div>
  );
}
