import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import type { MerchantOrder, MerchantInvoice, OrderStatus, InvoiceStatus } from "@/lib/types";
import { PageHeader, EmptyState, TableSkeleton } from "@/components/ui/states";
import { TrendingUp, ShoppingCart, Receipt, DollarSign } from "lucide-react";

const ORDER_STATUSES: OrderStatus[] = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];
const INVOICE_STATUSES: InvoiceStatus[] = ["draft", "sent", "paid", "overdue", "cancelled"];

const STATUS_COLORS: Record<string, string> = {
  pending: "bg-warning-400", confirmed: "bg-primary-400", processing: "bg-primary-500",
  shipped: "bg-accent-400", delivered: "bg-success-500", cancelled: "bg-secondary-300",
  draft: "bg-secondary-300", sent: "bg-primary-400", paid: "bg-success-500", overdue: "bg-error-400",
};

export default function MerchantAnalyticsPage() {
  const { profile, merchantEmployee } = useAuth();
  const { t, lang } = useLang();
  const merchantId = profile?.account_type === "merchant" ? profile.id : merchantEmployee?.merchant_id;

  const [orders, setOrders] = useState<MerchantOrder[]>([]);
  const [invoices, setInvoices] = useState<MerchantInvoice[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!merchantId) return;
    setLoading(true);
    const [ordersRes, invoicesRes] = await Promise.all([
      supabase.from("merchant_orders").select("*, factory:profiles!factory_id(company_name)").eq("merchant_id", merchantId),
      supabase.from("merchant_invoices").select("*").eq("merchant_id", merchantId),
    ]);
    setOrders((ordersRes.data as MerchantOrder[]) ?? []);
    setInvoices((invoicesRes.data as MerchantInvoice[]) ?? []);
    setLoading(false);
  }, [merchantId]);

  useEffect(() => { load(); }, [load]);

  const fmt = (v: number) => new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US", { maximumFractionDigits: 0 }).format(v);

  const validOrders = orders.filter((o) => o.status !== "cancelled");
  const totalSpending = validOrders.reduce((s, o) => s + (o.total || 0), 0);
  const avgOrderValue = validOrders.length > 0 ? totalSpending / validOrders.length : 0;

  // Spending by month
  const monthly: Record<string, number> = {};
  validOrders.forEach((o) => {
    const m = o.created_at.slice(0, 7);
    monthly[m] = (monthly[m] || 0) + (o.total || 0);
  });
  const months = Object.entries(monthly).sort(([a], [b]) => a.localeCompare(b));
  const maxMonthly = Math.max(...months.map(([, v]) => v), 1);

  // Orders by status
  const ordersByStatus = ORDER_STATUSES.map((s) => ({ status: s, count: orders.filter((o) => o.status === s).length }));
  const maxOrderCount = Math.max(...ordersByStatus.map((s) => s.count), 1);

  // Top factories by spending
  const factorySpending: Record<string, { name: string; total: number }> = {};
  validOrders.forEach((o) => {
    const fid = o.factory_id;
    const name = (o as MerchantOrder & { factory?: { company_name: string } }).factory?.company_name ?? "Unknown";
    if (!factorySpending[fid]) factorySpending[fid] = { name, total: 0 };
    factorySpending[fid].total += o.total || 0;
  });
  const topFactories = Object.values(factorySpending).sort((a, b) => b.total - a.total).slice(0, 5);
  const maxFactorySpending = Math.max(...topFactories.map((f) => f.total), 1);

  // Invoice status breakdown
  const invoiceByStatus = INVOICE_STATUSES.map((s) => ({ status: s, count: invoices.filter((i) => i.status === s).length }));

  const metricCards = [
    { label: t("merchant.totalSpending"), value: fmt(totalSpending), icon: DollarSign, tone: "bg-primary-50 text-primary-600" },
    { label: t("merchant.totalOrders"), value: fmt(validOrders.length), icon: ShoppingCart, tone: "bg-accent-50 text-accent-600" },
    { label: t("merchant.avgOrderValue"), value: fmt(avgOrderValue), icon: TrendingUp, tone: "bg-success-50 text-success-600" },
    { label: t("merchant.totalInvoices"), value: fmt(invoices.length), icon: Receipt, tone: "bg-warning-50 text-warning-600" },
  ];

  if (loading) return <div><PageHeader title={t("merchant.analytics")} description={t("merchant.analyticsSub")} /><div className="p-4"><TableSkeleton cols={3} rows={4} /></div></div>;

  if (orders.length === 0 && invoices.length === 0) {
    return (
      <div>
        <PageHeader title={t("merchant.analytics")} description={t("merchant.analyticsSub")} />
        <EmptyState title={t("merchant.noData")} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title={t("merchant.analytics")} description={t("merchant.analyticsSub")} />

      {/* Metric cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {metricCards.map((c) => (
          <div key={c.label} className="bg-white rounded-xl border border-secondary-200 p-5">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${c.tone}`}><c.icon className="w-5 h-5" /></div>
            <p className="text-2xl font-700 text-secondary-900 mt-3">{c.value}</p>
            <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide mt-0.5">{c.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Spending by month */}
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <h3 className="font-700 text-secondary-900 mb-4">{t("merchant.spendingByMonth")}</h3>
          {months.length === 0 ? (
            <p className="text-sm text-secondary-400 py-6 text-center">{t("merchant.noData")}</p>
          ) : (
            <div className="flex items-end gap-2 h-48">
              {months.map(([m, v]) => (
                <div key={m} className="flex-1 flex flex-col items-center gap-2">
                  <div className="w-full bg-primary-100 rounded-t-md flex items-end" style={{ height: "100%" }}>
                    <div className="w-full bg-gradient-to-t from-primary-500 to-primary-400 rounded-t-md transition-all" style={{ height: `${(v / maxMonthly) * 100}%` }} />
                  </div>
                  <span className="text-[10px] text-secondary-400 font-600">{m.slice(5)}</span>
                  <span className="text-[10px] text-secondary-600 font-700">{fmt(v)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Orders by status */}
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <h3 className="font-700 text-secondary-900 mb-4">{t("merchant.ordersByStatus")}</h3>
          <div className="space-y-2.5">
            {ordersByStatus.map((s) => (
              <div key={s.status} className="flex items-center gap-3">
                <span className="text-xs font-600 text-secondary-600 w-24 capitalize">{t(`merchant.${s.status}`)}</span>
                <div className="flex-1 bg-secondary-100 rounded-full h-6 overflow-hidden">
                  <div className={`h-full ${STATUS_COLORS[s.status] ?? "bg-secondary-300"} rounded-full transition-all flex items-center px-2`} style={{ width: `${Math.max((s.count / maxOrderCount) * 100, 8)}%` }}>
                    <span className="text-[10px] text-white font-700">{s.count > 0 ? s.count : ""}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Top factories */}
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <h3 className="font-700 text-secondary-900 mb-4">{t("merchant.topFactories")}</h3>
          {topFactories.length === 0 ? (
            <p className="text-sm text-secondary-400 py-6 text-center">{t("merchant.noData")}</p>
          ) : (
            <div className="space-y-2.5">
              {topFactories.map((f, i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className="w-5 h-5 rounded-full bg-secondary-100 text-secondary-500 flex items-center justify-center text-xs font-700">{i + 1}</span>
                  <span className="text-sm font-600 text-secondary-700 flex-1 truncate">{f.name}</span>
                  <div className="w-24 bg-secondary-100 rounded-full h-2 overflow-hidden">
                    <div className="h-full bg-accent-500 rounded-full" style={{ width: `${(f.total / maxFactorySpending) * 100}%` }} />
                  </div>
                  <span className="text-sm font-700 text-secondary-900 w-16 text-right">{fmt(f.total)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Invoice status breakdown */}
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <h3 className="font-700 text-secondary-900 mb-4">{t("merchant.invoiceStatusBreakdown")}</h3>
          <div className="space-y-2.5">
            {invoiceByStatus.map((s) => (
              <div key={s.status} className="flex items-center gap-3">
                <span className="text-xs font-600 text-secondary-600 w-24 capitalize">{t(`merchant.${s.status}`)}</span>
                <div className="flex-1 bg-secondary-100 rounded-full h-6 overflow-hidden">
                  <div className={`h-full ${STATUS_COLORS[s.status] ?? "bg-secondary-300"} rounded-full transition-all flex items-center px-2`} style={{ width: `${Math.max((s.count / Math.max(...invoiceByStatus.map((x) => x.count), 1)) * 100, 8)}%` }}>
                    <span className="text-[10px] text-white font-700">{s.count > 0 ? s.count : ""}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
