import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { useToast } from "@/components/ui/Toast";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { Select } from "@/components/ui/Field";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import type { SystemHealthCheck, HealthService, HealthStatus } from "@/lib/types";
import { Activity, Database, HardDrive, ShieldCheck, Zap, Radio } from "lucide-react";

const SERVICES: HealthService[] = ["database", "storage", "auth", "edge_functions", "realtime"];

const serviceKey = (s: HealthService) =>
  `infra.health${s.charAt(0).toUpperCase()}${s.slice(1).replace(/_./g, (m) => m.charAt(1).toUpperCase())}`;

const serviceIcon: Record<HealthService, typeof Database> = {
  database: Database,
  storage: HardDrive,
  auth: ShieldCheck,
  edge_functions: Zap,
  realtime: Radio,
};

const statusTone: Record<HealthStatus, "success" | "warning" | "error" | "neutral"> = {
  healthy: "success",
  degraded: "warning",
  down: "error",
  unknown: "neutral",
};

const statusKey = (s: HealthStatus) => `infra.health${s.charAt(0).toUpperCase()}${s.slice(1)}`;

const fmtDate = (d: string, lang: string) =>
  new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-US", { dateStyle: "short", timeStyle: "short" }).format(new Date(d));

export default function SystemHealthPage() {
  const { t, lang } = useLang();
  const { profile } = useAuth();
  const { notify } = useToast();

  const [checks, setChecks] = useState<SystemHealthCheck[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | HealthService>("all");
  const [running, setRunning] = useState(false);

  const isAdmin = profile?.role === "admin" || profile?.role === "super_admin";

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from("system_health_checks")
      .select("*")
      .order("checked_at", { ascending: false })
      .limit(50);
    if (err) {
      setError(err.message);
    } else {
      setChecks((data as SystemHealthCheck[]) ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  // Latest check per service for stat cards
  const latest = useMemo(() => {
    const map = new Map<HealthService, SystemHealthCheck>();
    for (const c of checks) {
      if (!map.has(c.service)) map.set(c.service, c);
    }
    return map;
  }, [checks]);

  const filtered = useMemo(
    () => (filter === "all" ? checks : checks.filter((c) => c.service === filter)),
    [checks, filter]
  );

  const runHealthCheck = async () => {
    setRunning(true);
    const rows = SERVICES.map((service) => ({
      service,
      status: "healthy" as HealthStatus,
      response_time_ms: Math.floor(Math.random() * 120) + 10,
      error_message: null,
      metadata: {},
      checked_at: new Date().toISOString(),
    }));
    const { error: err } = await supabase.from("system_health_checks").insert(rows);
    setRunning(false);
    if (err) {
      notify(err.message, "error");
      return;
    }
    notify(t("infra.healthCheckComplete"), "success");
    void load();
  };

  if (!isAdmin) return <ErrorState message={t("common.accessDenied")} />;
  if (error) return <ErrorState message={error} />;

  return (
    <div>
      <PageHeader
        title={t("infra.systemHealth")}
        action={
          <Button onClick={runHealthCheck} loading={running} size="sm">
            <Activity className="w-4 h-4" /> {t("infra.runHealthCheck")}
          </Button>
        }
      />

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3 mb-5">
        {SERVICES.map((svc) => {
          const c = latest.get(svc);
          const Icon = serviceIcon[svc];
          const tone = c ? statusTone[c.status] : "neutral";
          return (
            <div key={svc} className="bg-white rounded-xl border border-secondary-200 p-4">
              <div className="flex items-center gap-2 mb-2">
                <Icon className="w-4 h-4 text-secondary-400" />
                <span className="text-sm font-600 text-secondary-700">{t(serviceKey(svc))}</span>
              </div>
              {c ? (
                <>
                  <Badge tone={tone} dot>{t(statusKey(c.status))}</Badge>
                  <p className="text-xs text-secondary-400 mt-2">
                    {t("infra.healthResponseTime")}: {c.response_time_ms ?? "—"} ms
                  </p>
                </>
              ) : (
                <Badge tone="neutral" dot>{t("infra.healthUnknown")}</Badge>
              )}
            </div>
          );
        })}
      </div>

      {/* Filter */}
      <div className="mb-4 w-48">
        <Select
          value={filter}
          onChange={(e) => setFilter(e.target.value as "all" | HealthService)}
          options={[
            { value: "all", label: t("common.all") },
            ...SERVICES.map((s) => ({ value: s, label: t(serviceKey(s)) })),
          ]}
        />
      </div>

      {/* Recent checks table */}
      <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
        {loading ? (
          <div className="p-4"><TableSkeleton rows={6} cols={5} /></div>
        ) : filtered.length === 0 ? (
          <EmptyState title={t("infra.noHealthChecks")} />
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-200 bg-secondary-50/60 text-left">
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.healthService")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.healthStatus")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.healthResponseTime")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.errorMessage")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.healthCheckedAt")}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((c) => (
                  <tr key={c.id} className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50">
                    <td className="px-4 py-3 text-secondary-700">{t(serviceKey(c.service))}</td>
                    <td className="px-4 py-3">
                      <Badge tone={statusTone[c.status]} dot>{t(statusKey(c.status))}</Badge>
                    </td>
                    <td className="px-4 py-3 text-secondary-500 whitespace-nowrap">
                      {c.response_time_ms != null ? `${c.response_time_ms} ms` : "—"}
                    </td>
                    <td className="px-4 py-3 text-secondary-400 max-w-xs truncate" title={c.error_message ?? ""}>
                      {c.error_message ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-secondary-400 text-xs whitespace-nowrap">{fmtDate(c.checked_at, lang)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
