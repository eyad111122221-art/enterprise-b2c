import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { formatDate } from "@/lib/formatUtils";
import type { MerchantOrder, Rfq, Profile } from "@/lib/types";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import {
  ShoppingCart,
  Clock,
  FileText,
  Receipt,
  AlertCircle,
  Heart,
  DollarSign,
  ArrowRight,
  Building2,
  Search,
  TrendingUp,
  Package,
} from "lucide-react";

interface DashboardStats {
  totalOrders: number;
  pendingOrders: number;
  activeRfqs: number;
  totalInvoices: number;
  unpaidInvoices: number;
  favoriteFactories: number;
  totalSpent: number;
}

interface MerchantDashboardProps {
  onNavigate: (section: string) => void;
}

export default function MerchantDashboard({ onNavigate }: MerchantDashboardProps) {
  const { profile, merchantEmployee } = useAuth();
  const { t, lang } = useLang();
  const merchantId = profile?.account_type === "merchant" ? profile.id : merchantEmployee?.merchant_id;

  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recentOrders, setRecentOrders] = useState<(MerchantOrder & { factory?: Profile })[]>([]);
  const [recentRfqs, setRecentRfqs] = useState<(Rfq & { factory?: Profile })[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!merchantId) {
      setLoading(false);
      return;
    }
    let active = true;
    loadAll();
    return () => {
      active = false;
    };

    async function loadAll() {
      if (!merchantId) return;
      setLoading(true);
      setError(null);
      try {
        const [
          totalOrders,
          pendingOrders,
          activeRfqs,
          totalInvoices,
          unpaidInvoices,
          favorites,
          spent,
          recent,
          rfqs,
        ] = await Promise.all([
          supabase.from("merchant_orders").select("*", { count: "exact", head: true }).eq("merchant_id", merchantId),
          supabase
            .from("merchant_orders")
            .select("*", { count: "exact", head: true })
            .eq("merchant_id", merchantId)
            .eq("status", "pending"),
          supabase
            .from("rfqs")
            .select("*", { count: "exact", head: true })
            .eq("merchant_id", merchantId)
            .in("status", ["sent", "responded"]),
          supabase.from("merchant_invoices").select("*", { count: "exact", head: true }).eq("merchant_id", merchantId),
          supabase
            .from("merchant_invoices")
            .select("*", { count: "exact", head: true })
            .eq("merchant_id", merchantId)
            .in("status", ["sent", "overdue"]),
          supabase.from("merchant_favorites").select("*", { count: "exact", head: true }).eq("merchant_id", merchantId),
          supabase
            .from("merchant_orders")
            .select("total")
            .eq("merchant_id", merchantId)
            .neq("status", "cancelled"),
          supabase
            .from("merchant_orders")
            .select("*, factory:profiles!factory_id(company_name, company_name_ar, id)")
            .eq("merchant_id", merchantId)
            .order("created_at", { ascending: false })
            .limit(5),
          supabase
            .from("rfqs")
            .select("*, factory:profiles!factory_id(company_name, company_name_ar, id)")
            .eq("merchant_id", merchantId)
            .order("created_at", { ascending: false })
            .limit(5),
        ]);

        if (!active) return;
        const errored = [totalOrders, pendingOrders, activeRfqs, totalInvoices, unpaidInvoices, favorites, spent, recent, rfqs].find(
          (r) => r.error
        );
        if (errored?.error) throw errored.error;

        const spentTotal = (spent.data as { total: number }[] | null)?.reduce((sum, o) => sum + (o?.total ?? 0), 0) ?? 0;

        setStats({
          totalOrders: totalOrders.count ?? 0,
          pendingOrders: pendingOrders.count ?? 0,
          activeRfqs: activeRfqs.count ?? 0,
          totalInvoices: totalInvoices.count ?? 0,
          unpaidInvoices: unpaidInvoices.count ?? 0,
          favoriteFactories: favorites.count ?? 0,
          totalSpent: spentTotal,
        });
        setRecentOrders((recent.data as (MerchantOrder & { factory?: Profile })[]) ?? []);
        setRecentRfqs((rfqs.data as (Rfq & { factory?: Profile })[]) ?? []);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : String(err));
      } finally {
        if (active) setLoading(false);
      }
    }
  }, [merchantId]);

  const companyName = profile?.company_name ?? profile?.full_name ?? profile?.email ?? "";

  const statusTone = (status: string) =>
    status === "delivered" ? "success" : status === "cancelled" ? "error" : status === "pending" ? "warning" : "primary";

  const rfqStatusTone = (status: string) =>
    status === "accepted" ? "success" : status === "rejected" || status === "expired" || status === "cancelled" ? "error" : status === "responded" ? "accent" : "primary";

  const formatCurrency = (n: number) =>
    new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-GB", { style: "currency", currency: "EGP", maximumFractionDigits: 0 }).format(n ?? 0);

  const factoryName = (f?: Profile) =>
    f ? (lang === "ar" && f.company_name ? f.company_name : f.company_name ?? "—") : "—";

  const statCards = [
    { key: "merchant.totalOrders", icon: ShoppingCart, value: stats?.totalOrders, tone: "primary" as const },
    { key: "merchant.pendingOrders", icon: Clock, value: stats?.pendingOrders, tone: "warning" as const },
    { key: "merchant.activeRfqs", icon: FileText, value: stats?.activeRfqs, tone: "accent" as const },
    { key: "merchant.totalInvoices", icon: Receipt, value: stats?.totalInvoices, tone: "primary" as const },
    { key: "merchant.unpaidInvoices", icon: AlertCircle, value: stats?.unpaidInvoices, tone: "error" as const },
    { key: "merchant.favoriteFactories", icon: Heart, value: stats?.favoriteFactories, tone: "accent" as const },
    { key: "merchant.totalSpent", icon: DollarSign, value: stats?.totalSpent, tone: "success" as const, isCurrency: true },
  ];

  const toneClasses: Record<string, string> = {
    primary: "bg-primary-50 text-primary-600",
    success: "bg-success-50 text-success-600",
    warning: "bg-warning-50 text-warning-600",
    error: "bg-error-50 text-error-600",
    accent: "bg-accent-50 text-accent-600",
  };

  if (loading) {
    return (
      <div>
        <PageHeader title={t("merchant.dash")} description={t("merchant.dashSub")} />
        <div className="skeleton h-32 rounded-2xl mb-6" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {Array.from({ length: 7 }).map((_, i) => (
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
        <PageHeader title={t("merchant.dash")} description={t("merchant.dashSub")} />
        <ErrorState message={error} />
      </div>
    );
  }

  return (
    <div>
      {/* Hero */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-accent-600 to-accent-800 p-6 lg:p-8 mb-6 text-white">
        <div className="absolute inset-0 opacity-10">
          <div className="absolute -right-10 -top-10 w-48 h-48 rounded-full bg-white blur-3xl" />
          <div className="absolute -left-10 -bottom-10 w-48 h-48 rounded-full bg-primary-400 blur-3xl" />
        </div>
        <div className="relative">
          <p className="text-sm text-white/70 font-500">{t("merchant.dashSub")}</p>
          <h1 className="font-display text-2xl lg:text-3xl font-800 mt-1">
            {companyName || t("merchant.dash")}
          </h1>
          <div className="flex flex-wrap items-center gap-4 mt-4">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-success-300" />
              <span className="text-sm text-white/80">
                {stats?.totalOrders ?? 0} {t("merchant.totalOrders")}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <DollarSign className="w-4 h-4 text-success-300" />
              <span className="text-sm text-white/80">
                {formatCurrency(stats?.totalSpent ?? 0)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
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
                {card.isCurrency
                  ? formatCurrency(card.value ?? 0)
                  : (card.value ?? 0).toLocaleString(lang === "ar" ? "ar-EG" : "en-GB")}
              </p>
              <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide mt-1">{t(card.key)}</p>
            </div>
          );
        })}
      </div>

      {/* Quick actions */}
      <div className="bg-white rounded-xl border border-secondary-200 p-5 mb-6">
        <h2 className="font-display text-base font-700 text-secondary-900 mb-4">{t("merchant.quickActions")}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <button
            onClick={() => onNavigate("m-factories")}
            className="flex items-center gap-3 p-4 rounded-lg border border-secondary-200 hover:border-accent-300 hover:bg-accent-50/50 transition-all text-start"
          >
            <div className="w-10 h-10 rounded-lg bg-accent-50 text-accent-600 flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-600 text-secondary-900">{t("merchant.browseFactories")}</p>
              <p className="text-xs text-secondary-400">{t("merchant.factoriesSub")}</p>
            </div>
            <ArrowRight className="w-4 h-4 text-secondary-300" />
          </button>
          <button
            onClick={() => onNavigate("m-catalog")}
            className="flex items-center gap-3 p-4 rounded-lg border border-secondary-200 hover:border-primary-300 hover:bg-primary-50/50 transition-all text-start"
          >
            <div className="w-10 h-10 rounded-lg bg-primary-50 text-primary-600 flex items-center justify-center">
              <Search className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-600 text-secondary-900">{t("merchant.catalog")}</p>
              <p className="text-xs text-secondary-400">{t("merchant.catalogSub")}</p>
            </div>
            <ArrowRight className="w-4 h-4 text-secondary-300" />
          </button>
          <button
            onClick={() => onNavigate("m-rfq")}
            className="flex items-center gap-3 p-4 rounded-lg border border-secondary-200 hover:border-success-300 hover:bg-success-50/50 transition-all text-start"
          >
            <div className="w-10 h-10 rounded-lg bg-success-50 text-success-600 flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <p className="text-sm font-600 text-secondary-900">{t("merchant.newRfq")}</p>
              <p className="text-xs text-secondary-400">{t("merchant.rfqSub")}</p>
            </div>
            <ArrowRight className="w-4 h-4 text-secondary-300" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Orders */}
        <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-secondary-100">
            <h2 className="font-display text-base font-700 text-secondary-900">{t("merchant.recentOrders")}</h2>
            <button
              onClick={() => onNavigate("m-orders")}
              className="text-xs font-600 text-primary-600 hover:text-primary-700 flex items-center gap-1"
            >
              {t("dash.viewAll")} <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {recentOrders.length === 0 ? (
            <EmptyState
              title={t("merchant.noOrders")}
              action={
                <Button size="sm" onClick={() => onNavigate("m-factories")}>
                  <ShoppingCart className="w-4 h-4" /> {t("merchant.newOrder")}
                </Button>
              }
            />
          ) : (
            <div className="divide-y divide-secondary-50">
              {recentOrders.map((order) => (
                <div key={order.id} className="flex items-center gap-3 px-5 py-3 hover:bg-secondary-50/50 transition-colors">
                  <div className="w-9 h-9 rounded-lg bg-secondary-100 text-secondary-500 flex items-center justify-center shrink-0">
                    <Package className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-600 text-secondary-900 truncate">{order.order_number}</p>
                    <p className="text-xs text-secondary-400 truncate">
                      {factoryName(order.factory)} · {formatDate(order.created_at, lang)}
                    </p>
                  </div>
                  <Badge tone={statusTone(order.status)}>{t(`merchant.${order.status}`)}</Badge>
                  <p className="text-sm font-700 text-secondary-900 w-24 text-end tabular-nums">
                    {formatCurrency(order.total)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent RFQs */}
        <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-secondary-100">
            <h2 className="font-display text-base font-700 text-secondary-900">{t("merchant.recentRfqs")}</h2>
            <button
              onClick={() => onNavigate("m-rfq")}
              className="text-xs font-600 text-primary-600 hover:text-primary-700 flex items-center gap-1"
            >
              {t("dash.viewAll")} <ArrowRight className="w-3 h-3" />
            </button>
          </div>
          {recentRfqs.length === 0 ? (
            <EmptyState
              title={t("merchant.noRfqs")}
              action={
                <Button size="sm" onClick={() => onNavigate("m-rfq")}>
                  <FileText className="w-4 h-4" /> {t("merchant.newRfq")}
                </Button>
              }
            />
          ) : (
            <div className="divide-y divide-secondary-50">
              {recentRfqs.map((rfq) => (
                <div key={rfq.id} className="flex items-center gap-3 px-5 py-3 hover:bg-secondary-50/50 transition-colors">
                  <div className="w-9 h-9 rounded-lg bg-secondary-100 text-secondary-500 flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-600 text-secondary-900 truncate">{rfq.title}</p>
                    <p className="text-xs text-secondary-400 truncate">
                      {rfq.rfq_number} · {factoryName(rfq.factory)} · {formatDate(rfq.created_at, lang)}
                    </p>
                  </div>
                  <Badge tone={rfqStatusTone(rfq.status)}>{t(`merchant.${rfq.status}`)}</Badge>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
