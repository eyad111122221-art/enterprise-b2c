import { useEffect, useMemo, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import { Select } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { ShieldAlert, ShieldCheck, AlertTriangle, Lock, RefreshCw } from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Types                                                             */
/* ------------------------------------------------------------------ */

interface SecurityEventRow {
  id: string;
  event_type: string;
  severity: string;
  description: string | null;
  ip_address: string | null;
  user_id: string | null;
  created_at: string;
  user: { id: string; email: string | null; full_name: string | null } | null;
}

type EventTypeFilter =
  | "all"
  | "login_success"
  | "login_failed"
  | "logout"
  | "password_change"
  | "role_change"
  | "suspicious_activity"
  | "rls_violation";

type SeverityFilter = "all" | "info" | "warning" | "critical";

/* ------------------------------------------------------------------ */
/*  Maps                                                              */
/* ------------------------------------------------------------------ */

const EVENT_LABEL_KEY: Record<string, string> = {
  login_success: "infra.securityEventLoginSuccess",
  login_failed: "infra.securityEventLoginFailed",
  logout: "infra.securityEventLogout",
  password_change: "infra.securityEventPasswordChange",
  role_change: "infra.securityEventRoleChange",
  suspicious_activity: "infra.securityEventSuspicious",
  rls_violation: "infra.securityEventRlsViolation",
};

const SEVERITY_TONE: Record<string, "neutral" | "warning" | "error"> = {
  info: "neutral",
  warning: "warning",
  critical: "error",
};

const SEVERITY_LABEL_KEY: Record<string, string> = {
  info: "infra.securitySeverityInfo",
  warning: "infra.securitySeverityWarning",
  critical: "infra.securitySeverityCritical",
};

/* ================================================================== */
/*  Component                                                         */
/* ================================================================== */

export default function SecurityEventsPage() {
  const { profile } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();

  const [rows, setRows] = useState<SecurityEventRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [eventFilter, setEventFilter] = useState<EventTypeFilter>("all");
  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>("all");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  /* ------------------------------ load ------------------------------ */

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      const { data, error: err } = await supabase
        .from("security_events")
        .select("*, user:profiles!user_id(id, email, full_name)")
        .order("created_at", { ascending: false })
        .range((page - 1) * pageSize, page * pageSize - 1);

      if (err) {
        setError(err.message);
        setRows([]);
      } else {
        setRows((data as SecurityEventRow[]) ?? []);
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

  /* --------------------------- derived stats ------------------------ */

  const stats = useMemo(() => {
    const total = rows.length;
    const critical = rows.filter((r) => r.severity === "critical").length;
    const warning = rows.filter((r) => r.severity === "warning").length;
    const loginFailures = rows.filter((r) => r.event_type === "login_failed").length;
    return { total, critical, warning, loginFailures };
  }, [rows]);

  const filtered = useMemo(
    () =>
      rows.filter((r) => {
        if (eventFilter !== "all" && r.event_type !== eventFilter) return false;
        if (severityFilter !== "all" && r.severity !== severityFilter) return false;
        return true;
      }),
    [rows, eventFilter, severityFilter],
  );

  /* ------------------------------ guard ----------------------------- */

  if (profile && profile.role !== "admin" && profile.role !== "super_admin") {
    return (
      <div>
        <PageHeader title={t("infra.security")} />
        <ErrorState message={t("common.accessDenied")} />
      </div>
    );
  }

  /* ----------------------------- render ----------------------------- */

  const eventOptions = [
    { value: "all", label: t("common.all") },
    { value: "login_success", label: t("infra.securityEventLoginSuccess") },
    { value: "login_failed", label: t("infra.securityEventLoginFailed") },
    { value: "logout", label: t("infra.securityEventLogout") },
    { value: "password_change", label: t("infra.securityEventPasswordChange") },
    { value: "role_change", label: t("infra.securityEventRoleChange") },
    { value: "suspicious_activity", label: t("infra.securityEventSuspicious") },
    { value: "rls_violation", label: t("infra.securityEventRlsViolation") },
  ];

  const severityOptions = [
    { value: "all", label: t("common.all") },
    { value: "info", label: t("infra.securitySeverityInfo") },
    { value: "warning", label: t("infra.securitySeverityWarning") },
    { value: "critical", label: t("infra.securitySeverityCritical") },
  ];

  const statCards = [
    { label: t("infra.security"), value: String(stats.total), icon: ShieldCheck, tone: "primary" as const },
    { label: t("infra.securitySeverityCritical"), value: String(stats.critical), icon: ShieldAlert, tone: "error" as const },
    { label: t("infra.securitySeverityWarning"), value: String(stats.warning), icon: AlertTriangle, tone: "warning" as const },
    { label: t("infra.securityEventLoginFailed"), value: String(stats.loginFailures), icon: Lock, tone: "accent" as const },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("infra.security")}
        action={
          <Button variant="outline" size="sm" onClick={() => load(true)} loading={refreshing}>
            <RefreshCw className="w-4 h-4" />
            {t("common.retry")}
          </Button>
        }
      />

      {/* Stat cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((c) => {
          const toneBg =
            c.tone === "error"
              ? "bg-error-50 text-error-600"
              : c.tone === "warning"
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
                {loading ? <span className="skeleton inline-block w-10 h-7" /> : c.value}
              </p>
              <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide mt-0.5">{c.label}</p>
            </div>
          );
        })}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="sm:w-64">
          <Select
            value={eventFilter}
            onChange={(e) => { setEventFilter(e.target.value as EventTypeFilter); setPage(1); }}
            options={eventOptions}
          />
        </div>
        <div className="sm:w-56">
          <Select
            value={severityFilter}
            onChange={(e) => { setSeverityFilter(e.target.value as SeverityFilter); setPage(1); }}
            options={severityOptions}
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
        {loading ? (
          <div className="p-4">
            <TableSkeleton rows={6} cols={6} />
          </div>
        ) : error ? (
          <ErrorState message={error} />
        ) : filtered.length === 0 ? (
          <EmptyState title={t("infra.noSecurityEvents")} />
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-200 bg-secondary-50/60 text-start">
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("infra.securityEventType")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("infra.securitySeverity")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("users.actor")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("infra.securityIpAddress")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("infra.securityDescription")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("infra.metricRecordedAt")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((e) => (
                  <tr key={e.id} className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50">
                    <td className="px-4 py-3">
                      <Badge tone="neutral">{t(EVENT_LABEL_KEY[e.event_type] ?? e.event_type)}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={SEVERITY_TONE[e.severity] ?? "neutral"} dot>
                        {t(SEVERITY_LABEL_KEY[e.severity] ?? e.severity)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-600 text-secondary-700 truncate max-w-[180px]">
                        {e.user?.full_name ?? e.user?.email ?? "—"}
                      </p>
                      {e.user?.email && e.user?.full_name && (
                        <p className="text-xs text-secondary-400 truncate max-w-[180px]">{e.user.email}</p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-secondary-500 font-mono text-xs">{e.ip_address ?? "—"}</td>
                    <td className="px-4 py-3 text-secondary-500 max-w-[260px] truncate" title={e.description ?? undefined}>
                      {e.description ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-secondary-400 whitespace-nowrap">{dateFmt(e.created_at)}</td>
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
