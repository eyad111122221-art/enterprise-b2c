import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { formatDate } from "@/lib/formatUtils";
import type {
  CustomerReturn,
  CustomerOrder,
  CustomerOrderItem,
  ReturnType,
  ReturnStatus,
} from "@/lib/types";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Select, Textarea } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { Plus, RotateCcw } from "lucide-react";

type ReturnRow = CustomerReturn & {
  order: Pick<CustomerOrder, "order_number"> | null;
};

type OrderForSelect = CustomerOrder & {
  items: CustomerOrderItem[];
};

const RETURN_TYPES: { key: ReturnType; labelKey: string }[] = [
  { key: "return", labelKey: "customer.return" },
  { key: "refund", labelKey: "customer.refund" },
  { key: "exchange", labelKey: "customer.exchange" },
];

const statusTone = (status: ReturnStatus) =>
  status === "approved"
    ? "success"
    : status === "rejected"
      ? "error"
      : status === "completed"
        ? "primary"
        : "warning";

export default function ReturnsPage() {
  const { profile } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();

  const [returns, setReturns] = useState<ReturnRow[]>([]);
  const [orders, setOrders] = useState<OrderForSelect[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [orderId, setOrderId] = useState("");
  const [itemId, setItemId] = useState("");
  const [returnType, setReturnType] = useState<ReturnType>("return");
  const [reason, setReason] = useState("");

  const load = useCallback(async () => {
    if (!profile?.id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from("customer_returns")
        .select("*, order:customer_orders(order_number)")
        .eq("customer_id", profile.id)
        .order("created_at", { ascending: false });
      if (err) throw err;
      setReturns((data as ReturnRow[]) ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [profile?.id]);

  const loadOrders = useCallback(async () => {
    if (!profile?.id) return;
    try {
      const { data } = await supabase
        .from("customer_orders")
        .select("*, items:customer_order_items(*)")
        .eq("customer_id", profile.id)
        .in("status", ["delivered", "confirmed", "shipped", "processing"]);
      setOrders((data as OrderForSelect[]) ?? []);
    } catch (e) {
      /* error handled */
    }
  }, [profile?.id]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (addOpen) loadOrders();
  }, [addOpen, loadOrders]);

  const selectedOrder = orders.find((o) => o.id === orderId) || null;

  const formatMoney = (n: number) =>
    new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US", {
      maximumFractionDigits: 2,
    }).format(n ?? 0);

  function resetForm() {
    setOrderId("");
    setItemId("");
    setReturnType("return");
    setReason("");
  }

  async function submitReturn() {
    if (!profile?.id || !orderId || !reason.trim()) {
      notify(t("error.requiredFields"), "error");
      return;
    }
    setSaving(true);
    try {
      const { error: err } = await supabase.from("customer_returns").insert({
        customer_id: profile.id,
        order_id: orderId,
        order_item_id: itemId || null,
        type: returnType,
        reason: reason.trim(),
        status: "pending",
      });
      if (err) throw err;
      notify(t("customer.returnSubmitted"), "success");
      resetForm();
      setAddOpen(false);
      load();
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e), "error");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div>
        <PageHeader title={t("customer.returns")} description={t("customer.returnsSub")} />
        <TableSkeleton rows={5} cols={5} />
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title={t("customer.returns")} description={t("customer.returnsSub")} />
        <ErrorState message={error} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={t("customer.returns")}
        description={t("customer.returnsSub")}
        action={
          <Button size="sm" onClick={() => setAddOpen(true)}>
            <Plus className="w-4 h-4" /> {t("customer.newReturn")}
          </Button>
        }
      />

      {returns.length === 0 ? (
        <EmptyState title={t("customer.noReturns")} />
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
                    {t("customer.returnType")}
                  </th>
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("customer.returnReason")}
                  </th>
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("customer.returnStatus")}
                  </th>
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("customer.orderDate")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-secondary-50">
                {returns.map((ret) => (
                  <tr key={ret.id} className="hover:bg-secondary-50/50 transition-colors">
                    <td className="px-4 py-3 font-600 text-secondary-900">
                      {ret.order?.order_number ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone="neutral">
                        {t(
                          ret.type === "return"
                            ? "customer.return"
                            : ret.type === "refund"
                              ? "customer.refund"
                              : "customer.exchange"
                        )}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-secondary-600 max-w-xs">
                      <p className="truncate">{ret.reason}</p>
                      {ret.admin_notes && (
                        <p className="text-xs text-secondary-400 mt-1 truncate">
                          {t("customer.adminNotes")}: {ret.admin_notes}
                        </p>
                      )}
                      {ret.refund_amount > 0 && (
                        <p className="text-xs text-success-700 mt-1">
                          {t("customer.refundAmount")}: {formatMoney(ret.refund_amount)}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={statusTone(ret.status)} dot>
                        {t(
                          ret.status === "pending"
                            ? "customer.returnPending"
                            : ret.status === "approved"
                              ? "customer.returnApproved"
                              : ret.status === "rejected"
                                ? "customer.returnRejected"
                                : "customer.returnCompleted"
                        )}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-secondary-500 text-xs">
                      {formatDate(ret.created_at, lang)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* New Return Modal */}
      <Modal
        open={addOpen}
        title={t("customer.newReturn")}
        description={t("customer.returnsSub")}
        onClose={() => {
          setAddOpen(false);
          resetForm();
        }}
        size="md"
        footer={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setAddOpen(false);
                resetForm();
              }}
            >
              {t("common.cancel")}
            </Button>
            <Button size="sm" loading={saving} onClick={submitReturn}>
              {t("common.save")}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {orders.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-8 text-center border border-dashed border-secondary-200 rounded-xl">
              <RotateCcw className="w-8 h-8 text-secondary-300 mb-2" />
              <p className="text-sm text-secondary-400">{t("customer.noReturns")}</p>
            </div>
          ) : (
            <>
              <Field label={t("customer.selectOrder")} required>
                <Select
                  value={orderId}
                  onChange={(e) => {
                    setOrderId(e.target.value);
                    setItemId("");
                  }}
                  placeholder={t("customer.selectOrder")}
                  options={orders.map((o) => ({
                    value: o.id,
                    label: `${o.order_number} — ${formatDate(o.created_at, lang)}`,
                  }))}
                />
              </Field>

              {selectedOrder && selectedOrder.items && selectedOrder.items.length > 0 && (
                <Field label={t("customer.selectItem")}>
                  <Select
                    value={itemId}
                    onChange={(e) => setItemId(e.target.value)}
                    placeholder={t("customer.selectItem")}
                    options={[
                      { value: "", label: "—" },
                      ...selectedOrder.items.map((it) => ({
                        value: it.id,
                        label: `${it.product_name} ×${it.quantity}`,
                      })),
                    ]}
                  />
                </Field>
              )}

              <Field label={t("customer.returnType")} required>
                <Select
                  value={returnType}
                  onChange={(e) => setReturnType(e.target.value as ReturnType)}
                  options={RETURN_TYPES.map((rt) => ({
                    value: rt.key,
                    label: t(rt.labelKey),
                  }))}
                />
              </Field>

              <Field label={t("customer.returnReason")} required>
                <Textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={4}
                />
              </Field>
            </>
          )}
        </div>
      </Modal>
    </div>
  );
}
