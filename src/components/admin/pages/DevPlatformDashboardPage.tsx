import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { PageHeader, ErrorState, EmptyState } from "@/components/ui/states";
import { KPICard } from "@/components/ui/Charts";
import Badge from "@/components/ui/Badge";
import { Key, Webhook, Code, Activity, Zap, AlertTriangle, FileText, Download } from "lucide-react";
import { getAPIStats, type APIMonitoringStats } from "@/lib/services/devPlatformService";

export default function DevPlatformDashboardPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [stats, setStats] = useState<APIMonitoringStats | null>(null);
  const [keyCount, setKeyCount] = useState(0);
  const [oauthCount, setOAuthCount] = useState(0);
  const [webhookCount, setWebhookCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const [s, k, o, w] = await Promise.all([
      getAPIStats(),
      supabase.from("dev_api_keys").select("id", { count: "exact", head: true }),
      supabase.from("dev_oauth_applications").select("id", { count: "exact", head: true }),
      supabase.from("dev_webhook_endpoints").select("id", { count: "exact", head: true }),
    ]);
    setStats(s);
    setKeyCount(k.count ?? 0);
    setOAuthCount(o.count ?? 0);
    setWebhookCount(w.count ?? 0);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  if (!isAdmin) return <ErrorState message="Access denied" />;

  return (
    <div>
      <PageHeader title="Developer Platform" description="Public API, OAuth, webhooks, SDK, documentation, rate limiting, and monitoring." />

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => <div key={i} className="skeleton h-28 rounded-xl" />)}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <KPICard label="API Keys" value={keyCount} icon={<Key className="w-5 h-5" />} color="text-primary-600 bg-primary-50" />
            <KPICard label="OAuth Apps" value={oauthCount} icon={<Code className="w-5 h-5" />} color="text-accent-600 bg-accent-50" />
            <KPICard label="Webhooks" value={webhookCount} icon={<Webhook className="w-5 h-5" />} color="text-warning-600 bg-warning-50" />
            <KPICard label="Total Requests" value={(stats?.totalRequests ?? 0).toLocaleString()} icon={<Activity className="w-5 h-5" />} color="text-success-600 bg-success-50" />
            <KPICard label="Error Rate" value={`${(stats?.errorRate ?? 0).toFixed(1)}%`} icon={<AlertTriangle className="w-5 h-5" />} color={(stats?.errorRate ?? 0) > 5 ? "text-error-600 bg-error-50" : "text-success-600 bg-success-50"} />
            <KPICard label="Avg Latency" value={`${(stats?.avgLatency ?? 0).toFixed(0)}ms`} icon={<Zap className="w-5 h-5" />} color="text-primary-600 bg-primary-50" />
            <KPICard label="Errors" value={stats?.errorCount ?? 0} icon={<AlertTriangle className="w-5 h-5" />} color="text-error-600 bg-error-50" />
            <KPICard label="API Version" value="v1" icon={<FileText className="w-5 h-5" />} color="text-accent-600 bg-accent-50" />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Status Breakdown */}
            <div className="bg-white rounded-xl border border-secondary-200 p-5">
              <h3 className="font-semibold text-secondary-900 mb-4">Status Code Breakdown</h3>
              {stats && stats.statusBreakdown.length > 0 ? (
                <div className="space-y-2">
                  {stats.statusBreakdown.map((s) => (
                    <div key={s.status} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Badge tone={s.status < 300 ? "success" : s.status < 400 ? "primary" : s.status < 500 ? "warning" : "error"}>{s.status}</Badge>
                        <span className="text-sm text-secondary-600">{s.count} requests</span>
                      </div>
                      <div className="w-24 h-2 rounded-full bg-secondary-100 overflow-hidden">
                        <div className={`h-full rounded-full ${s.status < 300 ? "bg-success-500" : s.status < 400 ? "bg-primary-500" : s.status < 500 ? "bg-warning-500" : "bg-error-500"}`} style={{ width: `${(s.count / (stats.totalRequests || 1)) * 100}%` }} />
                      </div>
                    </div>
                  ))}
                </div>
              ) : <EmptyState title="No data yet" />}
            </div>

            {/* Top Paths */}
            <div className="bg-white rounded-xl border border-secondary-200 p-5">
              <h3 className="font-semibold text-secondary-900 mb-4">Top API Paths</h3>
              {stats && stats.topPaths.length > 0 ? (
                <div className="space-y-2">
                  {stats.topPaths.map((p) => (
                    <div key={p.path} className="flex items-center justify-between text-sm">
                      <span className="font-mono text-secondary-700 truncate max-w-[300px]">{p.path}</span>
                      <span className="text-secondary-400">{p.count}</span>
                    </div>
                  ))}
                </div>
              ) : <EmptyState title="No data yet" />}
            </div>
          </div>

          {/* Quick Links */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
            {[
              { label: "API Keys", icon: Key, desc: "Manage keys & scopes" },
              { label: "OAuth Apps", icon: Code, desc: "Register applications" },
              { label: "Webhooks", icon: Webhook, desc: "Event delivery" },
              { label: "API Docs", icon: FileText, desc: "OpenAPI 3 spec" },
              { label: "API Logs", icon: Activity, desc: "Request history" },
              { label: "Monitoring", icon: Zap, desc: "Live metrics" },
              { label: "Rate Limits", icon: Zap, desc: "Throttling config" },
              { label: "SDKs", icon: Download, desc: "Download libraries" },
            ].map((q) => {
              const Icon = q.icon;
              return (
                <div key={q.label} className="bg-white rounded-xl border border-secondary-200 p-4 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-primary-50 flex items-center justify-center shrink-0">
                    <Icon className="w-4 h-4 text-primary-600" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-secondary-900">{q.label}</p>
                    <p className="text-xs text-secondary-400">{q.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
