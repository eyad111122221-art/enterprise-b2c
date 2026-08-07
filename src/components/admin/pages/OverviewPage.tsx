import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useCountry } from "@/context/CountryContext";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import Badge from "@/components/ui/Badge";
import {
  Users,
  User,
  Store,
  Factory,
  PackageOpen,
  Clock,
  Package,
  Globe2,
  TrendingUp,
  Activity,
  Server,
  Database,
  ShieldCheck,
  HardDrive,
  Zap,
  Wrench,
  ArrowRight,
} from "lucide-react";
import type { AuditLog } from "@/lib/types";

interface Stats {
  totalUsers: number;
  customers: number;
  merchants: number;
  factories: number;
  dropshippers: number;
  pendingApprovals: number;
  totalProducts: number;
  activeCountries: number;
  suspendedFactories: number;
}

interface Props {
  onNavigate: (section: string) => void;
}

export default function OverviewPage({ onNavigate }: Props) {
  const { activeCountry, countries } = useCountry();
  const { profile } = useAuth();
  const { t, lang } = useLang();
  const [stats, setStats] = useState<Stats | null>(null);
  const [activity, setActivity] = useState<AuditLog[]>([]);
  const [maintenance, setMaintenance] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const [usersRes, pendingRes, countriesRes, productsRes, auditRes, settingsRes] =
      await Promise.all([
        supabase.from("profiles").select("account_type, approval_status, is_active"),
        supabase.from("profiles").select("id", { count: "exact", head: true }).eq("account_type", "factory").eq("approval_status", "pending"),
        supabase.from("countries").select("is_active"),
        supabase.from("categories").select("id", { count: "exact", head: true }),
        supabase.from("audit_logs").select("*, actor:profiles!actor_id(email, full_name)").order("created_at", { ascending: false }).limit(10),
        supabase.from("system_settings").select("key, value").eq("key", "maintenance_mode").maybeSingle(),
      ]);

    const profiles = (usersRes.data as { account_type: string; approval_status: string; is_active: boolean }[]) ?? [];
    const s: Stats = {
      totalUsers: profiles.length,
      customers: profiles.filter((p) => p.account_type === "customer").length,
      merchants: profiles.filter((p) => p.account_type === "merchant").length,
      factories: profiles.filter((p) => p.account_type === "factory").length,
      dropshippers: profiles.filter((p) => p.account_type === "dropshipper").length,
      pendingApprovals: pendingRes.count ?? 0,
      totalProducts: productsRes.count ?? 0,
      activeCountries: ((countriesRes.data as { is_active: boolean }[]) ?? []).filter((c) => c.is_active).length,
      suspendedFactories: profiles.filter((p) => p.account_type === "factory" && p.approval_status === "suspended").length,
    };
    setStats(s);
    setActivity((auditRes.data as AuditLog[]) ?? []);
    setMaintenance((settingsRes.data as { value: string } | null)?.value === "true");
    setLoading(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const userCards = [
    { id: "users", label: t("dash.totalUsers"), value: stats?.totalUsers, icon: Users, tone: "primary" as const },
    { id: "users", label: t("dash.customers"), value: stats?.customers, icon: User, tone: "primary" as const },
    { id: "users", label: t("dash.merchants"), value: stats?.merchants, icon: Store, tone: "accent" as const },
    { id: "users", label: t("dash.factories"), value: stats?.factories, icon: Factory, tone: "primary" as const },
    { id: "users", label: t("dash.dropshippers"), value: stats?.dropshippers, icon: PackageOpen, tone: "accent" as const },
    { id: "approvals", label: t("dash.pendingApprovals"), value: stats?.pendingApprovals, icon: Clock, tone: "warning" as const, badge: stats?.pendingApprovals ? String(stats.pendingApprovals) : undefined },
  ];

  const healthCards = [
    { label: t("dash.uptime"), icon: Database, ok: true, value: t("dash.uptimeOk") },
    { label: t("dash.auth"), icon: ShieldCheck, ok: true, value: t("dash.authOk") },
    { label: t("dash.storage"), icon: HardDrive, ok: true, value: t("dash.storageOk") },
    { label: t("dash.edge"), icon: Zap, ok: true, value: t("dash.edgeOk") },
    { label: t("dash.maintenance"), icon: Wrench, ok: !maintenance, value: maintenance ? t("dash.maintenanceOn") : t("dash.maintenanceOff") },
  ];

  const timeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    const hours = Math.floor(mins / 60);
    const days = Math.floor(hours / 24);
    if (days > 0) return lang === "ar" ? `قبل ${days} يوم` : `${days}d ago`;
    if (hours > 0) return lang === "ar" ? `قبل ${hours} ساعة` : `${hours}h ago`;
    if (mins > 0) return lang === "ar" ? `قبل ${mins} دقيقة` : `${mins}m ago`;
    return lang === "ar" ? "الآن" : "just now";
  };

  return (
    <div className="space-y-6">
      {/* Hero */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-secondary-900 via-primary-900 to-secondary-950 text-white p-6 lg:p-8 shadow-card">
        <div
          className="absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              "radial-gradient(circle at 90% 20%, rgba(245,158,11,0.3) 0%, transparent 45%), radial-gradient(circle at 10% 80%, rgba(19,168,158,0.35) 0%, transparent 50%)",
          }}
        />
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="max-w-2xl">
            <p className="text-primary-300 text-sm font-600 uppercase tracking-wider">{t("dash.title")}</p>
            <h1 className="font-display text-2xl lg:text-3xl font-800 mt-1.5 leading-tight">
              {lang === "ar"
                ? `مرحبًا، ${profile?.full_name?.split(" ")[0] || profile?.email}`
                : `Welcome back, ${profile?.full_name?.split(" ")[0] || profile?.email}`}
            </h1>
            <p className="text-secondary-300 mt-2 text-sm lg:text-base leading-relaxed">{t("dash.sub")}</p>
          </div>
          {activeCountry && (
            <div className="shrink-0 bg-white/10 backdrop-blur rounded-xl p-4 border border-white/15">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center font-700 text-lg">{activeCountry.code}</div>
                <div>
                  <p className="font-700 text-lg">{activeCountry.name}</p>
                  <p className="text-xs text-secondary-300">{activeCountry.default_currency?.code} · {activeCountry.default_language}</p>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* User stat cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {userCards.map((c) => (
          <button
            key={c.label}
            onClick={() => onNavigate(c.id)}
            className="group text-left bg-white rounded-xl border border-secondary-200 p-4 hover:border-primary-300 hover:shadow-card transition-all animate-fade-in"
          >
            <div className="flex items-center justify-between">
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${c.tone === "warning" ? "bg-warning-50 text-warning-600" : c.tone === "accent" ? "bg-accent-50 text-accent-600" : "bg-primary-50 text-primary-600"}`}>
                <c.icon className="w-4.5 h-4.5" />
              </div>
              {c.badge && <span className="text-xs font-700 text-warning-700 bg-warning-100 px-1.5 py-0.5 rounded-full">{c.badge}</span>}
            </div>
            <p className="text-2xl font-700 text-secondary-900 mt-3">
              {loading ? <span className="skeleton inline-block w-10 h-7" /> : (c.value ?? 0)}
            </p>
            <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide mt-0.5">{c.label}</p>
          </button>
        ))}
      </div>

      {/* Products + Countries row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button onClick={() => onNavigate("categories")} className="group text-left bg-white rounded-xl border border-secondary-200 p-5 hover:border-primary-300 hover:shadow-card transition-all">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center"><Package className="w-5 h-5" /></div>
            <div>
              <p className="text-2xl font-700 text-secondary-900">{loading ? <span className="skeleton inline-block w-10 h-7" /> : (stats?.totalProducts ?? 0)}</p>
              <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide">{t("dash.totalProducts")}</p>
            </div>
          </div>
        </button>
        <button onClick={() => onNavigate("countries")} className="group text-left bg-white rounded-xl border border-secondary-200 p-5 hover:border-primary-300 hover:shadow-card transition-all">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-accent-50 text-accent-600 flex items-center justify-center"><Globe2 className="w-5 h-5" /></div>
            <div>
              <p className="text-2xl font-700 text-secondary-900">{loading ? <span className="skeleton inline-block w-10 h-7" /> : (stats?.activeCountries ?? 0)}</p>
              <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide">{t("dash.activeCountries")}</p>
            </div>
          </div>
        </button>
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-success-50 text-success-600 flex items-center justify-center"><TrendingUp className="w-5 h-5" /></div>
            <div>
              <p className="text-2xl font-700 text-secondary-400">—</p>
              <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide">{t("dash.revenue")}</p>
            </div>
          </div>
          <p className="text-xs text-secondary-400 mt-2">{t("dash.revenueSub")}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Recent activity */}
        <div className="lg:col-span-2 bg-white rounded-xl border border-secondary-200 p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Activity className="w-4.5 h-4.5 text-primary-600" />
              <h2 className="font-700 text-secondary-900">{t("dash.recentActivity")}</h2>
            </div>
            <button onClick={() => onNavigate("audit-logs")} className="text-xs font-600 text-primary-600 hover:text-primary-700 flex items-center gap-1">
              {t("dash.viewAll")} <ArrowRight className="w-3 h-3 rtl:rotate-180" />
            </button>
          </div>
          {activity.length === 0 ? (
            <p className="text-sm text-secondary-400 py-6 text-center">{t("dash.noActivity")}</p>
          ) : (
            <div className="space-y-2.5">
              {activity.map((log) => (
                <div key={log.id} className="flex items-center gap-3 py-2 border-b border-secondary-100 last:border-0">
                  <div className="w-8 h-8 rounded-lg bg-secondary-100 text-secondary-500 flex items-center justify-center shrink-0">
                    <Activity className="w-4 h-4" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-600 text-secondary-800 truncate">{log.action}</p>
                    <p className="text-xs text-secondary-400 truncate">
                      {log.actor?.email ?? "System"} · {log.entity_type ?? "—"}
                    </p>
                  </div>
                  <span className="text-xs text-secondary-400 shrink-0">{timeAgo(log.created_at)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* System health */}
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <div className="flex items-center gap-2 mb-4">
            <Server className="w-4.5 h-4.5 text-primary-600" />
            <h2 className="font-700 text-secondary-900">{t("dash.systemHealth")}</h2>
          </div>
          <div className="space-y-3">
            {healthCards.map((h) => (
              <div key={h.label} className="flex items-center gap-3">
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center ${h.ok ? "bg-success-50 text-success-600" : "bg-warning-50 text-warning-600"}`}>
                  <h.icon className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-600 text-secondary-700">{h.label}</p>
                </div>
                <Badge tone={h.ok ? "success" : "warning"} dot>{h.value}</Badge>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
