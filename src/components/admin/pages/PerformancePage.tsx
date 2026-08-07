import { useEffect, useMemo, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import { Select } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { Activity, Gauge, Timer, Database, RefreshCw } from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Types                                                             */
/* ------------------------------------------------------------------ */

interface PerformanceMetric {
  id: string;
  metric_name: string;
  metric_value: number;
  unit: string | null;
  url: string | null;
  recorded_at: string;
}

type MetricFilter = "all" | "page_load" | "api_response" | "query_time" | "memory_usage";

/* ------------------------------------------------------------------ */
/*  Helpers                                                           */
/* ------------------------------------------------------------------ */

const METRIC_TONE: Record<string, "neutral" | "primary" | "success" | "warning" | "error" | "accent"> = {
  page_load: "primary",
  api_response: "accent",
  query_time: "warning",
  memory_usage: "neutral",
};

const METRIC_LABEL_KEY: Record<string, string> = {
  page_load: "infra.metricPageLoad",
  api_response: "infra.metricApiResponse",
  query_time: "infra.metricQueryTime",
  memory_usage: "infra.metricMemoryUsage",
};

/* ================================================================== */
/*  Component                                                         */
/* ================================================================== */

export default function PerformancePage() {
  const { profile } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();

  const [rows, setRows] = useState<PerformanceMetric[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<MetricFilter>("all");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  /* ------------------------------ load ------------------------------ */

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      const { data, error: err } = await supabase
        .from("performance_metrics")
        .select("*")
        .order("recorded_at", { ascending: false })
        .range((page - 1) * pageSize, page * pageSize - 1);

      if (err) {
        setError(err.message);
        setRows([]);
      } else {
        setRows((data as PerformanceMetric[]) ?? []);
      }

      setLoading(false);
      setRefreshing(false);
    },
    [page],
  );

  useEffect(() => {
    load();
  }, [load]);

  /* --------------------------- formatting --------------------------- */

  const dateFmt = useCallback(
    (d: string) =>
      new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-US", {
        dateStyle: "short",
        timeStyle: "short",
      }).format(new Date(d)),
    [lang],
  );

  const numFmt = useCallback(
    (v: number) => new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US", { maximumFractionDigits: 2 }).format(v),
    [lang],
  );

  /* --------------------------- derived stats ------------------------ */

  const stats = useMemo(() => {
    const total = rows.length;
    const apiRows = rows.filter((r) => r.metric_name === "api_response");
    const queryRows = rows.filter((r) => r.metric_name === "query_time");
    const avgResponse =
      apiRows.length > 0 ? apiRows.reduce((s, r) => s + Number(r.metric_value ?? 0), 0) / apiRows.length : 0;
    const slowestQuery = queryRows.length > 0 ? Math.max(...queryRows.map((r) => Number(r.metric_value ?? 0))) : 0;

    // Group averages by metric_name
    const groups: Record<string, { sum: number; count: number; unit: string | null }> = {};
    for (const r of rows) {
      if (!groups[r.metric_name]) groups[r.metric_name] = { sum: 0, count: 0, unit: r.unit };
      groups[r.metric_name].sum += Number(r.metric_value ?? 0);
      groups[r.metric_name].count += 1;
    }
    const groupAverages = Object.entries(groups).map(([name, g]) => ({
      name,
      avg: g.sum / g.count,
      unit: g.unit,
      count: g.count,
    }));

    return { total, avgResponse, slowestQuery, groupAverages };
  }, [rows]);

  const filtered = useMemo(
    () => (filter === "all" ? rows : rows.filter((r) => r.metric_name === filter)),
    [rows, filter],
  );

  /* ------------------------------ guard ----------------------------- */

  if (profile && profile.role !== "admin" && profile.role !== "super_admin") {
    return (
      <div>
        <PageHeader title={t("infra.performance")} />
        <ErrorState message={t("common.accessDenied")} />
      </div>
    );
  }

  /* ----------------------------- render ----------------------------- */

  const filterOptions = [
    { value: "all", label: t("common.all") },
    { value: "page_load", label: t("infra.metricPageLoad") },
    { value: "api_response", label: t("infra.metricApiResponse") },
    { value: "query_time", label: t("infra.metricQueryTime") },
    { value: "memory_usage", label: t("infra.metricMemoryUsage") },
  ];

  const statCards = [
    { label: t("infra.avgResponseTime"), value: `${numFmt(stats.avgResponse)} ms`, icon: Gauge, tone: "primary" as const },
    { label: t("infra.metricRecordedAt"), value: numFmt(stats.total), icon: Activity, tone: "accent" as const },
    { label: t("infra.slowestQueries"), value: `${numFmt(stats.slowestQuery)} ms`, icon: Timer, tone: "warning" as const },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("infra.performance")}
        action={
          <Button variant="outline" size="sm" onClick={() => load(true)} loading={refreshing}>
            <RefreshCw className="w-4 h-4" />
            {t("common.retry")}
          </Button>
        }
      />

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {statCards.map((c) => {
          const toneBg =
            c.tone === "warning"
              ? "bg-warning-50 text-warning-600"
              : c.tone === "accent"
                ? "bg-accent-50 text-accent-600"
                : "bg-primary-50 text-primary-600";
          return (
            <div key={c.label} className="bg-white rounded-xl border border-secondary-200 p-4 animate-fade-in">
              <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${toneBg}`}>
                <c.icon className="w-4.5 h-4.5" />
              </div>
              <p className="text-2xl font-700 text-secondary-900 mt-3">
                {loading ? <span className="skeleton inline-block w-16 h-7" /> : c.value}
              </p>
              <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide mt-0.5">{c.label}</p>
            </div>
          );
        })}
      </div>

      {/* Group averages */}
      {stats.groupAverages.length > 0 && (
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <div className="flex items-center gap-2 mb-4">
            <Database className="w-4.5 h-4.5 text-primary-600" />
            <h2 className="font-700 text-secondary-900">{t("infra.metricName")}</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {stats.groupAverages.map((g) => (
              <div key={g.name} className="bg-secondary-50 rounded-lg p-3">
                <div className="flex items-center justify-between mb-1">
                  <Badge tone={METRIC_TONE[g.name] ?? "neutral"}>
                    {t(METRIC_LABEL_KEY[g.name] ?? "infra.metricName")}
                  </Badge>
                  <span className="text-xs text-secondary-400">{numFmt(g.count)}</span>
                </div>
                <p className="text-lg font-700 text-secondary-900 tabular-nums">
                  {numFmt(g.avg)}
                  {g.unit ? <span className="text-sm font-500 text-secondary-500 ms-1">{g.unit}</span> : null}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter */}
      <div className="sm:w-64">
        <Select
          value={filter}
          onChange={(e) => { setFilter(e.target.value as MetricFilter); setPage(1); }}
          options={filterOptions}
        />
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
        {loading ? (
          <div className="p-4">
            <TableSkeleton rows={6} cols={5} />
          </div>
        ) : error ? (
          <ErrorState message={error} />
        ) : filtered.length === 0 ? (
          <EmptyState title={t("infra.noMetrics")} />
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-200 bg-secondary-50/60 text-start">
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("infra.metricName")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("infra.metricValue")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("infra.metricUnit")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    URL
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("infra.metricRecordedAt")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((m) => (
                  <tr key={m.id} className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50">
                    <td className="px-4 py-3">
                      <Badge tone={METRIC_TONE[m.metric_name] ?? "neutral"}>
                        {t(METRIC_LABEL_KEY[m.metric_name] ?? m.metric_name)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 font-600 text-secondary-900 tabular-nums">
                      {numFmt(Number(m.metric_value ?? 0))}
                    </td>
                    <td className="px-4 py-3 text-secondary-500">{m.unit ?? "—"}</td>
                    <td className="px-4 py-3 text-secondary-500 max-w-[220px] truncate" title={m.url ?? undefined}>
                      {m.url ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-secondary-400 whitespace-nowrap">{dateFmt(m.recorded_at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {rows.length > 0 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-secondary-100">
            <p className="text-sm text-secondary-500">
              {t("common.page")} {page}
            </p>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => Math.max(1, p - 1))}>
                {t("common.previous")}
              </Button>
              <Button variant="outline" size="sm" disabled={rows.length < pageSize} onClick={() => setPage(p => p + 1)}>
                {t("common.next")}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
