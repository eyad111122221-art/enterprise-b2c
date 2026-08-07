import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { PageHeader, ErrorState } from "@/components/ui/states";
import { KPICard } from "@/components/ui/Charts";
import Badge from "@/components/ui/Badge";
import { DollarSign, Users, ShoppingBag, Package, Factory, Store, Truck, Wallet, Activity, AlertTriangle, Zap, Cpu, HardDrive, TrendingUp, Calendar, Bell, Server } from "lucide-react";
import { getSuperAdminStats, type SuperAdminStats } from "@/lib/services/superAdminService";
import { supabase } from "@/lib/supabase";

export default function SuperAdminDashboardPage() {
  const { profile } = useAuth();
  const isAdmin = profile?.role === "admin" || profile?.role === "super_admin";

  const [stats, setStats] = useState<SuperAdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [crmCount, setCrmCount] = useState(0);
  const [erpCount, setErpCount] = useState(0);
  const [aiCount, setAiCount] = useState(0);
  const [marketingCount, setMarketingCount] = useState(0);
  const [biCount, setBiCount] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    const [s, crm, erp, ai, mkt, bi] = await Promise.all([
      getSuperAdminStats(),
      supabase.from("crm_leads").select("id", { count: "exact", head: true }),
      supabase.from("erp_stock_levels").select("id", { count: "exact", head: true }),
      supabase.from("ai_conversations").select("id", { count: "exact", head: true }),
      supabase.from("marketing_campaigns").select("id", { count: "exact", head: true }),
      supabase.from("bi_daily_summaries").select("id", { count: "exact", head: true }),
    ]);
    setStats(s);
    setCrmCount(crm.count ?? 0);
    setErpCount(erp.count ?? 0);
    setAiCount(ai.count ?? 0);
    setMarketingCount(mkt.count ?? 0);
    setBiCount(bi.count ?? 0);
    setLoading(false);
  }, []);

  useEffect(() => { if (isAdmin) void load(); else setLoading(false); }, [isAdmin, load]);

  if (!isAdmin) return <ErrorState message="Access denied" />;

  return (
    <div>
      <PageHeader title="Super Admin Control Center" description="Complete platform oversight — revenue, users, modules, health, and infrastructure." />

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 16 }).map((_, i) => <div key={i} className="skeleton h-28 rounded-xl" />)}
        </div>
      ) : (
        <>
          {/* Revenue Section */}
          <h3 className="text-sm font-semibold text-secondary-400 uppercase tracking-wider mb-3">Revenue</h3>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <KPICard label="Total Revenue" value={`EGP ${(stats?.totalRevenue ?? 0).toLocaleString()}`} icon={<DollarSign className="w-5 h-5" />} color="text-success-600 bg-success-50" />
            <KPICard label="Daily Revenue" value={`EGP ${(stats?.dailyRevenue ?? 0).toLocaleString()}`} icon={<Calendar className="w-5 h-5" />} color="text-primary-600 bg-primary-50" />
            <KPICard label="Monthly Revenue" value={`EGP ${(stats?.monthlyRevenue ?? 0).toLocaleString()}`} icon={<TrendingUp className="w-5 h-5" />} color="text-accent-600 bg-accent-50" />
            <KPICard label="Subscription Revenue" value={`EGP ${(stats?.subscriptionRevenue ?? 0).toLocaleString()}`} icon={<Wallet className="w-5 h-5" />} color="text-primary-600 bg-primary-50" />
          </div>

          {/* Users Section */}
          <h3 className="text-sm font-semibold text-secondary-400 uppercase tracking-wider mb-3">Users</h3>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <KPICard label="Active Users" value={stats?.activeUsers ?? 0} icon={<Users className="w-5 h-5" />} color="text-primary-600 bg-primary-50" />
            <KPICard label="Customers" value={stats?.customers ?? 0} icon={<ShoppingBag className="w-5 h-5" />} color="text-accent-600 bg-accent-50" />
            <KPICard label="Merchants" value={stats?.merchants ?? 0} icon={<Store className="w-5 h-5" />} color="text-success-600 bg-success-50" />
            <KPICard label="Factories" value={stats?.factories ?? 0} icon={<Factory className="w-5 h-5" />} color="text-warning-600 bg-warning-50" />
            <KPICard label="Dropshippers" value={stats?.dropshippers ?? 0} icon={<Truck className="w-5 h-5" />} color="text-primary-600 bg-primary-50" />
            <KPICard label="Pending Approvals" value={stats?.pendingApprovals ?? 0} icon={<Bell className="w-5 h-5" />} color={stats?.pendingApprovals ? "text-error-600 bg-error-50" : "text-success-600 bg-success-50"} />
          </div>

          {/* Commerce Section */}
          <h3 className="text-sm font-semibold text-secondary-400 uppercase tracking-wider mb-3">Commerce</h3>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <KPICard label="Orders" value={stats?.orders ?? 0} icon={<ShoppingBag className="w-5 h-5" />} color="text-primary-600 bg-primary-50" />
            <KPICard label="Products" value={stats?.products ?? 0} icon={<Package className="w-5 h-5" />} color="text-accent-600 bg-accent-50" />
            <KPICard label="Wallet Balance" value={`EGP ${(stats?.walletBalance ?? 0).toLocaleString()}`} icon={<Wallet className="w-5 h-5" />} color="text-success-600 bg-success-50" />
            <KPICard label="Pending Approvals" value={stats?.pendingApprovals ?? 0} icon={<AlertTriangle className="w-5 h-5" />} color="text-warning-600 bg-warning-50" />
          </div>

          {/* Modules Section */}
          <h3 className="text-sm font-semibold text-secondary-400 uppercase tracking-wider mb-3">Platform Modules</h3>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <KPICard label="CRM Records" value={crmCount} icon={<Users className="w-5 h-5" />} color="text-primary-600 bg-primary-50" />
            <KPICard label="ERP Items" value={erpCount} icon={<Package className="w-5 h-5" />} color="text-accent-600 bg-accent-50" />
            <KPICard label="AI Conversations" value={aiCount} icon={<Cpu className="w-5 h-5" />} color="text-success-600 bg-success-50" />
            <KPICard label="Marketing Campaigns" value={marketingCount} icon={<TrendingUp className="w-5 h-5" />} color="text-warning-600 bg-warning-50" />
            <KPICard label="BI Summaries" value={biCount} icon={<Activity className="w-5 h-5" />} color="text-primary-600 bg-primary-50" />
            <KPICard label="API Usage" value={(stats?.apiUsage ?? 0).toLocaleString()} icon={<Zap className="w-5 h-5" />} color="text-accent-600 bg-accent-50" />
          </div>

          {/* Infrastructure Section */}
          <h3 className="text-sm font-semibold text-secondary-400 uppercase tracking-wider mb-3">Infrastructure</h3>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <KPICard label="Background Jobs" value={stats?.backgroundJobs ?? 0} icon={<Server className="w-5 h-5" />} color="text-primary-600 bg-primary-50" />
            <KPICard label="Errors" value={stats?.errors ?? 0} icon={<AlertTriangle className="w-5 h-5" />} color={(stats?.errors ?? 0) > 50 ? "text-error-600 bg-error-50" : "text-success-600 bg-success-50"} />
            <KPICard label="Avg Response Time" value={`${(stats?.avgResponseTime ?? 0).toFixed(0)}ms`} icon={<Zap className="w-5 h-5" />} color="text-accent-600 bg-accent-50" />
            <KPICard label="Storage Usage" value={`${(stats?.storageUsage ?? 0).toFixed(1)} MB`} icon={<HardDrive className="w-5 h-5" />} color="text-primary-600 bg-primary-50" />
          </div>

          {/* Platform Health */}
          <div className="bg-white rounded-xl border border-secondary-200 p-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${stats?.platformHealth === "healthy" ? "bg-success-50" : "bg-error-50"}`}>
                  <Activity className={`w-6 h-6 ${stats?.platformHealth === "healthy" ? "text-success-600" : "text-error-600"}`} />
                </div>
                <div>
                  <p className="font-semibold text-secondary-900">Platform Health</p>
                  <p className="text-sm text-secondary-400">Overall system status</p>
                </div>
              </div>
              <Badge tone={stats?.platformHealth === "healthy" ? "success" : "error"}>{stats?.platformHealth === "healthy" ? "Healthy" : "Degraded"}</Badge>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
