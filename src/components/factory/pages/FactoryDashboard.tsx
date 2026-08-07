import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { formatDate } from "@/lib/formatUtils";
import type { FactoryOrder, Inventory } from "@/lib/types";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import {
  Package,
  CheckCircle2,
  AlertTriangle,
  ShoppingCart,
  Clock,
  DollarSign,
  ArrowRight,
  Boxes,
  TrendingUp,
} from "lucide-react";

interface DashboardStats {
  totalProducts: number;
  activeProducts: number;
  lowStockItems: number;
  totalOrders: number;
  pendingOrders: number;
  totalRevenue: number;
}

interface FactoryDashboardProps {
  onNavigate: (section: string) => void;
}

export default function FactoryDashboard({ onNavigate }: FactoryDashboardProps) {
  const { profile, factoryEmployee } = useAuth();
  const { t, lang } = useLang();
  const factoryId = profile?.account_type === "factory" ? profile.id : factoryEmployee?.factory_id;

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentOrders, setRecentOrders] = useState<FactoryOrder[]>([]);
  const [lowStock, setLowStock] = useState<Inventory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!factoryId) {
      setLoading(false);
      return;
    }
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [factoryId]);

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const [
        totalProducts,
        activeProducts,
        lowStockItems,
        totalOrders,
        pendingOrders,
        revenue,
        recent,
        lowStockData,
      ] = await Promise.all([
        supabase.from("products").select("*", { count: "exact", head: true }).eq("factory_id", factoryId),
        supabase
          .from("products")
          .select("*", { count: "exact", head: true })
          .eq("factory_id", factoryId)
          .eq("is_active", true),
        supabase
          .from("inventory")
          .select("*", { count: "exact", head: true })
          .eq("factory_id", factoryId)
          .filter("quantity", "lte", "low_stock_threshold"),
        supabase.from("factory_orders").select("*", { count: "exact", head: true }).eq("factory_id", factoryId),
        supabase
          .from("factory_orders")
          .select("*", { count: "exact", head: true })
          .eq("factory_id", factoryId)
          .eq("status", "pending"),
        supabase
          .from("factory_orders")
          .select("total")
          .eq("factory_id", factoryId)
          .neq("status", "cancelled"),
        supabase
          .from("factory_orders")
          .select("*, currency:currencies(*)")
          .eq("factory_id", factoryId)
          .order("created_at", { ascending: false })
          .limit(5),
        supabase
          .from("inventory")
          .select("*, product:products(*), variant:product_variants(*)")
          .eq("factory_id", factoryId)
          .filter("quantity", "lte", "low_stock_threshold")
          .order("quantity", { ascending: true })
          .limit(10),
      ]);

      // Check for errors in count queries
      const errored = [totalProducts, activeProducts, lowStockItems, totalOrders, pendingOrders, revenue, recent, lowStockData].find(
        (r) => r.error
      );
      if (errored?.error) throw errored.error;

      const revenueTotal = (revenue.data as { total: number }[] | null)?.reduce((sum, o) => sum + (o?.total ?? 0), 0) ?? 0;

      setStats({
        totalProducts: totalProducts.count ?? 0,
        activeProducts: activeProducts.count ?? 0,
        lowStockItems: lowStockItems.count ?? 0,
        totalOrders: totalOrders.count ?? 0,
        pendingOrders: pendingOrders.count ?? 0,
        totalRevenue: revenueTotal,
      });
      setRecentOrders((recent.data as FactoryOrder[]) ?? []);
      setLowStock((lowStockData.data as Inventory[]) ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  const factoryName = profile?.company_name ?? profile?.full_name ?? profile?.email ?? "";
  const statusTone = (status: string) =>
    status === "delivered" ? "success" : status === "cancelled" ? "error" : status === "pending" ? "warning" : "primary";

  const statCards = [
    { key: "factory.totalProducts", icon: Package, value: stats?.totalProducts, tone: "primary" as const },
    { key: "factory.activeProducts", icon: CheckCircle2, value: stats?.activeProducts, tone: "success" as const },
    { key: "factory.lowStock", icon: AlertTriangle, value: stats?.lowStockItems, tone: "warning" as const },
    { key: "factory.totalOrders", icon: ShoppingCart, value: stats?.totalOrders, tone: "accent" as const },
    { key: "factory.pendingOrders", icon: Clock, value: stats?.pendingOrders, tone: "warning" as const },
    { key: "factory.totalRevenue", icon: DollarSign, value: stats?.totalRevenue, tone: "success" as const, isCurrency: true },
  ];

  const toneClasses: Record<string, string> = {
    primary: "bg-primary-50 text-primary-600",
    success: "bg-success-50 text-success-600",
    warning: "bg-warning-50 text-warning-600",
    accent: "bg-accent-50 text-accent-600",
  };

  const formatCurrency = (n: number) =>
    new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-GB", { style: "currency", currency: "EGP", maximumFractionDigits: 0 }).format(n ?? 0);

  if (loading) {
    return (
      <div>
        <PageHeader title={t("factory.dash")} description={t("factory.dashSub")} />
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton h-28 rounded-xl" />
          ))}
        </div>
        <TableSkeleton rows={5} cols={4} />
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title={t("factory.dash")} description={t("factory.dashSub")} />
        <ErrorState message={error} />
      </div>
    );
  }

  return (
    <div>
      {/* Hero */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-secondary-800 to-secondary-950 p-6 lg:p-8 mb-6 text-white">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute -right-10 -top-10 w-48 h-48 rounded-full bg-white blur-3xl" />
          <div className="absolute -left-10 -bottom-10 w-48 h-48 rounded-full bg-primary-400 blur-3xl" />
        </div>
        <div className="relative">
          <p className="text-sm text-white/60 font-500">{t("factory.dashSub")}</p>
          <h1 className="font-display text-2xl lg:text-3xl font-800 mt-1">
            {lang === "ar" && factoryName ? factoryName : factoryName || t("factory.dash")}
          </h1>
          <div className="flex flex-wrap items-center gap-4 mt-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-success-300" />
              <span className="text-sm text-white/80">
                {stats?.totalOrders ?? 0} {t("factory.totalOrders")}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-success-300" />
              <span className="text-sm text-white/80">
                {formatCurrency(stats?.totalRevenue ?? 0)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.key}
              className="bg-white rounded-xl border border-secondary-200 p-5 hover:shadow-card transition-all"
            >
              <div className="flex items-start justify-between">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${toneClasses[card.tone]}`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
              <p className="text-2xl font-800 text-secondary-900 mt-3">
                {card.isCurrency ? formatCurrency(card.value ?? 0) : (card.value ?? 0).toLocaleString(lang === "ar" ? "ar-EG" : "en-GB")}
              </p>
              <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide mt-1">{t(card.key)}</p>
            </div>
          );
        })}
      </div>

      {/* Quick actions */}
      <div className="bg-white rounded-xl border border-secondary-200 p-5 mb-6">
        <h2 className="font-display text-base font-700 text-secondary-900 mb-4">{t("factory.quickActions")}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            onClick={() => onNavigate("f-products")}
            className="flex items-center gap-3 p-4 rounded-lg border border-secondary-200 hover:border-primary-300 hover:bg-primary-50/50 transition-all text-start"
          >
            <div className="w-10 h-10 rounded-lg bg-primary-50 text-primary-600 flex items-center justify-center">
              <Package className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-600 text-secondary-900">{t("factory.products")}</p>
              <p className="text-xs text-secondary-400">{t("factory.productsSub")}</p>
            </div>
            <ArrowRight className="w-4 h-4 text-secondary-300" />
          </button>
          <button
            onClick={() => onNavigate("f-inventory")}
            className="flex items-center gap-3 p-4 rounded-lg border border-secondary-200 hover:border-primary-300 hover:bg-primary-50/50 transition-all text-start"
          >
            <div className="w-10 h-10 rounded-lg bg-accent-50 text-accent-600 flex items-center justify-center">
              <Boxes className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-600 text-secondary-900">{t("factory.inventory")}</p>
              <p className="text-xs text-secondary-400">{t("factory.inventorySub")}</p>
            </div>
            <ArrowRight className="w-4 h-4 text-secondary-300" />
          </button>
          <button
            onClick={() => onNavigate("f-orders")}
            className="flex items-center gap-3 p-4 rounded-lg border border-secondary-200 hover:border-primary-300 hover:bg-primary-50/50 transition-all text-start"
          >
            <div className="w-10 h-10 rounded-lg bg-success-50 text-success-600 flex items-center justify-center">
              <ShoppingCart className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-600 text-secondary-900">{t("factory.orders")}</p>
              <p className="text-xs text-secondary-400">{t("factory.ordersSub")}</p>
            </div>
            <ArrowRight className="w-4 h-4 text-secondary-300" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Orders */}
        <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-secondary-100">
            <h2 className="font-display text-base font-700 text-secondary-900">{t("factory.recentOrders")}</h2>
            <button
              onClick={() => onNavigate("f-orders")}
              className="text-xs font-600 text-primary-600 hover:text-primary-700 flex items-center gap-1"
            >
              {t("dash.viewAll")} <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {recentOrders.length === 0 ? (
            <EmptyState title={t("factory.noOrders")} />
          ) : (
            <div className="divide-y divide-secondary-50">
              {recentOrders.map((order) => (
                <div key={order.id} className="flex items-center gap-3 px-5 py-3 hover:bg-secondary-50/50 transition-colors">
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-600 text-secondary-900 truncate">
                      {order.order_number}
                    </p>
                    <p className="text-xs text-secondary-400 truncate">
                      {order.buyer_name || "—"} · {formatDate(order.created_at, lang)}
                    </p>
                  </div>
                  <Badge tone={statusTone(order.status)}>{t(`factory.${order.status}`)}</Badge>
                  <p className="text-sm font-700 text-secondary-900 w-24 text-end tabular-nums">
                    {formatCurrency(order.total)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Low Stock Alerts */}
        <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-secondary-100">
            <h2 className="font-display text-base font-700 text-secondary-900">{t("factory.lowStockAlerts")}</h2>
            <button
              onClick={() => onNavigate("f-inventory")}
              className="text-xs font-600 text-primary-600 hover:text-primary-700 flex items-center gap-1"
            >
              {t("dash.viewAll")} <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {lowStock.length === 0 ? (
            <EmptyState title={t("factory.noLowStock")} />
          ) : (
            <div className="divide-y divide-secondary-50">
              {lowStock.map((item) => {
                const productName = lang === "ar" && item.product?.name_ar ? item.product.name_ar : item.product?.name ?? "—";
                const outOfStock = item.quantity <= 0;
                return (
                  <div key={item.id} className="flex items-center gap-3 px-5 py-3 hover:bg-secondary-50/50 transition-colors">
                    <div
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                        outOfStock ? "bg-error-50 text-error-600" : "bg-warning-50 text-warning-600"
                      }`}
                    >
                      {outOfStock ? <AlertTriangle className="w-4 h-4" /> : <Boxes className="w-4 h-4" />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-600 text-secondary-900 truncate">
                        {productName}
                        {item.variant ? ` · ${item.variant.name}` : ""}
                      </p>
                      <p className="text-xs text-secondary-400">
                        {t("factory.quantity")}: {item.quantity} · {t("factory.lowStockThreshold")}: {item.low_stock_threshold}
                      </p>
                    </div>
                    <Badge tone={outOfStock ? "error" : "warning"}>
                      {outOfStock ? t("factory.outOfStock") : t("factory.lowStock")}
                    </Badge>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
