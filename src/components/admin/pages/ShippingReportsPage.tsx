import { useEffect, useState } from "react";
import { fetchShippingDashboardStats, exportShipmentsCsv, downloadCsv, fetchShipments } from "@/lib/services/shippingLogisticsService";
import type { ShippingDashboardStats, Shipment } from "@/lib/types";
import { PageHeader, EmptyState } from "@/components/ui/states";
import { KPICard, BarChart, ProgressBar } from "@/components/ui/Charts";
import Button from "@/components/ui/Button";
import { formatCurrency } from "@/lib/orderUtils";
import { Download, Truck, CheckCircle2, Clock, Banknote, TrendingUp, Percent } from "lucide-react";

export default function ShippingReportsPage() {
  const [stats, setStats] = useState<ShippingDashboardStats | null>(null);
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([fetchShippingDashboardStats(), fetchShipments()])
      .then(([s, sh]) => { setStats(s); setShipments(sh); })
      .catch(() => { setStats(null); setShipments([]); })
      .finally(() => setLoading(false));
  }, []);

  const handleExport = () => downloadCsv(`shipping-report-${Date.now()}.csv`, exportShipmentsCsv(shipments));

  if (loading) return <div><PageHeader title="Shipping Reports" /><div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-32 rounded-xl" />)}</div></div>;

  if (!stats) return <div><PageHeader title="Shipping Reports" /><div className="bg-white rounded-xl border border-secondary-200 p-8 text-center text-secondary-400">Unable to load report data.</div></div>;

  const statusData = [
    { label: "In Transit", value: stats.in_transit, color: "bg-primary-500" },
    { label: "Delivered", value: stats.delivered, color: "bg-success-500" },
    { label: "Failed", value: stats.failed, color: "bg-error-500" },
    { label: "Returned", value: stats.returned, color: "bg-warning-500" },
  ];

  return (
    <div>
      <PageHeader title="Shipping Reports" description="Comprehensive logistics analytics and exportable reports"
        action={<Button variant="outline" onClick={handleExport}><Download className="w-4 h-4" /> Export CSV</Button>} />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KPICard label="Total Shipments" value={stats.total_shipments} icon={<Truck className="w-5 h-5" />} />
        <KPICard label="Delivery Success Rate" value={`${stats.delivery_success_rate.toFixed(1)}%`} icon={<Percent className="w-5 h-5" />} color="text-success-600 bg-success-50" />
        <KPICard label="Avg Delivery Time" value={stats.avg_delivery_time_hours > 0 ? `${stats.avg_delivery_time_hours.toFixed(1)}h` : "—"} icon={<Clock className="w-5 h-5" />} color="text-accent-600 bg-accent-50" />
        <KPICard label="COD Pending" value={stats.cod_pending} icon={<Banknote className="w-5 h-5" />} color="text-warning-600 bg-warning-50" />
        <KPICard label="Shipping Revenue" value={formatCurrency(stats.shipping_revenue)} icon={<TrendingUp className="w-5 h-5" />} color="text-success-600 bg-success-50" />
        <KPICard label="Shipping Cost" value={formatCurrency(stats.shipping_cost)} icon={<TrendingUp className="w-5 h-5" />} color="text-error-600 bg-error-50" />
        <KPICard label="Shipping Profit" value={formatCurrency(stats.shipping_revenue - stats.shipping_cost)} icon={<CheckCircle2 className="w-5 h-5" />} color="text-primary-600 bg-primary-50" />
        <KPICard label="Delivered" value={stats.delivered} icon={<CheckCircle2 className="w-5 h-5" />} color="text-success-600 bg-success-50" />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <h3 className="font-semibold text-secondary-900 mb-4">Shipment Status Distribution</h3>
          <BarChart data={statusData} height={240} />
        </div>
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <h3 className="font-semibold text-secondary-900 mb-4">Provider Performance</h3>
          {stats.provider_performance.length === 0 ? (
            <EmptyState title="No data" message="No provider performance data yet." />
          ) : (
            <div className="space-y-4">
              {stats.provider_performance.map((p) => (
                <div key={p.provider_id}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="font-medium text-secondary-700">{p.provider_name}</span>
                    <span className="text-secondary-400">{p.delivered}/{p.total} ({p.success_rate.toFixed(0)}%)</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-secondary-100 overflow-hidden">
                    <div className="h-full bg-primary-500 rounded-full transition-all" style={{ width: `${p.success_rate}%` }} />
                  </div>
                  <p className="text-xs text-secondary-300 mt-0.5">Avg time: {p.avg_time_hours > 0 ? `${p.avg_time_hours.toFixed(1)}h` : "—"}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-secondary-200 p-5">
        <h3 className="font-semibold text-secondary-900 mb-4">Provider Summary</h3>
        <div className="overflow-x-auto scrollbar-thin">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-secondary-200 bg-secondary-50/60 text-left">
                <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Provider</th>
                <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Total</th>
                <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Delivered</th>
                <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Failed</th>
                <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Success Rate</th>
                <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Avg Time</th>
              </tr>
            </thead>
            <tbody>
              {stats.provider_performance.map((p) => (
                <tr key={p.provider_id} className="border-b border-secondary-100 last:border-0">
                  <td className="px-4 py-3 font-600 text-secondary-900">{p.provider_name}</td>
                  <td className="px-4 py-3 text-secondary-700">{p.total}</td>
                  <td className="px-4 py-3 text-success-600 font-600">{p.delivered}</td>
                  <td className="px-4 py-3 text-error-600">{p.failed}</td>
                  <td className="px-4 py-3"><span className="font-600 text-secondary-900">{p.success_rate.toFixed(1)}%</span></td>
                  <td className="px-4 py-3 text-secondary-500">{p.avg_time_hours > 0 ? `${p.avg_time_hours.toFixed(1)}h` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
