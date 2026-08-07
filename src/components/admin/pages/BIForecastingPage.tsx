import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { PageHeader, ErrorState, EmptyState } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import { LineChart, KPICard } from "@/components/ui/Charts";
import { TrendingUp, TrendingDown, Users, DollarSign, ShoppingCart, Package, AlertTriangle } from "lucide-react";
import type { BIForecastRow, BIForecastMetric } from "@/lib/types";
import { getForecasts } from "@/lib/services/biService";

const METRICS: { key: BIForecastMetric; label: string; icon: typeof TrendingUp; color: string }[] = [
  { key: "revenue", label: "Revenue Forecast", icon: DollarSign, color: "#10b981" },
  { key: "sales", label: "Sales Forecast", icon: ShoppingCart, color: "#6366f1" },
  { key: "orders", label: "Orders Forecast", icon: ShoppingCart, color: "#f59e0b" },
  { key: "customer_growth", label: "Customer Growth", icon: Users, color: "#8b5cf6" },
  { key: "churn", label: "Churn Prediction", icon: TrendingDown, color: "#ef4444" },
  { key: "inventory", label: "Inventory Forecast", icon: Package, color: "#06b6d4" },
];

export default function BIForecastingPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [forecasts, setForecasts] = useState<BIForecastRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeMetric, setActiveMetric] = useState<BIForecastMetric>("revenue");

  const load = useCallback(async () => {
    setLoading(true);
    setForecasts(await getForecasts());
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  if (!isAdmin) return <ErrorState message="Access denied" />;

  const metricForecasts = forecasts.filter((f) => f.metric === activeMetric);
  const chartData = metricForecasts.map((f) => ({ label: f.target_date.slice(5), value: Number(f.predicted_value) }));
  const avgConfidence = metricForecasts.length > 0 ? metricForecasts.reduce((s, f) => s + Number(f.confidence_score), 0) / metricForecasts.length : 0;
  const latestForecast = metricForecasts[metricForecasts.length - 1];
  const firstForecast = metricForecasts[0];
  const growthRate = latestForecast && firstForecast && Number(firstForecast.predicted_value) > 0
    ? ((Number(latestForecast.predicted_value) - Number(firstForecast.predicted_value)) / Number(firstForecast.predicted_value)) * 100
    : 0;

  return (
    <div>
      <PageHeader title="Forecasting" description="Revenue, sales, inventory, customer growth, and churn predictions with confidence intervals." />

      {/* Metric selector */}
      <div className="flex gap-2 mb-5 flex-wrap">
        {METRICS.map((m) => {
          const Icon = m.icon;
          return (
            <button
              key={m.key}
              onClick={() => setActiveMetric(m.key)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${activeMetric === m.key ? "bg-primary-600 text-white" : "bg-white border border-secondary-200 text-secondary-600 hover:border-primary-300"}`}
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
      ) : metricForecasts.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No forecast data" message="Forecasts will appear once the prediction models generate data." /></div>
      ) : (
        <>
          {/* Summary KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <KPICard label="Latest Prediction" value={Number(latestForecast?.predicted_value ?? 0).toLocaleString()} icon={<TrendingUp className="w-5 h-5" />} color="text-primary-600 bg-primary-50" />
            <KPICard label="Confidence" value={`${avgConfidence.toFixed(0)}%`} icon={<TrendingUp className="w-5 h-5" />} color="text-success-600 bg-success-50" />
            <KPICard label="Growth Rate" value={`${growthRate.toFixed(1)}%`} icon={growthRate >= 0 ? <TrendingUp className="w-5 h-5" /> : <TrendingDown className="w-5 h-5" />} color={growthRate >= 0 ? "text-success-600 bg-success-50" : "text-error-600 bg-error-50"} />
            <KPICard label="Data Points" value={metricForecasts.length} icon={<Package className="w-5 h-5" />} color="text-accent-600 bg-accent-50" />
          </div>

          {/* Forecast Chart */}
          <div className="bg-white rounded-xl border border-secondary-200 p-5 mb-5">
            <h3 className="font-semibold text-secondary-900 mb-4">{METRICS.find((m) => m.key === activeMetric)?.label}</h3>
            <LineChart data={chartData} color={METRICS.find((m) => m.key === activeMetric)?.color ?? "#6366f1"} valueFormat={(v) => v >= 1000 ? `${(v / 1000).toFixed(1)}k` : v.toFixed(0)} />
          </div>

          {/* Forecast Table with Confidence Intervals */}
          <div className="bg-white rounded-xl border border-secondary-200 p-5">
            <h3 className="font-semibold text-secondary-900 mb-4">Forecast Details</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-secondary-200 text-left text-xs text-secondary-400 uppercase">
                    <th className="px-4 py-3 font-semibold">Date</th>
                    <th className="px-4 py-3 font-semibold">Predicted</th>
                    <th className="px-4 py-3 font-semibold">Lower Bound</th>
                    <th className="px-4 py-3 font-semibold">Upper Bound</th>
                    <th className="px-4 py-3 font-semibold">Confidence</th>
                    <th className="px-4 py-3 font-semibold">Range</th>
                  </tr>
                </thead>
                <tbody>
                  {metricForecasts.slice(0, 20).map((f) => (
                    <tr key={f.id} className="border-b border-secondary-50 last:border-0 hover:bg-secondary-50">
                      <td className="px-4 py-3 font-medium text-secondary-700">{f.target_date}</td>
                      <td className="px-4 py-3 font-bold text-primary-600">{Number(f.predicted_value).toLocaleString()}</td>
                      <td className="px-4 py-3 text-secondary-400">{Number(f.confidence_lower).toLocaleString()}</td>
                      <td className="px-4 py-3 text-secondary-400">{Number(f.confidence_upper).toLocaleString()}</td>
                      <td className="px-4 py-3"><Badge tone={Number(f.confidence_score) >= 75 ? "success" : Number(f.confidence_score) >= 50 ? "warning" : "error"}>{Number(f.confidence_score).toFixed(0)}%</Badge></td>
                      <td className="px-4 py-3 text-secondary-400">{(Number(f.confidence_upper) - Number(f.confidence_lower)).toLocaleString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Churn Warning */}
          {activeMetric === "churn" && metricForecasts.some((f) => Number(f.predicted_value) > 10) && (
            <div className="mt-5 flex items-center gap-3 bg-error-50 border border-error-200 rounded-xl p-4">
              <AlertTriangle className="w-5 h-5 text-error-600" />
              <div>
                <p className="text-sm font-bold text-error-700">High Churn Risk Detected</p>
                <p className="text-xs text-error-500">Predicted churn rate exceeds safe thresholds. Consider retention campaigns.</p>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
