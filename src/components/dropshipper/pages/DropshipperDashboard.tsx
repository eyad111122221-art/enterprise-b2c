import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { formatDate } from "@/lib/formatUtils";
import type { DropshipperOrder } from "@/lib/types";
import Badge from "@/components/ui/Badge";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import {
  ShoppingCart,
  Clock,
  Users,
  Package,
  DollarSign,
  CheckCircle2,
  ArrowRight,
  Search,
  Download,
  TrendingUp,
  Boxes,
  Store,
} from "lucide-react";

interface DashboardStats {
  totalOrders: number;
  pendingOrders: number;
  totalCustomers: number;
  catalogItems: number;
  totalEarnings: number;
  activeProducts: number;
}

interface DropshipperDashboardProps {
  onNavigate: (section: string) => void;
}

export default function DropshipperDashboard({ onNavigate }: DropshipperDashboardProps) {
  const { profile, dropshipperEmployee } = useAuth();
  const { t, lang } = useLang();
  const dropshipperId =
    profile?.account_type === "dropshipper" ? profile.id : dropshipperEmployee?.dropshipper_id;

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentOrders, setRecentOrders] = useState<DropshipperOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!dropshipperId) {
      setLoading(false);
      return;
    }
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dropshipperId]);

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const [
        totalOrders,
        pendingOrders,
        totalCustomers,
        catalogItems,
        activeProducts,
        earnings,
        recent,
      ] = await Promise.all([
        supabase
          .from("dropshipper_orders")
          .select("*", { count: "exact", head: true })
          .eq("dropshipper_id", dropshipperId),
        supabase
          .from("dropshipper_orders")
          .select("*", { count: "exact", head: true })
          .eq("dropshipper_id", dropshipperId)
          .eq("status", "pending"),
        supabase
          .from("dropshipper_customers")
          .select("*", { count: "exact", head: true })
          .eq("dropshipper_id", dropshipperId),
        supabase
          .from("dropshipper_catalog")
          .select("*", { count: "exact", head: true })
          .eq("dropshipper_id", dropshipperId),
        supabase
          .from("dropshipper_catalog")
          .select("*", { count: "exact", head: true })
          .eq("dropshipper_id", dropshipperId)
          .eq("is_active", true),
        supabase.from("dropshipper_earnings").select("amount").eq("dropshipper_id", dropshipperId),
        supabase
          .from("dropshipper_orders")
          .select("*, customer:dropshipper_customers(*), currency:currencies(*)")
          .eq("dropshipper_id", dropshipperId)
          .order("created_at", { ascending: false })
          .limit(5),
      ]);

      const errored = [
        totalOrders,
        pendingOrders,
        totalCustomers,
        catalogItems,
        activeProducts,
        earnings,
        recent,
      ].find((r) => r.error);
      if (errored?.error) throw errored.error;

      const earningsTotal =
        (earnings.data as { amount: number }[] | null)?.reduce(
          (sum, e) => sum + (e?.amount ?? 0),
          0
        ) ?? 0;

      setStats({
        totalOrders: totalOrders.count ?? 0,
        pendingOrders: pendingOrders.count ?? 0,
        totalCustomers: totalCustomers.count ?? 0,
        catalogItems: catalogItems.count ?? 0,
        totalEarnings: earningsTotal,
        activeProducts: activeProducts.count ?? 0,
      });
      setRecentOrders((recent.data as DropshipperOrder[]) ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  const companyName =
    profile?.company_name ?? profile?.full_name ?? profile?.email ?? "";
  const statusTone = (status: string) =>
    status === "delivered"
      ? "success"
      : status === "cancelled"
        ? "error"
        : status === "pending"
          ? "warning"
          : "primary";

  const fmt = new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US");
  const formatCurrency = (n: number) =>
    new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-GB", {
      style: "currency",
      currency: "EGP",
      maximumFractionDigits: 0,
    }).format(n ?? 0);

  const statCards = [
    {
      key: "dropshipper.totalOrders",
      icon: ShoppingCart,
      value: stats?.totalOrders,
      tone: "primary" as const,
    },
    {
      key: "dropshipper.pendingOrders",
      icon: Clock,
      value: stats?.pendingOrders,
      tone: "warning" as const,
    },
    {
      key: "dropshipper.totalCustomers",
      icon: Users,
      value: stats?.totalCustomers,
      tone: "accent" as const,
    },
    {
      key: "dropshipper.catalogItems",
      icon: Package,
      value: stats?.catalogItems,
      tone: "primary" as const,
    },
    {
      key: "dropshipper.totalEarnings",
      icon: DollarSign,
      value: stats?.totalEarnings,
      tone: "success" as const,
      isCurrency: true,
    },
    {
      key: "dropshipper.activeProducts",
      icon: CheckCircle2,
      value: stats?.activeProducts,
      tone: "success" as const,
    },
  ];

  const toneClasses: Record<string, string> = {
    primary: "bg-primary-50 text-primary-600",
    success: "bg-success-50 text-success-600",
    warning: "bg-warning-50 text-warning-600",
    accent: "bg-accent-50 text-accent-600",
  };

  const quickActions = [
    {
      section: "d-browse",
      key: "dropshipper.browseProducts",
      sub: "dropshipper.browseSub",
      icon: Search,
      tone: "bg-primary-50 text-primary-600",
    },
    {
      section: "d-imports",
      key: "dropshipper.importProducts",
      sub: "dropshipper.importsSub",
      icon: Download,
      tone: "bg-accent-50 text-accent-600",
    },
    {
      section: "d-catalog",
      key: "dropshipper.catalog",
      sub: "dropshipper.catalogSub",
      icon: Boxes,
      tone: "bg-success-50 text-success-600",
    },
    {
      section: "d-orders",
      key: "dropshipper.newOrder",
      sub: "dropshipper.ordersSub",
      icon: ShoppingCart,
      tone: "bg-success-50 text-success-600",
    },
  ];

  if (loading) {
    return (
      <div>
        <PageHeader title={t("dropshipper.dash")} description={t("dropshipper.dashSub")} />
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
        <PageHeader title={t("dropshipper.dash")} description={t("dropshipper.dashSub")} />
        <ErrorState message={error} />
      </div>
    );
  }

  return (
    <div>
      {/* Hero */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-success-700 to-success-950 p-6 lg:p-8 mb-6 text-white">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute -right-10 -top-10 w-48 h-48 rounded-full bg-white blur-3xl" />
          <div className="absolute -left-10 -bottom-10 w-48 h-48 rounded-full bg-success-400 blur-3xl" />
        </div>
        <div className="relative">
          <p className="text-sm text-white/60 font-500">{t("dropshipper.dashSub")}</p>
          <h1 className="font-display text-2xl lg:text-3xl font-800 mt-1 flex items-center gap-2">
            <Store className="w-7 h-7 text-white/80" />
            {companyName || t("dropshipper.dash")}
          </h1>
          <div className="flex flex-wrap items-center gap-4 mt-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-success-300" />
              <span className="text-sm text-white/80">
                {fmt.format(stats?.totalOrders ?? 0)} {t("dropshipper.totalOrders")}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-success-300" />
              <span className="text-sm text-white/80">
                {formatCurrency(stats?.totalEarnings ?? 0)}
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
                <div
                  className={`w-10 h-10 rounded-lg flex items-center justify-center ${toneClasses[card.tone]}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
              </div>
              <p className="text-2xl font-800 text-secondary-900 mt-3">
                {card.isCurrency
                  ? formatCurrency(card.value ?? 0)
                  : fmt.format(card.value ?? 0)}
              </p>
              <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide mt-1">
                {t(card.key)}
              </p>
            </div>
          );
        })}
      </div>

      {/* Quick actions */}
      <div className="bg-white rounded-xl border border-secondary-200 p-5 mb-6">
        <h2 className="font-display text-base font-700 text-secondary-900 mb-4">
          {t("dropshipper.quickActions")}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {quickActions.map((qa) => {
            const Icon = qa.icon;
            return (
              <button
                key={qa.section}
                onClick={() => onNavigate(qa.section)}
                className="flex items-center gap-3 p-4 rounded-lg border border-secondary-200 hover:border-success-300 hover:bg-success-50/50 transition-all text-start"
              >
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${qa.tone}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-600 text-secondary-900 truncate">{t(qa.key)}</p>
                  <p className="text-xs text-secondary-400 truncate">{t(qa.sub)}</p>
                </div>
                <ArrowRight className="w-4 h-4 text-secondary-300" />
              </button>
            );
          })}
        </div>
      </div>

      {/* Recent Orders */}
      <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-secondary-100">
          <h2 className="font-display text-base font-700 text-secondary-900">
            {t("dropshipper.recentOrders")}
          </h2>
          <button
            onClick={() => onNavigate("d-orders")}
            className="text-xs font-600 text-success-600 hover:text-success-700 flex items-center gap-1"
          >
            {t("dash.viewAll")} <ArrowRight className="w-3 h-3" />
          </button>
        </div>
        {recentOrders.length === 0 ? (
          <EmptyState title={t("dropshipper.noOrders")} />
        ) : (
          <div className="divide-y divide-secondary-50">
            {recentOrders.map((order) => (
              <div
                key={order.id}
                className="flex items-center gap-3 px-5 py-3 hover:bg-secondary-50/50 transition-colors"
              >
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-600 text-secondary-900 truncate">
                    {order.order_number}
                  </p>
                  <p className="text-xs text-secondary-400 truncate">
                    {order.customer_name || "—"} · {formatDate(order.created_at, lang)}
                  </p>
                </div>
                <Badge tone={statusTone(order.status)}>{t(`dropshipper.${order.status}`)}</Badge>
                <p className="text-sm font-700 text-secondary-900 w-24 text-end tabular-nums">
                  {formatCurrency(order.total)}
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
