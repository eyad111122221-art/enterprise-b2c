import { useEffect, useMemo, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { formatDate } from "@/lib/formatUtils";
import type {
  CustomerOrder,
  CustomerOrderItem,
  CustomerOrderStatus,
  PaymentStatus,
  Currency,
} from "@/lib/types";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { Eye, XCircle, ShoppingBag, RotateCcw } from "lucide-react";

type OrderRow = CustomerOrder & {
  items: CustomerOrderItem[];
  currency: Currency | null;
};

const STATUS_TABS: { key: CustomerOrderStatus | "all"; labelKey: string }[] = [
  { key: "all", labelKey: "customer.allOrders" },
  { key: "pending", labelKey: "customer.pending" },
  { key: "confirmed", labelKey: "customer.confirmed" },
  { key: "processing", labelKey: "customer.processing" },
  { key: "shipped", labelKey: "customer.shipped" },
  { key: "delivered", labelKey: "customer.delivered" },
  { key: "cancelled", labelKey: "customer.cancelled" },
  { key: "returned", labelKey: "customer.returned" },
];

const statusTone = (status: string) =>
  status === "delivered"
    ? "success"
    : status === "cancelled"
      ? "error"
      : status === "returned"
        ? "error"
        : status === "pending"
          ? "warning"
          : status === "shipped"
            ? "accent"
            : "primary";

const paymentTone = (status: PaymentStatus) =>
  status === "paid"
    ? "success"
    : status === "refunded"
      ? "error"
      : status === "pending"
        ? "warning"
        : "error";

export default function CustomerOrdersPage() {
  const { profile } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();

  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<CustomerOrderStatus | "all">("all");

  const [viewTarget, setViewTarget] = useState<OrderRow | null>(null);
  const [cancelTarget, setCancelTarget] = useState<OrderRow | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [reordering, setReordering] = useState(false);

  const load = useCallback(async () => {
    if (!profile?.id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from("customer_orders")
        .select("*, items:customer_order_items(*), currency:currencies(code, symbol)")
        .eq("customer_id", profile.id)
        .order("created_at", { ascending: false });
      if (err) throw err;
      setOrders((data as OrderRow[]) ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [profile?.id]);

  useEffect(() => {
    load();
  }, [load]);

  const filtered = useMemo(() => {
    if (statusFilter === "all") return orders;
    return orders.filter((o) => o.status === statusFilter);
  }, [orders, statusFilter]);

  const formatNumber = (n: number) =>
    new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US", {
      maximumFractionDigits: 2,
    }).format(n ?? 0);

  const formatMoney = (n: number, row?: OrderRow) => {
    const symbol = row?.currency?.symbol ?? "";
    return `${symbol}${formatNumber(n)}`;
  };

  async function cancelOrder() {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const { error: err } = await supabase
        .from("customer_orders")
        .update({ status: "cancelled", updated_at: new Date().toISOString() })
        .eq("id", cancelTarget.id);
      if (err) throw err;
      setOrders((prev) =>
        prev.map((o) => (o.id === cancelTarget.id ? { ...o, status: "cancelled" } : o))
      );
      if (viewTarget?.id === cancelTarget.id) {
        setViewTarget({ ...viewTarget, status: "cancelled" });
      }
      notify(t("customer.cancelOrder") + " ✓", "info");
      setCancelTarget(null);
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e), "error");
    } finally {
      setCancelling(false);
    }
  }

  async function reorder(order: OrderRow) {
    if (!profile?.id || !order.items || order.items.length === 0) return;
    setReordering(true);
    try {
      const rows = order.items.map((it) => ({
        customer_id: profile.id,
        product_id: it.product_id,
        factory_id: it.factory_id,
        quantity: it.quantity,
        unit_price: it.unit_price,
      }));
      const { error: err } = await supabase.from("customer_cart").insert(rows);
      if (err) throw err;
      notify(t("customer.reorder") + " ✓", "success");
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e), "error");
    } finally {
      setReordering(false);
    }
  }

  if (loading) {
    return (
      <div>
        <PageHeader title={t("customer.orders")} description={t("customer.ordersSub")} />
        <TableSkeleton rows={6} cols={6} />
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title={t("customer.orders")} description={t("customer.ordersSub")} />
        <ErrorState message={error} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title={t("customer.orders")} description={t("customer.ordersSub")} />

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
                  ? "bg-primary-50 text-primary-700 border border-primary-200"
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
        <EmptyState title={t("customer.noOrders")} />
      ) : (
        <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-100 bg-secondary-50/50">
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("customer.orderNumber")}
                  </th>
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("customer.orderDate")}
                  </th>
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("customer.orderItems")}
                  </th>
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("customer.orderStatus")}
                  </th>
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("customer.paymentStatus")}
                  </th>
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("customer.orderTotal")}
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
                    <td className="px-4 py-3 text-secondary-500 text-xs">
                      {formatDate(order.created_at, lang)}
                    </td>
                    <td className="px-4 py-3 text-secondary-600 tabular-nums">
                      {order.items?.length ?? 0}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={statusTone(order.status)} dot>
                        {t(`customer.${order.status}`)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={paymentTone(order.payment_status)} dot>
                        {t(`customer.${order.payment_status}`)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 tabular-nums font-700 text-secondary-900">
                      {formatMoney(order.total, order)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => setViewTarget(order)}
                          className="p-1.5 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50 transition-colors"
                          title={t("customer.viewDetails")}
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {(order.status === "pending" || order.status === "confirmed") && (
                          <button
                            onClick={() => setCancelTarget(order)}
                            className="p-1.5 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50 transition-colors"
                            title={t("customer.cancelOrder")}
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

      {/* View Order Modal */}
      <Modal
        open={!!viewTarget}
        title={viewTarget?.order_number ?? ""}
        description={viewTarget ? formatDate(viewTarget.created_at, lang) : ""}
        onClose={() => setViewTarget(null)}
        size="lg"
        footer={
          <>
            {viewTarget && (viewTarget.items?.length ?? 0) > 0 && (
              <Button
                variant="secondary"
                size="sm"
                loading={reordering}
                onClick={() => reorder(viewTarget)}
              >
                <RotateCcw className="w-4 h-4" /> {t("customer.reorder")}
              </Button>
            )}
            {viewTarget &&
              (viewTarget.status === "pending" || viewTarget.status === "confirmed") && (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    setCancelTarget(viewTarget);
                    setViewTarget(null);
                  }}
                >
                  <XCircle className="w-4 h-4" /> {t("customer.cancelOrder")}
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
            {/* Status & payment */}
            <div className="flex flex-wrap gap-2">
              <Badge tone={statusTone(viewTarget.status)} dot>
                {t(`customer.${viewTarget.status}`)}
              </Badge>
              <Badge tone={paymentTone(viewTarget.payment_status)} dot>
                {t(`customer.${viewTarget.payment_status}`)}
              </Badge>
            </div>

            {/* Shipping address */}
            <div className="p-3 rounded-lg bg-secondary-50">
              <p className="text-xs text-secondary-400 uppercase tracking-wide mb-1">
                {t("customer.shippingAddress")}
              </p>
              <p className="text-sm text-secondary-700">
                {viewTarget.shipping_address_snapshot
                  ? formatAddressSnapshot(viewTarget.shipping_address_snapshot)
                  : viewTarget.shipping_address_snapshot ?? "—"}
              </p>
            </div>

            {/* Items */}
            <div>
              <h3 className="text-sm font-700 text-secondary-900 mb-2">
                {t("customer.orderItems")}
              </h3>
              <div className="divide-y divide-secondary-100 border border-secondary-200 rounded-lg overflow-hidden">
                {(viewTarget.items ?? []).map((item) => (
                  <div key={item.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="w-12 h-12 rounded-lg bg-secondary-100 overflow-hidden shrink-0 flex items-center justify-center">
                      {item.product_image ? (
                        <img
                          src={item.product_image}
                          alt={item.product_name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ShoppingBag className="w-5 h-5 text-secondary-300" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-600 text-secondary-900 truncate">
                        {item.product_name}
                      </p>
                      <p className="text-xs text-secondary-400 tabular-nums">
                        {formatNumber(item.quantity)} × {formatMoney(item.unit_price, viewTarget)} ={" "}
                        <span className="font-600 text-secondary-600">
                          {formatMoney(item.line_total, viewTarget)}
                        </span>
                      </p>
                    </div>
                  </div>
                ))}
                {(!viewTarget.items || viewTarget.items.length === 0) && (
                  <div className="px-4 py-6 text-center text-sm text-secondary-400">
                    {t("customer.noOrders")}
                  </div>
                )}
              </div>
            </div>

            {/* Totals breakdown */}
            <div className="rounded-xl bg-secondary-50 border border-secondary-200 p-4 space-y-2">
              <TotalLine
                label={t("customer.subtotal")}
                value={formatMoney(viewTarget.subtotal, viewTarget)}
              />
              <TotalLine
                label={t("customer.shipping")}
                value={formatMoney(viewTarget.shipping_amount, viewTarget)}
              />
              {viewTarget.discount_amount > 0 && (
                <TotalLine
                  label={t("customer.discount")}
                  value={`- ${formatMoney(viewTarget.discount_amount, viewTarget)}`}
                />
              )}
              <div className="border-t border-secondary-200 pt-2 mt-1">
                <TotalLine
                  label={t("customer.grandTotal")}
                  value={formatMoney(viewTarget.total, viewTarget)}
                  bold
                />
              </div>
            </div>

            {viewTarget.notes && (
              <div className="p-3 rounded-lg bg-secondary-50">
                <p className="text-xs text-secondary-400 uppercase tracking-wide mb-1">
                  {t("customer.notes")}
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
        title={t("customer.cancelOrder")}
        message={`${t("customer.cancelOrder")}: ${cancelTarget?.order_number ?? ""}`}
        confirmLabel={t("common.confirm")}
        cancelLabel={t("common.cancel")}
        destructive
        loading={cancelling}
        onConfirm={cancelOrder}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}

function formatAddressSnapshot(snapshot: Record<string, unknown> | null): string {
  if (!snapshot) return "—";
  const parts = [
    snapshot.recipient_name,
    snapshot.address_line1,
    snapshot.address_line2,
    snapshot.city,
    snapshot.governorate,
    snapshot.country,
    snapshot.postal_code,
    snapshot.phone,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : "—";
}

function TotalLine({
  label,
  value,
  bold,
}: {
  label: string;
  value: string;
  bold?: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <span
        className={`text-sm ${bold ? "font-700 text-secondary-900" : "font-500 text-secondary-600"}`}
      >
        {label}
      </span>
      <span
        className={`tabular-nums ${
          bold ? "text-base font-800 text-secondary-900" : "text-sm font-600 text-secondary-800"
        }`}
      >
        {value}
      </span>
    </div>
  );
}
