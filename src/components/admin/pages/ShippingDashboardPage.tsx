import { useEffect, useState } from "react";
import { Truck, Package, CheckCircle2, XCircle, RotateCcw, Banknote, TrendingUp, Clock, Percent } from "lucide-react";
import { PageHeader } from "@/components/ui/states";
import { KPICard, BarChart, DonutChart, ProgressBar } from "@/components/ui/Charts";
import { fetchShippingDashboardStats } from "@/lib/services/shippingLogisticsService";
import type { ShippingDashboardStats } from "@/lib/types";
import { formatCurrency } from "@/lib/formatUtils";

export default function ShippingDashboardPage() {
  const [stats, setStats] = useState<ShippingDashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchShippingDashboardStats()
      .then(setStats)
      .catch(() => setStats(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div>
        <PageHeader title="Shipping Dashboard" description="Logistics KPIs and provider performance" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => <div key={i} className="skeleton h-32 rounded-xl" />)}
        </div>
      </div>
    );
  }

  if (!stats) {
    return (
      <div>
        <PageHeader title="Shipping Dashboard" description="Logistics KPIs and provider performance" />
        <div className="bg-white rounded-xl border border-secondary-200 p-8 text-center text-secondary-400">
          Unable to load shipping data. Please try again.
        </div>
      </div>
    );
  }

  const statusData = [
    { label: "In Transit", value: stats.in_transit, color: "bg-primary-500" },
    { label: "Delivered", value: stats.delivered, color: "bg-success-500" },
    { label: "Failed", value: stats.failed, color: "bg-error-500" },
    { label: "Returned", value: stats.returned, color: "bg-warning-500" },
  ];

  const donutData = [
    { label: "Delivered", value: stats.delivered },
    { label: "In Transit", value: stats.in_transit },
    { label: "Failed", value: stats.failed },
    { label: "Returned", value: stats.returned },
  ].filter((d) => d.value > 0);

  return (
    <div>
      <PageHeader title="Shipping Dashboard" description="Logistics KPIs and provider performance" />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KPICard label="Total Shipments" value={stats.total_shipments} icon={<Truck className="w-5 h-5" />} color="text-primary-600 bg-primary-50" />
        <KPICard label="In Transit" value={stats.in_transit} icon={<Package className="w-5 h-5" />} color="text-accent-600 bg-accent-50" />
        <KPICard label="Delivered" value={stats.delivered} icon={<CheckCircle2 className="w-5 h-5" />} color="text-success-600 bg-success-50" />
        <KPICard label="Failed" value={stats.failed} icon={<XCircle className="w-5 h-5" />} color="text-error-600 bg-error-50" />
        <KPICard label="Returned" value={stats.returned} icon={<RotateCcw className="w-5 h-5" />} color="text-warning-600 bg-warning-50" />
        <KPICard label="COD Pending" value={stats.cod_pending} icon={<Banknote className="w-5 h-5" />} color="text-accent-600 bg-accent-50" />
        <KPICard label="Shipping Revenue" value={formatCurrency(stats.shipping_revenue)} icon={<TrendingUp className="w-5 h-5" />} color="text-success-600 bg-success-50" />
        <KPICard label="Shipping Cost" value={formatCurrency(stats.shipping_cost)} icon={<TrendingUp className="w-5 h-5" />} color="text-error-600 bg-error-50" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <h3 className="font-semibold text-secondary-900 mb-4">Shipment Status Distribution</h3>
          <BarChart data={statusData} height={220} />
        </div>
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <h3 className="font-semibold text-secondary-900 mb-4">Delivery Breakdown</h3>
          {donutData.length > 0 ? <DonutChart data={donutData} /> : <div className="flex items-center justify-center text-secondary-400 text-sm h-44">No data</div>}
        </div>
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <h3 className="font-semibold text-secondary-900 mb-4">Key Metrics</h3>
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary-50">
              <Percent className="w-5 h-5 text-primary-600" />
              <div>
                <p className="text-xs text-secondary-400">Delivery Success Rate</p>
                <p className="text-lg font-bold text-secondary-900">{stats.delivery_success_rate.toFixed(1)}%</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary-50">
              <Clock className="w-5 h-5 text-accent-600" />
              <div>
                <p className="text-xs text-secondary-400">Avg Delivery Time</p>
                <p className="text-lg font-bold text-secondary-900">{stats.avg_delivery_time_hours > 0 ? `${stats.avg_delivery_time_hours.toFixed(1)}h` : "—"}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary-50">
              <Banknote className="w-5 h-5 text-success-600" />
              <div>
                <p className="text-xs text-secondary-400">Shipping Profit</p>
                <p className="text-lg font-bold text-secondary-900">{formatCurrency(stats.shipping_revenue - stats.shipping_cost)}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-xl border border-secondary-200 p-5">
        <h3 className="font-semibold text-secondary-900 mb-4">Provider Performance</h3>
        {stats.provider_performance.length === 0 ? (
          <div className="text-center text-secondary-400 text-sm py-8">No provider data yet</div>
        ) : (
          <div className="space-y-4">
            {stats.provider_performance.map((p) => (
              <ProgressBar
                key={p.provider_id}
                label={p.provider_name}
                value={p.delivered}
                max={p.total}
                valueFormat={(v) => `${v} of ${p.total}`}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
