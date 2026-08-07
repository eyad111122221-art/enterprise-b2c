import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { PageHeader, ErrorState, EmptyState } from "@/components/ui/states";
import { KPICard, LineChart, BarChart, DonutChart, ProgressBar } from "@/components/ui/Charts";
import Badge from "@/components/ui/Badge";
import { DollarSign, ShoppingCart, Users, Building2, Package, Megaphone, TrendingUp, TrendingDown, AlertTriangle, Sparkles, ArrowUpRight } from "lucide-react";
import type { BIDailySummaryRow, BIAIInsightRow, BIAlertRow, BIScorecardRow } from "@/lib/types";
import { getExecutiveKPIs, type ExecutiveKPIs } from "@/lib/services/biService";

export default function BIExecutiveDashboardPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [kpis, setKPIs] = useState<ExecutiveKPIs | null>(null);
  const [daily, setDaily] = useState<BIDailySummaryRow[]>([]);
  const [insights, setInsights] = useState<BIAIInsightRow[]>([]);
  const [alerts, setAlerts] = useState<BIAlertRow[]>([]);
  const [scorecards, setScorecards] = useState<BIScorecardRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const [k, d, ins, alts, sc] = await Promise.all([
      getExecutiveKPIs(),
      supabase.from("bi_daily_summaries").select("*").order("summary_date", { ascending: true }).limit(30),
      supabase.from("bi_ai_insights").select("*").eq("status", "active").order("created_at", { ascending: false }).limit(5),
      supabase.from("bi_alerts").select("*").eq("status", "active").order("created_at", { ascending: false }).limit(5),
      supabase.from("bi_scorecards").select("*").limit(6),
    ]);
    setKPIs(k);
    setDaily((d.data as BIDailySummaryRow[]) ?? []);
    setInsights((ins.data as BIAIInsightRow[]) ?? []);
    setAlerts((alts.data as BIAlertRow[]) ?? []);
    setScorecards((sc.data as BIScorecardRow[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  if (!isAdmin) return <ErrorState message="Access denied" />;

  const revenueData = daily.map((d) => ({ label: d.summary_date.slice(5), value: Number(d.total_revenue) }));
  const ordersData = daily.map((d) => ({ label: d.summary_date.slice(5), value: d.total_orders }));
  const audienceData = [
    { label: "Customers", value: kpis?.totalCustomers ?? 0 },
    { label: "Merchants", value: kpis?.totalMerchants ?? 0 },
    { label: "Factories", value: kpis?.totalFactories ?? 0 },
    { label: "Dropshippers", value: kpis?.totalDropshippers ?? 0 },
  ];

  return (
    <div>
      <PageHeader title="Executive Dashboard" description="Real-time KPIs, growth trends, AI insights, and business alerts across all modules." />

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => <div key={i} className="skeleton h-28 rounded-xl" />)}
        </div>
      ) : (
        <>
          {/* Active Alerts */}
          {alerts.length > 0 && (
            <div className="mb-5">
              <h3 className="text-sm font-semibold text-secondary-500 uppercase mb-2">Active Alerts</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {alerts.map((a) => (
                  <div key={a.id} className={`flex items-start gap-3 rounded-xl border p-4 ${
                    a.severity === "critical" ? "bg-error-50 border-error-200" :
                    a.severity === "high" ? "bg-warning-50 border-warning-200" :
                    "bg-secondary-50 border-secondary-200"
                  }`}>
                    <AlertTriangle className={`w-5 h-5 shrink-0 ${
                      a.severity === "critical" ? "text-error-600" :
                      a.severity === "high" ? "text-warning-600" : "text-secondary-500"
                    }`} />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-secondary-800 truncate">{a.title}</p>
                      <p className="text-xs text-secondary-500 mt-0.5 line-clamp-2">{a.message}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <KPICard label="Total Orders" value={(kpis?.totalOrders ?? 0).toLocaleString()} icon={<ShoppingCart className="w-5 h-5" />} color="text-primary-600 bg-primary-50" />
            <KPICard label="Total Products" value={(kpis?.totalProducts ?? 0).toLocaleString()} icon={<Package className="w-5 h-5" />} color="text-accent-600 bg-accent-50" />
            <KPICard label="Customers" value={(kpis?.totalCustomers ?? 0).toLocaleString()} icon={<Users className="w-5 h-5" />} color="text-success-600 bg-success-50" />
            <KPICard label="Merchants" value={(kpis?.totalMerchants ?? 0).toLocaleString()} icon={<Building2 className="w-5 h-5" />} color="text-warning-600 bg-warning-50" />
            <KPICard label="Factories" value={(kpis?.totalFactories ?? 0).toLocaleString()} icon={<Building2 className="w-5 h-5" />} color="text-primary-600 bg-primary-50" />
            <KPICard label="Dropshippers" value={(kpis?.totalDropshippers ?? 0).toLocaleString()} icon={<Users className="w-5 h-5" />} color="text-accent-600 bg-accent-50" />
            <KPICard label="Active Campaigns" value={(kpis?.totalCampaigns ?? 0).toLocaleString()} icon={<Megaphone className="w-5 h-5" />} color="text-warning-600 bg-warning-50" />
            <KPICard label="GMV (Est.)" value={`EGP ${((kpis?.totalOrders ?? 0) * 500).toLocaleString()}`} icon={<DollarSign className="w-5 h-5" />} color="text-success-600 bg-success-50" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-6">
            {/* Revenue Trend */}
            <div className="bg-white rounded-xl border border-secondary-200 p-5">
              <h3 className="font-semibold text-secondary-900 mb-4 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-success-500" /> Revenue Trend (30 days)
              </h3>
              {revenueData.length === 0 ? <EmptyState title="No data yet" /> : (
                <LineChart data={revenueData} color="#10b981" valueFormat={(v) => `EGP ${(v / 1000).toFixed(0)}k`} />
              )}
            </div>

            {/* Orders Trend */}
            <div className="bg-white rounded-xl border border-secondary-200 p-5">
              <h3 className="font-semibold text-secondary-900 mb-4 flex items-center gap-2">
                <ShoppingCart className="w-4 h-4 text-primary-500" /> Orders Trend (30 days)
              </h3>
              {ordersData.length === 0 ? <EmptyState title="No data yet" /> : (
                <LineChart data={ordersData} color="#6366f1" valueFormat={(v) => v.toFixed(0)} />
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-6">
            {/* Audience Distribution */}
            <div className="bg-white rounded-xl border border-secondary-200 p-5">
              <h3 className="font-semibold text-secondary-900 mb-4">Platform Users</h3>
              {audienceData.every((d) => d.value === 0) ? <EmptyState title="No users yet" /> : (
                <DonutChart data={audienceData} />
              )}
            </div>

            {/* Scorecards / Goal Tracking */}
            <div className="bg-white rounded-xl border border-secondary-200 p-5">
              <h3 className="font-semibold text-secondary-900 mb-4">Goal Tracking</h3>
              {scorecards.length === 0 ? <EmptyState title="No scorecards" /> : (
                <div className="space-y-4">
                  {scorecards.map((s) => (
                    <ProgressBar
                      key={s.id}
                      label={s.name}
                      value={Number(s.actual_value)}
                      max={Number(s.target_value)}
                      color={s.status === "achieved" || s.status === "exceeded" ? "bg-success-500" : s.status === "at_risk" ? "bg-warning-500" : s.status === "behind" ? "bg-error-500" : "bg-primary-500"}
                      valueFormat={(v) => s.unit === "EGP" ? `EGP ${(v / 1000).toFixed(0)}k` : s.unit === "percent" ? `${v}%` : v.toFixed(0)}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* AI Insights */}
          <div className="bg-white rounded-xl border border-secondary-200 p-5">
            <h3 className="font-semibold text-secondary-900 mb-4 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-accent-500" /> AI Executive Insights
            </h3>
            {insights.length === 0 ? <EmptyState title="No AI insights yet" message="AI insights will appear as the system analyzes your data." /> : (
              <div className="space-y-3">
                {insights.map((ins) => (
                  <div key={ins.id} className="flex items-start gap-3 bg-secondary-50 rounded-lg p-4">
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                      ins.severity === "critical" || ins.severity === "high" ? "bg-error-100" :
                      ins.severity === "medium" ? "bg-warning-100" : "bg-primary-100"
                    }`}>
                      <Sparkles className={`w-4 h-4 ${
                        ins.severity === "critical" || ins.severity === "high" ? "text-error-600" :
                        ins.severity === "medium" ? "text-warning-600" : "text-primary-600"
                      }`} />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-secondary-900">{ins.title}</span>
                        <Badge tone={ins.insight_type === "risk" ? "error" : ins.insight_type === "opportunity" ? "success" : "neutral"}>{ins.insight_type}</Badge>
                        <Badge tone="accent">{ins.category}</Badge>
                      </div>
                      <p className="text-sm text-secondary-500 mt-1">{ins.description}</p>
                      {ins.confidence_score > 0 && <p className="text-xs text-secondary-300 mt-1">Confidence: {ins.confidence_score}%</p>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
