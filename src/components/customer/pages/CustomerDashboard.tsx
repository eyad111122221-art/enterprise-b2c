import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { formatDate } from "@/lib/formatUtils";
import type { CustomerOrder } from "@/lib/types";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import {
  Package,
  Clock,
  CheckCircle2,
  ShoppingCart,
  Heart,
  DollarSign,
  ArrowRight,
  ShoppingBag,
  TrendingUp,
} from "lucide-react";

interface DashboardStats {
  totalOrders: number;
  pendingOrders: number;
  deliveredOrders: number;
  cartItems: number;
  wishlistItems: number;
  totalSpent: number;
}

interface CustomerDashboardProps {
  onNavigate: (section: string) => void;
}

export default function CustomerDashboard({ onNavigate }: CustomerDashboardProps) {
  const { profile } = useAuth();
  const { t, lang } = useLang();

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentOrders, setRecentOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile?.id) {
      setLoading(false);
      return;
    }
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [profile?.id]);

  async function loadAll() {
    if (!profile?.id) return;
    setLoading(true);
    setError(null);
    try {
      const [
        totalOrders,
        pendingOrders,
        deliveredOrders,
        cartItems,
        wishlistItems,
        spent,
        recent,
      ] = await Promise.all([
        supabase
          .from("customer_orders")
          .select("*", { count: "exact", head: true })
          .eq("customer_id", profile.id),
        supabase
          .from("customer_orders")
          .select("*", { count: "exact", head: true })
          .eq("customer_id", profile.id)
          .eq("status", "pending"),
        supabase
          .from("customer_orders")
          .select("*", { count: "exact", head: true })
          .eq("customer_id", profile.id)
          .eq("status", "delivered"),
        supabase
          .from("customer_cart")
          .select("*", { count: "exact", head: true })
          .eq("customer_id", profile.id),
        supabase
          .from("customer_wishlist")
          .select("*", { count: "exact", head: true })
          .eq("customer_id", profile.id),
        supabase
          .from("customer_orders")
          .select("total")
          .eq("customer_id", profile.id)
          .neq("status", "cancelled"),
        supabase
          .from("customer_orders")
          .select("*, currency:currencies(*)")
          .eq("customer_id", profile.id)
          .order("created_at", { ascending: false })
          .limit(5),
      ]);

      const errored = [
        totalOrders,
        pendingOrders,
        deliveredOrders,
        cartItems,
        wishlistItems,
        spent,
        recent,
      ].find((r) => r.error);
      if (errored?.error) throw errored.error;

      const totalSpent =
        (spent.data as { total: number }[] | null)?.reduce(
          (sum, o) => sum + (o?.total ?? 0),
          0
        ) ?? 0;

      setStats({
        totalOrders: totalOrders.count ?? 0,
        pendingOrders: pendingOrders.count ?? 0,
        deliveredOrders: deliveredOrders.count ?? 0,
        cartItems: cartItems.count ?? 0,
        wishlistItems: wishlistItems.count ?? 0,
        totalSpent,
      });
      setRecentOrders((recent.data as CustomerOrder[]) ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  const customerName = profile?.full_name ?? profile?.email ?? "";
  const statusTone = (status: string) =>
    status === "delivered"
      ? "success"
      : status === "cancelled"
        ? "error"
        : status === "pending"
          ? "warning"
          : "primary";

  const formatNumber = (n: number) =>
    new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US").format(n ?? 0);

  const formatCurrency = (n: number) =>
    new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-GB", {
      style: "currency",
      currency: "EGP",
      maximumFractionDigits: 0,
    }).format(n ?? 0);

  const statCards = [
    {
      key: "customer.totalOrders",
      icon: Package,
      value: stats?.totalOrders,
      tone: "primary" as const,
    },
    {
      key: "customer.pendingOrders",
      icon: Clock,
      value: stats?.pendingOrders,
      tone: "warning" as const,
    },
    {
      key: "customer.deliveredOrders",
      icon: CheckCircle2,
      value: stats?.deliveredOrders,
      tone: "success" as const,
    },
    {
      key: "customer.cartItems",
      icon: ShoppingCart,
      value: stats?.cartItems,
      tone: "accent" as const,
    },
    {
      key: "customer.wishlistItems",
      icon: Heart,
      value: stats?.wishlistItems,
      tone: "accent" as const,
    },
    {
      key: "customer.totalSpent",
      icon: DollarSign,
      value: stats?.totalSpent,
      tone: "success" as const,
      isCurrency: true,
    },
  ];

  const toneClasses: Record<string, string> = {
    primary: "bg-primary-50 text-primary-600",
    success: "bg-success-50 text-success-600",
    warning: "bg-warning-50 text-warning-600",
    accent: "bg-accent-50 text-accent-600",
  };

  if (loading) {
    return (
      <div>
        <PageHeader title={t("customer.dash")} description={t("customer.dashSub")} />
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
        <PageHeader title={t("customer.dash")} description={t("customer.dashSub")} />
        <ErrorState message={error} />
      </div>
    );
  }

  return (
    <div>
      {/* Hero */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-accent-500 to-accent-700 p-6 lg:p-8 mb-6 text-white">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute -right-10 -top-10 w-48 h-48 rounded-full bg-white blur-3xl" />
          <div className="absolute -left-10 -bottom-10 w-48 h-48 rounded-full bg-primary-400 blur-3xl" />
        </div>
        <div className="relative">
          <p className="text-sm text-white/70 font-500">{t("customer.dashSub")}</p>
          <h1 className="font-display text-2xl lg:text-3xl font-800 mt-1">
            {customerName || t("customer.dash")}
          </h1>
          <div className="flex flex-wrap items-center gap-4 mt-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-white/80" />
              <span className="text-sm text-white/90">
                {formatNumber(stats?.totalOrders ?? 0)} {t("customer.totalOrders")}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-white/80" />
              <span className="text-sm text-white/90">
                {formatCurrency(stats?.totalSpent ?? 0)}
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
              <p className="text-2xl font-800 text-secondary-900 mt-3 tabular-nums">
                {card.isCurrency
                  ? formatCurrency(card.value ?? 0)
                  : formatNumber(card.value ?? 0)}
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
          {t("customer.quickActions")}
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            onClick={() => onNavigate("cu-cart")}
            className="flex items-center gap-3 p-4 rounded-lg border border-secondary-200 hover:border-accent-300 hover:bg-accent-50/50 transition-all text-start"
          >
            <div className="w-10 h-10 rounded-lg bg-accent-50 text-accent-600 flex items-center justify-center">
              <ShoppingCart className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-600 text-secondary-900">
                {t("customer.continueShopping")}
              </p>
              <p className="text-xs text-secondary-400">{t("customer.cartItems")}</p>
            </div>
            <ArrowRight className="w-4 h-4 text-secondary-300" />
          </button>
          <button
            onClick={() => onNavigate("cu-orders")}
            className="flex items-center gap-3 p-4 rounded-lg border border-secondary-200 hover:border-primary-300 hover:bg-primary-50/50 transition-all text-start"
          >
            <div className="w-10 h-10 rounded-lg bg-primary-50 text-primary-600 flex items-center justify-center">
              <Package className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-600 text-secondary-900">
                {t("customer.viewOrders")}
              </p>
              <p className="text-xs text-secondary-400">{t("customer.totalOrders")}</p>
            </div>
            <ArrowRight className="w-4 h-4 text-secondary-300" />
          </button>
        </div>
      </div>

      {/* Recent Orders */}
      <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-secondary-100">
          <h2 className="font-display text-base font-700 text-secondary-900">
            {t("customer.recentOrders")}
          </h2>
          <button
            onClick={() => onNavigate("cu-orders")}
            className="text-xs font-600 text-primary-600 hover:text-primary-700 flex items-center gap-1"
          >
            {t("dash.viewAll")} <ArrowRight className="w-3 h-3" />
          </button>
        </div>
        {recentOrders.length === 0 ? (
          <EmptyState
            title={t("customer.noOrders")}
            action={
              <Button size="sm" onClick={() => onNavigate("cu-cart")}>
                <ShoppingBag className="w-4 h-4" /> {t("customer.continueShopping")}
              </Button>
            }
          />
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
                    {formatDate(order.created_at, lang)}
                  </p>
                </div>
                <Badge tone={statusTone(order.status)}>
                  {t(`customer.${order.status}`)}
                </Badge>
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
