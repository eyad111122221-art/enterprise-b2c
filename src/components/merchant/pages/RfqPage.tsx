import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { supabase } from "@/lib/supabase";
import { createOrderEvent } from "@/lib/orderUtils";
import type {
  Rfq,
  RfqItem,
  RfqResponse,
  RfqResponseItem,
  RfqStatus,
  RfqResponseStatus,
  Profile,
  MerchantOrder,
} from "@/lib/types";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Input, Field, Select, Textarea } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { Plus, Eye, Send, FileDown, Check, X, Trash2, CheckCircle2, ArrowRight } from "lucide-react";

const STATUS_VALUES: RfqStatus[] = [
  "draft",
  "sent",
  "responded",
  "accepted",
  "rejected",
  "expired",
  "cancelled",
  "converted",
];

const STATUS_TONE: Record<RfqStatus, "neutral" | "primary" | "success" | "warning" | "error" | "accent"> = {
  draft: "neutral",
  sent: "primary",
  responded: "accent",
  accepted: "success",
  rejected: "error",
  expired: "warning",
  cancelled: "neutral",
  converted: "accent",
};

interface RfqItemDraft {
  product_name: string;
  quantity: string;
  target_price: string;
  specifications: string;
}

const emptyItem: RfqItemDraft = {
  product_name: "",
  quantity: "1",
  target_price: "",
  specifications: "",
};

interface RfqForm {
  title: string;
  factory_id: string;
  description: string;
  expected_delivery_date: string;
  notes: string;
}

const emptyForm: RfqForm = {
  title: "",
  factory_id: "",
  description: "",
  expected_delivery_date: "",
  notes: "",
};

// Response item joined with its source rfq_item (product name + quantity)
type ResponseItemWithRfqItem = RfqResponseItem & { rfq_item: RfqItem | null };

export default function RfqPage() {
  const { profile, merchantEmployee } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();

  const merchantId = profile?.account_type === "merchant" ? profile.id : merchantEmployee?.merchant_id;

  const [rfqs, setRfqs] = useState<Rfq[]>([]);
  const [factories, setFactories] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<RfqStatus | "all">("all");

  // Add modal
  const [addOpen, setAddOpen] = useState(false);
  const [form, setForm] = useState<RfqForm>(emptyForm);
  const [items, setItems] = useState<RfqItemDraft[]>([{ ...emptyItem }]);
  const [saving, setSaving] = useState(false);

  // View modal
  const [viewRfq, setViewRfq] = useState<Rfq | null>(null);
  const [viewItems, setViewItems] = useState<RfqItem[]>([]);
  const [viewResponse, setViewResponse] = useState<RfqResponse | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Actions
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [converting, setConverting] = useState(false);
  const [cancelTarget, setCancelTarget] = useState<Rfq | null>(null);
  const [convertTarget, setConvertTarget] = useState<{ rfq: Rfq; response: RfqResponse } | null>(null);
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
    // Approved factory profiles the merchant can send RFQs to
    const { data } = await supabase
      .from("profiles")
      .select("*")
      .eq("account_type", "factory")
      .eq("approval_status", "approved")
      .eq("is_active", true)
      .order("company_name", { ascending: true });
    setFactories((data as Profile[]) ?? []);
  }

  async function loadRfqs() {
    setLoading(true);
    setError(null);
    const { data, error } = await supabase
      .from("rfqs")
      .select("*, factory:profiles!factory_id(*), currency:currencies(*)")
      .eq("merchant_id", merchantId)
      .order("created_at", { ascending: false });
    if (error) {
      setError(error.message);
    } else {
      setRfqs((data as Rfq[]) ?? []);
    }
    setLoading(false);
  }

  async function loadAll() {
    await Promise.all([loadRfqs(), loadFactories()]);
  }

  const filtered = useMemo(() => {
    if (statusFilter === "all") return rfqs;
    return rfqs.filter((r) => r.status === statusFilter);
  }, [rfqs, statusFilter]);

  const statusCounts = useMemo(() => {
    const counts: Record<string, number> = { all: rfqs.length };
    STATUS_VALUES.forEach((s) => (counts[s] = rfqs.filter((r) => r.status === s).length));
    return counts;
  }, [rfqs]);

  const fmtDate = (iso?: string | null) =>
    iso ? new Date(iso).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US", { day: "numeric", month: "short", year: "numeric" }) : "—";

  const fmtMoney = (n: number) =>
    new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US", { maximumFractionDigits: 2 }).format(n ?? 0);

  async function generateRfqNumber(): Promise<string> {
    const { count } = await supabase
      .from("rfqs")
      .select("*", { count: "exact", head: true })
      .eq("merchant_id", merchantId);
    const next = (count ?? 0) + 1;
    return `RFQ-${String(next).padStart(3, "0")}`;
  }

  function openAdd() {
    setForm(emptyForm);
    setItems([{ ...emptyItem }]);
    setAddOpen(true);
  }

  function addRow() {
    setItems((prev) => [...prev, { ...emptyItem }]);
  }

  function removeRow(idx: number) {
    setItems((prev) => (prev.length === 1 ? prev : prev.filter((_, i) => i !== idx)));
  }

  function updateRow(idx: number, patch: Partial<RfqItemDraft>) {
    setItems((prev) => prev.map((it, i) => (i === idx ? { ...it, ...patch } : it)));
  }

  async function handleSave() {
    if (!merchantId || !form.title.trim() || !form.factory_id) {
      notify(t("error.requiredFields"), "error");
      return;
    }
    const validItems = items.filter((it) => it.product_name.trim());
    if (validItems.length === 0) {
      notify(t("merchant.addRfqItem"), "error");
      return;
    }
    setSaving(true);
    try {
      const rfqNumber = await generateRfqNumber();
      const { data: rfqRow, error: rfqErr } = await supabase
        .from("rfqs")
        .insert({
          rfq_number: rfqNumber,
          merchant_id: merchantId,
          factory_id: form.factory_id,
          status: "draft",
          title: form.title.trim(),
          description: form.description.trim() || null,
          expected_delivery_date: form.expected_delivery_date || null,
          notes: form.notes.trim() || null,
        })
        .select("*")
        .single();
      if (rfqErr) throw rfqErr;
      const rfq = rfqRow as Rfq;

      const itemPayload = validItems.map((it) => ({
        rfq_id: rfq.id,
        product_name: it.product_name.trim(),
        quantity: Number(it.quantity) || 0,
        target_price: it.target_price ? Number(it.target_price) : null,
        specifications: it.specifications.trim() || null,
      }));
      const { error: itemErr } = await supabase.from("rfq_items").insert(itemPayload);
      if (itemErr) throw itemErr;

      notify(t("common.save"), "success");
      setAddOpen(false);
      await loadRfqs();
    } catch (e) {
      notify(e instanceof Error ? e.message : t("error.generic"), "error");
    } finally {
      setSaving(false);
    }
  }

  async function openView(rfq: Rfq) {
    setViewRfq(rfq);
    setViewItems([]);
    setViewResponse(null);
    setLoadingDetail(true);
    try {
      const [itemsRes, respRes] = await Promise.all([
        supabase.from("rfq_items").select("*").eq("rfq_id", rfq.id).order("created_at", { ascending: true }),
        supabase.from("rfq_responses").select("*").eq("rfq_id", rfq.id).maybeSingle(),
      ]);
      if (itemsRes.error) throw itemsRes.error;
      setViewItems((itemsRes.data as RfqItem[]) ?? []);
      setViewResponse((respRes.data as RfqResponse) ?? null);
    } catch (e) {
      notify(e instanceof Error ? e.message : t("error.generic"), "error");
    } finally {
      setLoadingDetail(false);
    }
  }

  async function handleSend() {
    if (!viewRfq) return;
    setActionLoading("send");
    try {
      const { error } = await supabase
        .from("rfqs")
        .update({ status: "sent", updated_at: new Date().toISOString() })
        .eq("id", viewRfq.id);
      if (error) throw error;
      notify(t("merchant.rfqSent"), "success");
      setViewRfq({ ...viewRfq, status: "sent" });
      await loadRfqs();
    } catch (e) {
      notify(e instanceof Error ? e.message : t("error.generic"), "error");
    } finally {
      setActionLoading(null);
    }
  }

  async function handleResponseAction(action: "accepted" | "declined") {
    if (!viewRfq || !viewResponse) return;
    setActionLoading(action);
    try {
      const now = new Date().toISOString();
      const newRespStatus: RfqResponseStatus = action === "accepted" ? "accepted" : "declined";
      const newRfqStatus: RfqStatus = action === "accepted" ? "accepted" : "rejected";
      const { error: rErr } = await supabase
        .from("rfq_responses")
        .update({ status: newRespStatus, updated_at: now })
        .eq("id", viewResponse.id);
      if (rErr) throw rErr;
      const { error: qErr } = await supabase
        .from("rfqs")
        .update({ status: newRfqStatus, updated_at: now })
        .eq("id", viewRfq.id);
      if (qErr) throw qErr;
      notify(action === "accepted" ? t("merchant.rfqAccepted") : t("merchant.rfqDeclined"), "success");
      setViewRfq({ ...viewRfq, status: newRfqStatus });
      setViewResponse({ ...viewResponse, status: newRespStatus });
      await loadRfqs();
    } catch (e) {
      notify(e instanceof Error ? e.message : t("error.generic"), "error");
    } finally {
      setActionLoading(null);
    }
  }

  // Convert an accepted RFQ quote into a merchant order using the factory's
  // response item prices (not the RFQ target prices).
  async function handleConvertToOrder(rfq: Rfq, response: RfqResponse) {
    if (rfq.status !== "accepted" || response.status !== "accepted") return;
    setConvertTarget({ rfq, response });
  }

  async function confirmConvertOrder() {
    if (!convertTarget) return;
    const { rfq, response } = convertTarget;
    setConverting(true);
    try {
      // Fetch the factory's response line items, joining the source RFQ item for
      // product name and quantity.
      const { data: respItems, error: respItemsErr } = await supabase
        .from("rfq_response_items")
        .select("*, rfq_item:rfq_items!rfq_item_id(*)")
        .eq("response_id", response.id)
        .order("created_at", { ascending: true });
      if (respItemsErr) throw respItemsErr;
      const responseItems = (respItems ?? []) as ResponseItemWithRfqItem[];

      // Subtotal from response item prices * quantities
      const subtotal = responseItems.reduce(
        (sum, it) => sum + (it.unit_price ?? 0) * (it.rfq_item?.quantity ?? 0),
        0,
      );

      // Generate order number: MO-XXX (count existing merchant orders + 1)
      const { count } = await supabase
        .from("merchant_orders")
        .select("*", { count: "exact", head: true })
        .eq("merchant_id", rfq.merchant_id);
      const orderNumber = `MO-${String((count ?? 0) + 1).padStart(3, "0")}`;

      // Create the merchant order
      const { data: orderRow, error: orderErr } = await supabase
        .from("merchant_orders")
        .insert({
          order_number: orderNumber,
          merchant_id: rfq.merchant_id,
          factory_id: rfq.factory_id,
          status: "pending",
          subtotal,
          tax_amount: 0,
          shipping_amount: 0,
          total: subtotal,
          currency_id: rfq.currency_id ?? null,
          rfq_id: rfq.id,
          notes: `Converted from RFQ ${rfq.rfq_number}`,
        })
        .select("*")
        .single();
      if (orderErr) throw orderErr;
      const order = orderRow as MerchantOrder;

      // Create merchant_order_items from the RFQ response items
      const itemPayload = responseItems.map((it) => {
        const qty = it.rfq_item?.quantity ?? 0;
        const unitPrice = it.unit_price ?? 0;
        return {
          order_id: order.id,
          product_name: it.rfq_item?.product_name ?? "",
          quantity: qty,
          unit_price: unitPrice,
          line_total: unitPrice * qty,
        };
      });
      if (itemPayload.length > 0) {
        const { error: itemErr } = await supabase.from("merchant_order_items").insert(itemPayload);
        if (itemErr) throw itemErr;
      }

      // Update the RFQ status to "converted"
      const { error: rfqErr } = await supabase
        .from("rfqs")
        .update({ status: "converted", updated_at: new Date().toISOString() })
        .eq("id", rfq.id);
      if (rfqErr) throw rfqErr;

      // Create an order event
      await createOrderEvent("merchant", order.id, "created", t("order.eventCreated"));

      notify(t("order.quoteConverted"), "success");
      setViewRfq(null);
      setConvertTarget(null);
      await loadRfqs();
    } catch (e) {
      notify(e instanceof Error ? e.message : t("error.generic"), "error");
    } finally {
      setConverting(false);
    }
  }

  async function confirmCancel() {
    if (!cancelTarget) return;
    setCanceling(true);
    try {
      const { error } = await supabase
        .from("rfqs")
        .update({ status: "cancelled", updated_at: new Date().toISOString() })
        .eq("id", cancelTarget.id);
      if (error) throw error;
      notify(t("merchant.cancelled"), "success");
      setCancelTarget(null);
      await loadRfqs();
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

  if (loading) {
    return (
      <div>
        <PageHeader title={t("merchant.rfq")} description={t("merchant.rfqSub")} />
        <TableSkeleton rows={6} cols={5} />
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title={t("merchant.rfq")} description={t("merchant.rfqSub")} />
        <ErrorState message={error} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={t("merchant.rfq")}
        description={t("merchant.rfqSub")}
        action={
          <Button onClick={openAdd} size="sm">
            <Plus className="w-4 h-4" /> {t("merchant.addRfq")}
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
            title={t("merchant.rfq")}
            action={
              <Button onClick={openAdd} size="sm">
                <Plus className="w-4 h-4" /> {t("merchant.addRfq")}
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
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("merchant.rfqNumber")}</th>
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("merchant.rfqTitle")}</th>
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("merchant.rfqFactory")}</th>
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("merchant.rfqStatus")}</th>
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("common.date")}</th>
                  <th className="px-4 py-3 text-end font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("common.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-secondary-50">
                {filtered.map((rfq) => (
                  <tr key={rfq.id} className="hover:bg-secondary-50/50 transition-colors">
                    <td className="px-4 py-3 font-600 text-secondary-900">{rfq.rfq_number}</td>
                    <td className="px-4 py-3 text-secondary-700">{rfq.title}</td>
                    <td className="px-4 py-3 text-secondary-700">
                      {rfq.factory?.company_name || rfq.factory?.full_name || rfq.factory?.email || "—"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5">
                        {rfq.status === "converted" && <CheckCircle2 className="w-4 h-4 text-success-600 shrink-0" />}
                        <Badge tone={STATUS_TONE[rfq.status]} dot>
                          {t(`merchant.${rfq.status}`)}
                        </Badge>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-secondary-500">{fmtDate(rfq.created_at)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => openView(rfq)}
                          className="p-2 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50"
                          title={t("merchant.viewRfq")}
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {rfq.status !== "cancelled" && rfq.status !== "accepted" && rfq.status !== "rejected" && rfq.status !== "converted" && (
                          <button
                            onClick={() => setCancelTarget(rfq)}
                            className="p-2 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50"
                            title={t("common.delete")}
                          >
                            <Trash2 className="w-4 h-4" />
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

      {/* Add RFQ Modal */}
      <Modal
        open={addOpen}
        title={t("merchant.addRfq")}
        description={t("merchant.rfqSub")}
        size="xl"
        onClose={() => setAddOpen(false)}
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setAddOpen(false)} disabled={saving}>
              {t("common.cancel")}
            </Button>
            <Button size="sm" onClick={handleSave} loading={saving} disabled={!form.title.trim() || !form.factory_id}>
              {t("common.save")}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={t("merchant.rfqTitle")} required>
              <Input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
            </Field>
            <Field label={t("merchant.rfqFactory")} required>
              <Select
                value={form.factory_id}
                options={factoryOptions}
                placeholder="—"
                onChange={(e) => setForm({ ...form, factory_id: e.target.value })}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label={t("merchant.rfqSub")}>
                <Textarea rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              </Field>
            </div>
            <Field label={t("merchant.rfqExpectedDelivery")}>
              <Input
                type="date"
                value={form.expected_delivery_date}
                onChange={(e) => setForm({ ...form, expected_delivery_date: e.target.value })}
              />
            </Field>
            <div className="sm:col-span-2">
              <Field label={t("common.notes")}>
                <Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              </Field>
            </div>
          </div>

          {/* Items */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <p className="block text-xs font-600 text-secondary-700 uppercase tracking-wide">{t("merchant.rfqItems")}</p>
              <Button variant="outline" size="sm" onClick={addRow}>
                <Plus className="w-3.5 h-3.5" /> {t("merchant.addRfqItem")}
              </Button>
            </div>
            <div className="space-y-2">
              {items.map((it, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2 items-start bg-secondary-50 rounded-xl p-3 border border-secondary-200">
                  <div className="col-span-12 sm:col-span-4">
                    <Field label={t("merchant.productName")}>
                      <Input value={it.product_name} onChange={(e) => updateRow(idx, { product_name: e.target.value })} />
                    </Field>
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <Field label={t("merchant.quantity")}>
                      <Input type="number" min="1" value={it.quantity} onChange={(e) => updateRow(idx, { quantity: e.target.value })} />
                    </Field>
                  </div>
                  <div className="col-span-4 sm:col-span-2">
                    <Field label={t("merchant.targetPrice")}>
                      <Input type="number" min="0" step="0.01" value={it.target_price} onChange={(e) => updateRow(idx, { target_price: e.target.value })} />
                    </Field>
                  </div>
                  <div className="col-span-4 sm:col-span-3">
                    <Field label={t("merchant.specifications")}>
                      <Input value={it.specifications} onChange={(e) => updateRow(idx, { specifications: e.target.value })} />
                    </Field>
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
          </div>
        </div>
      </Modal>

      {/* View RFQ Modal */}
      <Modal
        open={!!viewRfq}
        title={viewRfq ? `${t("merchant.viewRfq")} · ${viewRfq.rfq_number}` : t("merchant.viewRfq")}
        description={viewRfq ? viewRfq.title : undefined}
        size="xl"
        onClose={() => setViewRfq(null)}
        footer={
          viewRfq && (
            <div className="flex items-center justify-between w-full flex-wrap gap-2">
              <div className="flex flex-wrap gap-1.5">
                {viewRfq.status === "draft" && (
                  <Button size="sm" variant="primary" onClick={handleSend} loading={actionLoading === "send"}>
                    <Send className="w-3.5 h-3.5" /> {t("merchant.sendRfq")}
                  </Button>
                )}
                {viewRfq.status === "responded" && viewResponse && (
                  <>
                    <Button size="sm" variant="success" onClick={() => handleResponseAction("accepted")} loading={actionLoading === "accepted"}>
                      <Check className="w-3.5 h-3.5" /> {t("merchant.acceptResponse")}
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => handleResponseAction("declined")} loading={actionLoading === "declined"}>
                      <X className="w-3.5 h-3.5" /> {t("merchant.declineResponse")}
                    </Button>
                  </>
                )}
                {/* Convert accepted quote to order */}
                {viewRfq.status !== "converted" && viewResponse?.status === "accepted" && (
                  <Button size="sm" onClick={() => handleConvertToOrder(viewRfq, viewResponse)} loading={converting}>
                    <ArrowRight className="w-4 h-4" />
                    {t("order.quoteToOrder")}
                  </Button>
                )}
                {viewRfq.status === "converted" && (
                  <Button size="sm" variant="outline" disabled>
                    <CheckCircle2 className="w-4 h-4" /> {t("order.quoteConverted")}
                  </Button>
                )}
              </div>
              <Button variant="outline" size="sm" onClick={() => setViewRfq(null)}>
                {t("common.cancel")}
              </Button>
            </div>
          )
        }
      >
        {viewRfq && (
          <div className="space-y-5">
            {/* RFQ info */}
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-secondary-50 p-3">
                <p className="text-xs text-secondary-400 uppercase tracking-wide">{t("merchant.rfqFactory")}</p>
                <p className="text-sm font-600 text-secondary-900 mt-1">
                  {viewRfq.factory?.company_name || viewRfq.factory?.full_name || viewRfq.factory?.email || "—"}
                </p>
              </div>
              <div className="rounded-lg bg-secondary-50 p-3">
                <p className="text-xs text-secondary-400 uppercase tracking-wide">{t("merchant.rfqStatus")}</p>
                <p className="text-sm font-600 text-secondary-900 mt-1">
                  <Badge tone={STATUS_TONE[viewRfq.status]} dot>
                    {t(`merchant.${viewRfq.status}`)}
                  </Badge>
                </p>
              </div>
              <div className="rounded-lg bg-secondary-50 p-3">
                <p className="text-xs text-secondary-400 uppercase tracking-wide">{t("merchant.rfqExpectedDelivery")}</p>
                <p className="text-sm font-600 text-secondary-900 mt-1">{fmtDate(viewRfq.expected_delivery_date)}</p>
              </div>
              <div className="rounded-lg bg-secondary-50 p-3">
                <p className="text-xs text-secondary-400 uppercase tracking-wide">{t("common.date")}</p>
                <p className="text-sm font-600 text-secondary-900 mt-1">{fmtDate(viewRfq.created_at)}</p>
              </div>
              {viewRfq.description && (
                <div className="col-span-2 rounded-lg bg-secondary-50 p-3">
                  <p className="text-xs text-secondary-400 uppercase tracking-wide">{t("merchant.rfqSub")}</p>
                  <p className="text-sm text-secondary-700 mt-1">{viewRfq.description}</p>
                </div>
              )}
              {viewRfq.notes && (
                <div className="col-span-2 rounded-lg bg-secondary-50 p-3">
                  <p className="text-xs text-secondary-400 uppercase tracking-wide">{t("common.notes")}</p>
                  <p className="text-sm text-secondary-700 mt-1">{viewRfq.notes}</p>
                </div>
              )}
            </div>

            {/* Items */}
            <div>
              <h3 className="text-sm font-700 text-secondary-900 mb-2">{t("merchant.rfqItems")}</h3>
              {loadingDetail ? (
                <div className="space-y-2">
                  {Array.from({ length: 2 }).map((_, i) => (
                    <div key={i} className="skeleton h-14 rounded-lg" />
                  ))}
                </div>
              ) : viewItems.length === 0 ? (
                <p className="text-sm text-secondary-400 py-6 text-center">{t("merchant.noResponse")}</p>
              ) : (
                <div className="rounded-lg border border-secondary-200 overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-secondary-100 bg-secondary-50/50">
                        <th className="px-3 py-2 text-start font-600 text-secondary-500 uppercase text-xs">{t("merchant.productName")}</th>
                        <th className="px-3 py-2 text-end font-600 text-secondary-500 uppercase text-xs">{t("merchant.quantity")}</th>
                        <th className="px-3 py-2 text-end font-600 text-secondary-500 uppercase text-xs">{t("merchant.targetPrice")}</th>
                        <th className="px-3 py-2 text-start font-600 text-secondary-500 uppercase text-xs">{t("merchant.specifications")}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-secondary-50">
                      {viewItems.map((item) => (
                        <tr key={item.id}>
                          <td className="px-3 py-2.5 font-600 text-secondary-900">{item.product_name}</td>
                          <td className="px-3 py-2.5 text-end tabular-nums text-secondary-600">{item.quantity}</td>
                          <td className="px-3 py-2.5 text-end tabular-nums text-secondary-600">{fmtMoney(item.target_price ?? 0)}</td>
                          <td className="px-3 py-2.5 text-secondary-600">{item.specifications || "—"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Factory response */}
            <div>
              <h3 className="text-sm font-700 text-secondary-900 mb-2">{t("merchant.rfqResponse")}</h3>
              {!viewResponse ? (
                <p className="text-sm text-secondary-400 py-4 text-center rounded-lg border border-dashed border-secondary-200">
                  {t("merchant.noResponse")}
                </p>
              ) : (
                <div className="rounded-lg border border-secondary-200 p-4 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <p className="text-xs text-secondary-400 uppercase tracking-wide">{t("merchant.responseTotal")}</p>
                      <p className="text-sm font-700 text-secondary-900 mt-1">{fmtMoney(viewResponse.total_price)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-secondary-400 uppercase tracking-wide">{t("merchant.responseDelivery")}</p>
                      <p className="text-sm font-600 text-secondary-900 mt-1">
                        {viewResponse.delivery_days ? `${viewResponse.delivery_days} ${t("common.days")}` : "—"}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-secondary-400 uppercase tracking-wide">{t("merchant.responseValidUntil")}</p>
                      <p className="text-sm font-600 text-secondary-900 mt-1">{fmtDate(viewResponse.valid_until)}</p>
                    </div>
                    <div>
                      <p className="text-xs text-secondary-400 uppercase tracking-wide">{t("merchant.rfqStatus")}</p>
                      <p className="text-sm font-600 mt-1">
                        <Badge tone={viewResponse.status === "accepted" ? "success" : viewResponse.status === "declined" ? "error" : "accent"} dot>
                          {viewResponse.status}
                        </Badge>
                      </p>
                    </div>
                  </div>
                  {viewResponse.notes && (
                    <div>
                      <p className="text-xs text-secondary-400 uppercase tracking-wide">{t("common.notes")}</p>
                      <p className="text-sm text-secondary-700 mt-1">{viewResponse.notes}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Cancel confirm */}
      <ConfirmDialog
        open={!!cancelTarget}
        title={t("common.delete")}
        message={`${t("merchant.cancelled")}: ${cancelTarget?.rfq_number ?? ""}?`}
        destructive
        confirmLabel={t("common.delete")}
        cancelLabel={t("common.cancel")}
        loading={canceling}
        onConfirm={confirmCancel}
        onCancel={() => setCancelTarget(null)}
      />

      {/* Convert confirm */}
      <ConfirmDialog
        open={!!convertTarget}
        title={t("order.confirmConversion")}
        message={t("order.confirmConversionDesc")}
        confirmLabel={t("common.confirm")}
        cancelLabel={t("common.cancel")}
        loading={converting}
        onConfirm={confirmConvertOrder}
        onCancel={() => setConvertTarget(null)}
      />
    </div>
  );
}
