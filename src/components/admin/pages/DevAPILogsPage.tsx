import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { PageHeader, ErrorState, EmptyState, TableSkeleton } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import { Select } from "@/components/ui/Field";
import { Activity, AlertTriangle, Zap, TrendingUp } from "lucide-react";
import { KPICard } from "@/components/ui/Charts";
import { getAPIStats, type APIMonitoringStats } from "@/lib/services/devPlatformService";
import { getAPILogs } from "@/lib/services/devPlatformService";
import type { DevAPILogRow } from "@/lib/types";

export default function DevAPILogsPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [logs, setLogs] = useState<DevAPILogRow[]>([]);
  const [stats, setStats] = useState<APIMonitoringStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("all");

  const load = useCallback(async () => {
    setLoading(true);
    const [l, s] = await Promise.all([getAPILogs(300), getAPIStats()]);
    setLogs(l); setStats(s);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  if (!isAdmin) return <ErrorState message="Access denied" />;

  const filtered = statusFilter === "all" ? logs :
    statusFilter === "success" ? logs.filter((l) => l.status_code < 400) :
    statusFilter === "errors" ? logs.filter((l) => l.status_code >= 400) :
    statusFilter === "slow" ? logs.filter((l) => l.response_time_ms > 500) : logs;

  return (
    <div>
      <PageHeader title="API Logs & Monitoring" description="Request logs, response logs, error logs, latency tracking, and live usage analytics." />

      {/* Monitoring KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <KPICard label="Total Requests" value={(stats?.totalRequests ?? 0).toLocaleString()} icon={<Activity className="w-5 h-5" />} color="text-primary-600 bg-primary-50" />
        <KPICard label="Error Rate" value={`${(stats?.errorRate ?? 0).toFixed(1)}%`} icon={<AlertTriangle className="w-5 h-5" />} color={(stats?.errorRate ?? 0) > 5 ? "text-error-600 bg-error-50" : "text-success-600 bg-success-50"} />
        <KPICard label="Avg Latency" value={`${(stats?.avgLatency ?? 0).toFixed(0)}ms`} icon={<Zap className="w-5 h-5" />} color="text-accent-600 bg-accent-50" />
        <KPICard label="Error Count" value={stats?.errorCount ?? 0} icon={<TrendingUp className="w-5 h-5" />} color="text-error-600 bg-error-50" />
      </div>

      {/* Filters */}
      <div className="mb-4">
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="max-w-xs"
          options={[
            { value: "all", label: "All Requests" },
            { value: "success", label: "Successful (2xx/3xx)" },
            { value: "errors", label: "Errors (4xx/5xx)" },
            { value: "slow", label: "Slow (>500ms)" },
          ]} />
      </div>

      {/* Logs Table */}
      {loading ? <div className="bg-white rounded-xl border border-secondary-200 p-4"><TableSkeleton rows={10} cols={6} /></div> :
       filtered.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No API logs found" /></div> : (
        <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-200 text-left text-xs text-secondary-400 uppercase">
                  <th className="px-4 py-3 font-semibold">Method</th>
                  <th className="px-4 py-3 font-semibold">Path</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Latency</th>
                  <th className="px-4 py-3 font-semibold">IP</th>
                  <th className="px-4 py-3 font-semibold">Version</th>
                  <th className="px-4 py-3 font-semibold">Time</th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, 100).map((l) => (
                  <tr key={l.id} className="border-b border-secondary-50 last:border-0 hover:bg-secondary-50">
                    <td className="px-4 py-3"><Badge tone={l.method === "GET" ? "primary" : l.method === "POST" ? "success" : l.method === "DELETE" ? "error" : "warning"}>{l.method}</Badge></td>
                    <td className="px-4 py-3 font-mono text-xs text-secondary-700 truncate max-w-[250px]">{l.path}</td>
                    <td className="px-4 py-3"><Badge tone={l.status_code < 300 ? "success" : l.status_code < 400 ? "primary" : l.status_code < 500 ? "warning" : "error"}>{l.status_code}</Badge></td>
                    <td className="px-4 py-3 text-secondary-400">{l.response_time_ms}ms</td>
                    <td className="px-4 py-3 text-secondary-400 text-xs">{l.request_ip ?? "—"}</td>
                    <td className="px-4 py-3"><Badge tone="neutral">{l.api_version}</Badge></td>
                    <td className="px-4 py-3 text-secondary-400 text-xs">{new Date(l.created_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
