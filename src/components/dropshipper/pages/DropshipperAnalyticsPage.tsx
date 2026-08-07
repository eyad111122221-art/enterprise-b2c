import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import type { DropshipperOrder, DropshipperOrderItem, DropshipperCustomer, OrderStatus } from "@/lib/types";
import { PageHeader, EmptyState, TableSkeleton } from "@/components/ui/states";
import { DollarSign, ShoppingCart, Users, TrendingUp } from "lucide-react";

const ORDER_STATUSES: OrderStatus[] = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled"];
const STATUS_COLORS: Record<string, string> = {
  pending: "bg-warning-400", confirmed: "bg-primary-400", processing: "bg-primary-500",
  shipped: "bg-accent-400", delivered: "bg-success-500", cancelled: "bg-secondary-300",
};

export default function DropshipperAnalyticsPage() {
  const { profile, dropshipperEmployee } = useAuth();
  const { t, lang } = useLang();
  const dropshipperId = profile?.account_type === "dropshipper" ? profile.id : dropshipperEmployee?.dropshipper_id;

  const [orders, setOrders] = useState<DropshipperOrder[]>([]);
  const [customers, setCustomers] = useState<DropshipperCustomer[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!dropshipperId) return;
    setLoading(true);
    const [oRes, cRes] = await Promise.all([
      supabase.from("dropshipper_orders").select("*, items:dropshipper_order_items(*)").eq("dropshipper_id", dropshipperId),
      supabase.from("dropshipper_customers").select("created_at").eq("dropshipper_id", dropshipperId),
    ]);
    setOrders((oRes.data as DropshipperOrder[]) ?? []);
    setCustomers((cRes.data as DropshipperCustomer[]) ?? []);
    setLoading(false);
  }, [dropshipperId]);

  useEffect(() => { load(); }, [load]);

  const fmt = (v: number) => new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US", { maximumFractionDigits: 0 }).format(v);

  const validOrders = orders.filter((o) => o.status !== "cancelled");
  const totalEarnings = validOrders.reduce((s, o) => s + (o.earnings || 0), 0);
  const avgEarnings = validOrders.length > 0 ? totalEarnings / validOrders.length : 0;

  // Earnings by month
  const monthly: Record<string, number> = {};
  validOrders.forEach((o) => { const m = o.created_at.slice(0, 7); monthly[m] = (monthly[m] || 0) + (o.earnings || 0); });
  const months = Object.entries(monthly).sort(([a], [b]) => a.localeCompare(b)).slice(-6);
  const maxMonthly = Math.max(...months.map(([, v]) => v), 1);

  // Orders by status
  const byStatus = ORDER_STATUSES.map((s) => ({ status: s, count: orders.filter((o) => o.status === s).length }));
  const maxCount = Math.max(...byStatus.map((s) => s.count), 1);

  // Top products by earnings
  const productEarnings: Record<string, { name: string; earnings: number }> = {};
  validOrders.forEach((o) => {
    (o.items ?? []).forEach((item: DropshipperOrderItem) => {
      if (!productEarnings[item.product_name]) productEarnings[item.product_name] = { name: item.product_name, earnings: 0 };
      productEarnings[item.product_name].earnings += item.line_earnings || 0;
    });
  });
  const topProducts = Object.values(productEarnings).sort((a, b) => b.earnings - a.earnings).slice(0, 5);
  const maxProductEarnings = Math.max(...topProducts.map((p) => p.earnings), 1);

  // Customer growth by month
  const customerMonthly: Record<string, number> = {};
  customers.forEach((c) => { const m = c.created_at.slice(0, 7); customerMonthly[m] = (customerMonthly[m] || 0) + 1; });
  const customerMonths = Object.entries(customerMonthly).sort(([a], [b]) => a.localeCompare(b)).slice(-6);
  const maxCustomerCount = Math.max(...customerMonths.map(([, v]) => v), 1);

  const cards = [
    { label: t("dropshipper.totalEarnings"), value: fmt(totalEarnings), icon: DollarSign, tone: "bg-primary-50 text-primary-600" },
    { label: t("dropshipper.totalOrders"), value: fmt(validOrders.length), icon: ShoppingCart, tone: "bg-accent-50 text-accent-600" },
    { label: t("dropshipper.avgOrderEarnings"), value: fmt(avgEarnings), icon: TrendingUp, tone: "bg-success-50 text-success-600" },
    { label: t("dropshipper.totalCustomers"), value: fmt(customers.length), icon: Users, tone: "bg-warning-50 text-warning-600" },
  ];

  if (loading) return <div><PageHeader title={t("dropshipper.analytics")} description={t("dropshipper.analyticsSub")} /><div className="p-4"><TableSkeleton cols={4} /></div></div>;
  if (orders.length === 0 && customers.length === 0) return <div><PageHeader title={t("dropshipper.analytics")} description={t("dropshipper.analyticsSub")} /><EmptyState title={t("dropshipper.noData")} /></div>;

  return (
    <div>
      <PageHeader title={t("dropshipper.analytics")} description={t("dropshipper.analyticsSub")} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {cards.map((c) => (
          <div key={c.label} className="bg-white rounded-xl border border-secondary-200 p-5">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${c.tone}`}><c.icon className="w-5 h-5" /></div>
            <p className="text-2xl font-700 text-secondary-900 mt-3">{c.value}</p>
            <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide mt-0.5">{c.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Earnings trend */}
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <h3 className="font-700 text-secondary-900 mb-4">{t("dropshipper.earningsTrend")}</h3>
          {months.length === 0 ? <p className="text-sm text-secondary-400 py-6 text-center">{t("dropshipper.noData")}</p> : (
            <div className="flex items-end gap-2 h-40">
              {months.map(([m, v]) => (
                <div key={m} className="flex-1 flex flex-col items-center gap-2">
                  <div className="w-full bg-secondary-100 rounded-t-md flex items-end" style={{ height: "100%" }}>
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
          <h3 className="font-700 text-secondary-900 mb-4">{t("dropshipper.ordersByStatus")}</h3>
          <div className="space-y-2.5">
            {byStatus.map((s) => (
              <div key={s.status} className="flex items-center gap-3">
                <span className="text-xs font-600 text-secondary-600 w-24">{t(`dropshipper.${s.status}`)}</span>
                <div className="flex-1 bg-secondary-100 rounded-full h-6 overflow-hidden">
                  <div className={`h-full ${STATUS_COLORS[s.status] ?? "bg-secondary-300"} rounded-full flex items-center px-2`} style={{ width: `${Math.max((s.count / maxCount) * 100, 8)}%` }}>
                    <span className="text-[10px] text-white font-700">{s.count > 0 ? s.count : ""}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Top products */}
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <h3 className="font-700 text-secondary-900 mb-4">{t("dropshipper.topProducts")}</h3>
          {topProducts.length === 0 ? <p className="text-sm text-secondary-400 py-6 text-center">{t("dropshipper.noData")}</p> : (
            <div className="space-y-2.5">
              {topProducts.map((p, i) => (
                <div key={i} className="flex items-center gap-3">
                  <span className="w-5 h-5 rounded-full bg-secondary-100 text-secondary-500 flex items-center justify-center text-xs font-700">{i + 1}</span>
                  <span className="text-sm font-600 text-secondary-700 flex-1 truncate">{p.name}</span>
                  <div className="w-24 bg-secondary-100 rounded-full h-2 overflow-hidden"><div className="h-full bg-success-500 rounded-full" style={{ width: `${(p.earnings / maxProductEarnings) * 100}%` }} /></div>
                  <span className="text-sm font-700 text-secondary-900 w-16 text-right">{fmt(p.earnings)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Customer growth */}
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <h3 className="font-700 text-secondary-900 mb-4">{t("dropshipper.customerGrowth")}</h3>
          {customerMonths.length === 0 ? <p className="text-sm text-secondary-400 py-6 text-center">{t("dropshipper.noData")}</p> : (
            <div className="flex items-end gap-2 h-40">
              {customerMonths.map(([m, v]) => (
                <div key={m} className="flex-1 flex flex-col items-center gap-2">
                  <div className="w-full bg-secondary-100 rounded-t-md flex items-end" style={{ height: "100%" }}>
                    <div className="w-full bg-gradient-to-t from-accent-500 to-accent-400 rounded-t-md transition-all" style={{ height: `${(v / maxCustomerCount) * 100}%` }} />
                  </div>
                  <span className="text-[10px] text-secondary-400 font-600">{m.slice(5)}</span>
                  <span className="text-[10px] text-secondary-600 font-700">{v}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
