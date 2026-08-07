import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { PageHeader, ErrorState, EmptyState } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import { BarChart3, TrendingUp, DollarSign, Package, Factory, Users, Megaphone, Brain, Boxes, Wallet } from "lucide-react";
import { BarChart, LineChart, KPICard } from "@/components/ui/Charts";

const REPORT_MODULES = [
  { key: "sales", label: "Sales", icon: TrendingUp, color: "text-primary-600 bg-primary-50" },
  { key: "revenue", label: "Revenue", icon: DollarSign, color: "text-success-600 bg-success-50" },
  { key: "profit", label: "Profit", icon: DollarSign, color: "text-accent-600 bg-accent-50" },
  { key: "inventory", label: "Inventory", icon: Package, color: "text-warning-600 bg-warning-50" },
  { key: "manufacturing", label: "Manufacturing", icon: Factory, color: "text-primary-600 bg-primary-50" },
  { key: "crm", label: "CRM", icon: Users, color: "text-accent-600 bg-accent-50" },
  { key: "marketing", label: "Marketing", icon: Megaphone, color: "text-warning-600 bg-warning-50" },
  { key: "ai", label: "AI", icon: Brain, color: "text-primary-600 bg-primary-50" },
  { key: "erp", label: "ERP", icon: Boxes, color: "text-accent-600 bg-accent-50" },
  { key: "finance", label: "Finance", icon: Wallet, color: "text-success-600 bg-success-50" },
] as const;

type ReportModule = typeof REPORT_MODULES[number]["key"];

export default function BIReportsPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [activeReport, setActiveReport] = useState<ReportModule>("sales");
  const [daily, setDaily] = useState<Record<string, unknown>[]>([]);
  const [monthly, setMonthly] = useState<Record<string, unknown>[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const [d, m] = await Promise.all([
      supabase.from("bi_daily_summaries").select("*").order("summary_date", { ascending: true }).limit(30),
      supabase.from("bi_monthly_summaries").select("*").order("year", { ascending: false }).order("month", { ascending: false }).limit(12),
    ]);
    setDaily((d.data as Record<string, unknown>[]) ?? []);
    setMonthly((m.data as Record<string, unknown>[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  if (!isAdmin) return <ErrorState message="Access denied" />;

  const getChartData = () => {
    if (activeReport === "sales" || activeReport === "revenue") {
      return daily.map((d) => ({ label: String(d.summary_date).slice(5), value: Number(d.total_revenue) }));
    }
    if (activeReport === "profit") {
      return daily.map((d) => ({ label: String(d.summary_date).slice(5), value: Number(d.total_profit) }));
    }
    if (activeReport === "inventory" || activeReport === "manufacturing" || activeReport === "erp") {
      return daily.map((d) => ({ label: String(d.summary_date).slice(5), value: Number(d.units_sold) }));
    }
    return daily.map((d) => ({ label: String(d.summary_date).slice(5), value: Number(d.total_orders) }));
  };

  const getMonthlyData = () => {
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    return monthly.slice().reverse().map((m) => ({
      label: `${months[(Number(m.month) - 1) as number] ?? ""} ${m.year}`,
      value: activeReport === "sales" || activeReport === "revenue" ? Number(m.total_revenue) : Number(m.total_orders),
    }));
  };

  const chartData = getChartData();
  const monthlyData = getMonthlyData();

  return (
    <div>
      <PageHeader title="BI Reports" description="Cross-module reports: sales, revenue, profit, inventory, manufacturing, CRM, marketing, AI, ERP, and finance." />

      {/* Module selector */}
      <div className="flex gap-2 mb-5 flex-wrap">
        {REPORT_MODULES.map((m) => {
          const Icon = m.icon;
          return (
            <button
              key={m.key}
              onClick={() => setActiveReport(m.key)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeReport === m.key ? "bg-primary-600 text-white" : "bg-white border border-secondary-200 text-secondary-600 hover:border-primary-300"}`}
            >
              <Icon className="w-4 h-4" /> {m.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-28 rounded-xl" />)}
        </div>
      ) : daily.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No data available" message="Reports will appear once summary data is populated." /></div>
      ) : (
        <>
          {/* Summary KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <KPICard label="Total Revenue" value={`EGP ${daily.reduce((s, d) => s + Number(d.total_revenue), 0).toLocaleString()}`} icon={<DollarSign className="w-5 h-5" />} color="text-success-600 bg-success-50" />
            <KPICard label="Total Orders" value={daily.reduce((s, d) => s + Number(d.total_orders), 0).toLocaleString()} icon={<TrendingUp className="w-5 h-5" />} color="text-primary-600 bg-primary-50" />
            <KPICard label="Units Sold" value={daily.reduce((s, d) => s + Number(d.units_sold), 0).toLocaleString()} icon={<Package className="w-5 h-5" />} color="text-accent-600 bg-accent-50" />
            <KPICard label="Avg Order Value" value={`EGP ${(daily.reduce((s, d) => s + Number(d.avg_order_value), 0) / (daily.length || 1)).toFixed(0)}`} icon={<DollarSign className="w-5 h-5" />} color="text-warning-600 bg-warning-50" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Daily Trend */}
            <div className="bg-white rounded-xl border border-secondary-200 p-5">
              <h3 className="font-semibold text-secondary-900 mb-4 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-primary-500" /> {REPORT_MODULES.find((m) => m.key === activeReport)?.label} — Daily (30d)
              </h3>
              {chartData.length === 0 ? <EmptyState title="No data" /> : (
                <LineChart data={chartData} color="#6366f1" valueFormat={(v) => v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v.toFixed(0)} />
              )}
            </div>

            {/* Monthly Comparison */}
            <div className="bg-white rounded-xl border border-secondary-200 p-5">
              <h3 className="font-semibold text-secondary-900 mb-4 flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-accent-500" /> Monthly Comparison (12mo)
              </h3>
              {monthlyData.length === 0 ? <EmptyState title="No data" /> : (
                <BarChart data={monthlyData} valueFormat={(v) => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v.toFixed(0)} />
              )}
            </div>
          </div>

          {/* Data Table */}
          <div className="bg-white rounded-xl border border-secondary-200 p-5 mt-5">
            <h3 className="font-semibold text-secondary-900 mb-4">Daily Breakdown</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-secondary-200 text-left text-xs text-secondary-400 uppercase">
                    <th className="px-4 py-3 font-semibold">Date</th>
                    <th className="px-4 py-3 font-semibold">Orders</th>
                    <th className="px-4 py-3 font-semibold">Revenue</th>
                    <th className="px-4 py-3 font-semibold">Profit</th>
                    <th className="px-4 py-3 font-semibold">GMV</th>
                    <th className="px-4 py-3 font-semibold">New Users</th>
                    <th className="px-4 py-3 font-semibold">Units Sold</th>
                  </tr>
                </thead>
                <tbody>
                  {daily.slice().reverse().slice(0, 15).map((d, i) => (
                    <tr key={i} className="border-b border-secondary-50 last:border-0 hover:bg-secondary-50">
                      <td className="px-4 py-3 font-medium text-secondary-700">{String(d.summary_date)}</td>
                      <td className="px-4 py-3">{Number(d.total_orders).toLocaleString()}</td>
                      <td className="px-4 py-3 font-semibold text-success-600">EGP {Number(d.total_revenue).toLocaleString()}</td>
                      <td className="px-4 py-3 text-accent-600">EGP {Number(d.total_profit).toLocaleString()}</td>
                      <td className="px-4 py-3 text-secondary-600">EGP {Number(d.total_gmv).toLocaleString()}</td>
                      <td className="px-4 py-3">{Number(d.new_customers) + Number(d.new_merchants) + Number(d.new_factories) + Number(d.new_dropshippers)}</td>
                      <td className="px-4 py-3">{Number(d.units_sold).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
