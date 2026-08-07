import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { supabase } from "@/lib/supabase";
import type { FactoryOrder, FactoryOrderItem, Product } from "@/lib/types";
import { PageHeader, EmptyState } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import {
  TrendingUp,
  ShoppingCart,
  DollarSign,
  Percent,
  Package,
} from "lucide-react";

interface MonthlyRevenue {
  month: string;
  revenue: number;
  orders: number;
}

interface StatusCount {
  status: string;
  count: number;
}

interface TopProduct {
  product_id: string;
  product_name: string;
  revenue: number;
  quantity: number;
}

const STATUS_TONE: Record<string, "neutral" | "primary" | "success" | "warning" | "error" | "accent"> = {
  pending: "warning",
  confirmed: "primary",
  processing: "accent",
  shipped: "primary",
  delivered: "success",
  cancelled: "error",
};

function money(n: number, lang: "en" | "ar"): string {
  const formatted = new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(n || 0);
  return `${formatted}`;
}

export default function AnalyticsPage() {
  const { profile, factoryEmployee } = useAuth();
  const { t, lang } = useLang();

  const factoryId = profile?.account_type === "factory" ? profile.id : factoryEmployee?.factory_id;

  const [orders, setOrders] = useState<FactoryOrder[]>([]);
  const [orderItems, setOrderItems] = useState<(FactoryOrderItem & { product?: Pick<Product, "id" | "name" | "cost_price" | "base_price"> | null })[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!factoryId) {
      setLoading(false);
      return;
    }
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        // Fetch orders first, then items scoped to those order ids (genuinely parallel-safe).
        const ordersRes = await supabase
          .from("factory_orders")
          .select("*")
          .eq("factory_id", factoryId)
          .order("created_at", { ascending: false });
        if (!active) return;
        if (ordersRes.error) throw ordersRes.error;
        const orderRows = (ordersRes.data as FactoryOrder[]) ?? [];
        setOrders(orderRows);

        const orderIds = orderRows.map((o) => o.id);
        if (orderIds.length > 0) {
          const itemsRes = await supabase
            .from("factory_order_items")
            .select("*, product:products(id, name, cost_price, base_price)")
            .in("order_id", orderIds);
          if (!active) return;
          // itemsRes.error is non-fatal — top products just won't show cost detail
          setOrderItems(
            (itemsRes.data as (FactoryOrderItem & { product?: Pick<Product, "id" | "name" | "cost_price" | "base_price"> | null })[]) ?? []
          );
        } else {
          setOrderItems([]);
        }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [factoryId]);

  // ---- Derived metrics ----
  const metrics = useMemo(() => {
    const valid = orders.filter((o) => o.status !== "cancelled");
    const totalOrders = orders.length;
    const totalRevenue = valid.reduce((s, o) => s + (o.total ?? 0), 0);
    const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

    // Profit margin: revenue vs cost of goods sold using item-level product cost_price.
    // Only count items belonging to non-cancelled orders.
    const cancelledIds = new Set(orders.filter((o) => o.status === "cancelled").map((o) => o.id));
    let revenueFromItems = 0;
    let costOfGoods = 0;
    for (const item of orderItems) {
      if (cancelledIds.has(item.order_id)) continue;
      revenueFromItems += item.line_total ?? 0;
      const qty = item.quantity ?? 0;
      const cost = item.product?.cost_price ?? 0;
      costOfGoods += cost * qty;
    }
    const profit = revenueFromItems - costOfGoods;
    const profitMargin = revenueFromItems > 0 ? (profit / revenueFromItems) * 100 : 0;

    return { totalOrders, totalRevenue, avgOrderValue, profitMargin };
  }, [orders, orderItems]);

  const monthlyRevenue = useMemo<MonthlyRevenue[]>(() => {
    const map = new Map<string, { revenue: number; orders: number }>();
    for (const o of orders) {
      const d = new Date(o.created_at);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      const cur = map.get(key) ?? { revenue: 0, orders: 0 };
      cur.revenue += o.total ?? 0;
      cur.orders += 1;
      map.set(key, cur);
    }
    return Array.from(map.entries())
      .map(([month, v]) => ({ month, ...v }))
      .sort((a, b) => a.month.localeCompare(b.month))
      .slice(-12);
  }, [orders]);

  const statusCounts = useMemo<StatusCount[]>(() => {
    const map = new Map<string, number>();
    for (const o of orders) {
      map.set(o.status, (map.get(o.status) ?? 0) + 1);
    }
    return Array.from(map.entries()).map(([status, count]) => ({ status, count }));
  }, [orders]);

  const topProducts = useMemo<TopProduct[]>(() => {
    const map = new Map<string, TopProduct>();
    for (const item of orderItems) {
      const pid = item.product_id ?? item.product_name;
      const cur = map.get(pid) ?? {
        product_id: pid,
        product_name: item.product?.name ?? item.product_name,
        revenue: 0,
        quantity: 0,
      };
      cur.revenue += item.line_total ?? 0;
      cur.quantity += item.quantity ?? 0;
      map.set(pid, cur);
    }
    return Array.from(map.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 5);
  }, [orderItems]);

  if (loading) {
    return (
      <div>
        <PageHeader title={t("factory.analytics")} description={t("factory.analyticsSub")} />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="skeleton h-28 rounded-2xl" />
          ))}
        </div>
        <div className="skeleton h-72 rounded-2xl mb-6" />
        <div className="skeleton h-72 rounded-2xl" />
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title={t("factory.analytics")} description={t("factory.analyticsSub")} />
        <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
          <div className="w-14 h-14 rounded-2xl bg-error-50 flex items-center justify-center mb-4">
            <TrendingUp className="w-7 h-7 text-error-500" />
          </div>
          <p className="font-600 text-error-700">{t("error.generic")}</p>
          <p className="text-sm text-secondary-500 mt-1 max-w-md">{error}</p>
        </div>
      </div>
    );
  }

  if (orders.length === 0) {
    return (
      <div>
        <PageHeader title={t("factory.analytics")} description={t("factory.analyticsSub")} />
        <EmptyState title={t("factory.noData")} />
      </div>
    );
  }

  const maxMonthly = Math.max(1, ...monthlyRevenue.map((m) => m.revenue));
  const maxStatus = Math.max(1, ...statusCounts.map((s) => s.count));

  const statCards = [
    { key: "factory.revenue", value: money(metrics.totalRevenue, lang), icon: DollarSign, tone: "text-success-600 bg-success-50" },
    { key: "factory.orders", value: String(metrics.totalOrders), icon: ShoppingCart, tone: "text-primary-600 bg-primary-50" },
    { key: "factory.avgOrderValue", value: money(metrics.avgOrderValue, lang), icon: TrendingUp, tone: "text-accent-600 bg-accent-50" },
    { key: "factory.profitMargin", value: `${metrics.profitMargin.toFixed(1)}%`, icon: Percent, tone: "text-secondary-600 bg-secondary-100" },
  ];

  return (
    <div>
      <PageHeader title={t("factory.analytics")} description={t("factory.analyticsSub")} />

      {/* Metric cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {statCards.map((s) => {
          const Icon = s.icon;
          return (
            <div key={s.key} className="bg-white rounded-2xl border border-secondary-200 p-4 lg:p-5">
              <div className="flex items-center justify-between mb-3">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${s.tone}`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
              <p className="text-xs font-600 text-secondary-400 uppercase tracking-wide">{t(s.key)}</p>
              <p className="font-display text-xl font-800 text-secondary-900 mt-1 truncate">{s.value}</p>
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        {/* Revenue by month */}
        <div className="bg-white rounded-2xl border border-secondary-200 p-5">
          <h2 className="font-display font-700 text-secondary-900 mb-4">{t("factory.revenueByMonth")}</h2>
          {monthlyRevenue.length === 0 ? (
            <p className="text-sm text-secondary-400 py-8 text-center">{t("factory.noData")}</p>
          ) : (
            <div className="flex items-end gap-2 h-48 pt-4">
              {monthlyRevenue.map((m) => {
                const heightPct = (m.revenue / maxMonthly) * 100;
                const [, mm] = m.month.split("-");
                return (
                  <div key={m.month} className="flex-1 flex flex-col items-center justify-end gap-1.5 min-w-0">
                    <span className="text-[10px] font-600 text-secondary-500 truncate w-full text-center">
                      {money(m.revenue, lang)}
                    </span>
                    <div className="w-full bg-secondary-100 rounded-t-md relative overflow-hidden" style={{ height: "100%" }}>
                      <div
                        className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-primary-600 to-primary-400 rounded-t-md transition-all duration-500"
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-[10px] text-secondary-400">{mm}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Orders by status */}
        <div className="bg-white rounded-2xl border border-secondary-200 p-5">
          <h2 className="font-display font-700 text-secondary-900 mb-4">{t("factory.ordersByStatus")}</h2>
          {statusCounts.length === 0 ? (
            <p className="text-sm text-secondary-400 py-8 text-center">{t("factory.noData")}</p>
          ) : (
            <div className="space-y-3 pt-1">
              {statusCounts.map((s) => {
                const tone = STATUS_TONE[s.status] ?? "neutral";
                const widthPct = (s.count / maxStatus) * 100;
                return (
                  <div key={s.status} className="flex items-center gap-3">
                    <div className="w-24 shrink-0">
                      <Badge tone={tone}>{t(`factory.${s.status}`)}</Badge>
                    </div>
                    <div className="flex-1 h-7 bg-secondary-100 rounded-lg relative overflow-hidden">
                      <div
                        className={`h-full rounded-lg transition-all duration-500 ${
                          tone === "warning" ? "bg-warning-400" : tone === "error" ? "bg-error-400" : tone === "success" ? "bg-success-400" : tone === "primary" ? "bg-primary-400" : tone === "accent" ? "bg-accent-400" : "bg-secondary-400"
                        }`}
                        style={{ width: `${Math.max(widthPct, 6)}%` }}
                      />
                      <span className="absolute inset-0 flex items-center px-2 text-xs font-600 text-secondary-800">
                        {s.count}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Top products */}
      <div className="bg-white rounded-2xl border border-secondary-200 p-5">
        <h2 className="font-display font-700 text-secondary-900 mb-4">{t("factory.topProducts")}</h2>
        {topProducts.length === 0 ? (
          <div className="flex flex-col items-center py-8 text-center">
            <Package className="w-8 h-8 text-secondary-300 mb-2" />
            <p className="text-sm text-secondary-400">{t("factory.noData")}</p>
          </div>
        ) : (
          <div className="space-y-2">
            {topProducts.map((p, i) => (
              <div key={p.product_id} className="flex items-center gap-3 py-2.5 border-b border-secondary-100 last:border-0">
                <div className="w-7 h-7 rounded-lg bg-secondary-100 flex items-center justify-center text-xs font-700 text-secondary-600 shrink-0">
                  {i + 1}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-600 text-secondary-900 truncate">{p.product_name}</p>
                  <p className="text-xs text-secondary-400">{p.quantity} {t("factory.orders")}</p>
                </div>
                <p className="text-sm font-700 text-success-600 shrink-0">{money(p.revenue, lang)}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
