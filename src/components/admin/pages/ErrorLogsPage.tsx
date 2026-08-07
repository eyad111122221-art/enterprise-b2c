import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { useToast } from "@/components/ui/Toast";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Select } from "@/components/ui/Field";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import type { ErrorLog, ErrorLevel, Profile } from "@/lib/types";
import { Eye, CheckCircle2 } from "lucide-react";

type LogWithRelations = ErrorLog & {
  user?: Pick<Profile, "id" | "email" | "full_name"> | null;
  resolver?: Pick<Profile, "id" | "email" | "full_name"> | null;
};

const levelTone: Record<ErrorLevel, "neutral" | "warning" | "error"> = {
  error: "neutral",
  warning: "warning",
  critical: "error",
};

const levelKey = (l: ErrorLevel) => `infra.error${l.charAt(0).toUpperCase()}${l.slice(1)}`;

const fmtDate = (d: string, lang: string) =>
  new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-US", { dateStyle: "short", timeStyle: "short" }).format(new Date(d));

export default function ErrorLogsPage() {
  const { t, lang } = useLang();
  const { profile } = useAuth();
  const { notify } = useToast();

  const [logs, setLogs] = useState<LogWithRelations[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [levelFilter, setLevelFilter] = useState<"all" | ErrorLevel>("all");
  const [resolvedFilter, setResolvedFilter] = useState<"all" | "resolved" | "unresolved">("all");
  const [viewLog, setViewLog] = useState<LogWithRelations | null>(null);
  const [resolving, setResolving] = useState(false);
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const isAdmin = profile?.role === "admin" || profile?.role === "super_admin";

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from("error_logs")
      .select(
        "*, user:profiles!user_id(id, email, full_name), resolver:profiles!resolved_by(id, email, full_name)"
      )
      .order("created_at", { ascending: false })
      .range((page - 1) * pageSize, page * pageSize - 1);
    if (err) {
      setError(err.message);
    } else {
      setLogs((data as LogWithRelations[]) ?? []);
    }
    setLoading(false);
  }, [page]);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  const filtered = useMemo(
    () =>
      logs.filter((l) => {
        if (levelFilter !== "all" && l.level !== levelFilter) return false;
        if (resolvedFilter === "resolved" && !l.resolved) return false;
        if (resolvedFilter === "unresolved" && l.resolved) return false;
        return true;
      }),
    [logs, levelFilter, resolvedFilter]
  );

  const resolveError = async (log: ErrorLog) => {
    setResolving(true);
    const { error: err } = await supabase
      .from("error_logs")
      .update({ resolved: true, resolved_by: profile?.id ?? null, resolved_at: new Date().toISOString() })
      .eq("id", log.id);
    setResolving(false);
    if (err) {
      notify(err.message, "error");
      return;
    }
    notify(t("infra.errorResolvedMsg"), "success");
    setViewLog(null);
    void load();
  };

  if (!isAdmin) return <ErrorState message={t("common.accessDenied")} />;
  if (error) return <ErrorState message={error} />;

  return (
    <div>
      <PageHeader title={t("infra.errorLogs")} />

      {/* Filters */}
      <div className="flex flex-wrap gap-3 mb-4">
        <div className="w-40">
          <Select
            value={levelFilter}
            onChange={(e) => { setLevelFilter(e.target.value as "all" | ErrorLevel); setPage(1); }}
            options={[
              { value: "all", label: t("common.all") },
              { value: "error", label: t("infra.errorError") },
              { value: "warning", label: t("infra.errorWarning") },
              { value: "critical", label: t("infra.errorCritical") },
            ]}
          />
        </div>
        <div className="w-44">
          <Select
            value={resolvedFilter}
            onChange={(e) => { setResolvedFilter(e.target.value as "all" | "resolved" | "unresolved"); setPage(1); }}
            options={[
              { value: "all", label: t("common.all") },
              { value: "unresolved", label: t("infra.errorUnresolved") },
              { value: "resolved", label: t("infra.errorResolved") },
            ]}
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
        {loading ? (
          <div className="p-4"><TableSkeleton rows={8} cols={6} /></div>
        ) : filtered.length === 0 ? (
          <EmptyState title={t("infra.noErrors")} />
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-200 bg-secondary-50/60 text-left">
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.errorLevel")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.errorMessage")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.errorSource")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.errorUrl")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("common.status")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.healthCheckedAt")}</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody>
                {filtered.map((l) => (
                  <tr key={l.id} className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50">
                    <td className="px-4 py-3">
                      <Badge tone={levelTone[l.level]} dot>{t(levelKey(l.level))}</Badge>
                    </td>
                    <td className="px-4 py-3 text-secondary-700 max-w-xs truncate" title={l.message}>
                      {l.message}
                    </td>
                    <td className="px-4 py-3">
                      {l.source ? <Badge tone="accent">{l.source}</Badge> : "—"}
                    </td>
                    <td className="px-4 py-3 text-secondary-400 max-w-xs truncate" title={l.url ?? ""}>
                      {l.url ?? "—"}
                    </td>
                    <td className="px-4 py-3">
                      {l.resolved ? (
                        <Badge tone="success" dot>{t("infra.errorResolved")}</Badge>
                      ) : (
                        <Badge tone="warning" dot>{t("infra.errorUnresolved")}</Badge>
                      )}
                    </td>
                    <td className="px-4 py-3 text-secondary-400 text-xs whitespace-nowrap">{fmtDate(l.created_at, lang)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="sm" onClick={() => setViewLog(l)}>
                          <Eye className="w-3.5 h-3.5" />
                        </Button>
                        {!l.resolved && (
                          <Button variant="ghost" size="sm" onClick={() => resolveError(l)} loading={resolving}>
                            <CheckCircle2 className="w-3.5 h-3.5 text-success-500" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {logs.length > 0 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-secondary-100">
            <p className="text-sm text-secondary-500">
              {t("common.page")} {page}
            </p>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => Math.max(1, p - 1))}>
                {t("common.previous")}
              </Button>
              <Button variant="outline" size="sm" disabled={logs.length < pageSize} onClick={() => setPage(p => p + 1)}>
                {t("common.next")}
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* View detail modal */}
      <Modal
        open={!!viewLog}
        title={t("infra.viewError")}
        onClose={() => setViewLog(null)}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setViewLog(null)}>{t("common.close")}</Button>
            {viewLog && !viewLog.resolved && (
              <Button variant="success" onClick={() => resolveError(viewLog)} loading={resolving}>
                {t("infra.resolveError")}
              </Button>
            )}
          </>
        }
      >
        {viewLog && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge tone={levelTone[viewLog.level]} dot>{t(levelKey(viewLog.level))}</Badge>
              {viewLog.source && <Badge tone="accent">{viewLog.source}</Badge>}
              {viewLog.resolved ? (
                <Badge tone="success" dot>{t("infra.errorResolved")}</Badge>
              ) : (
                <Badge tone="warning" dot>{t("infra.errorUnresolved")}</Badge>
              )}
            </div>

            <div>
              <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide mb-1">{t("infra.errorMessage")}</p>
              <p className="text-sm text-secondary-800 break-words">{viewLog.message}</p>
            </div>

            {viewLog.stack_trace && (
              <div>
                <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide mb-1">{t("infra.errorStack")}</p>
                <pre className="text-xs font-mono text-secondary-700 bg-secondary-50 rounded-lg p-3 overflow-x-auto scrollbar-thin whitespace-pre-wrap break-words">
                  {viewLog.stack_trace}
                </pre>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {viewLog.url && (
                <div>
                  <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide mb-1">{t("infra.errorUrl")}</p>
                  <p className="text-sm text-secondary-700 break-all">{viewLog.url}</p>
                </div>
              )}
              {viewLog.user_agent && (
                <div>
                  <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide mb-1">{t("infra.errorUserAgent")}</p>
                  <p className="text-sm text-secondary-700 break-all">{viewLog.user_agent}</p>
                </div>
              )}
            </div>

            <div>
              <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide mb-1">Metadata</p>
              <pre className="text-xs font-mono text-secondary-600 bg-secondary-50 rounded-lg p-3 overflow-x-auto scrollbar-thin">
                {JSON.stringify(viewLog.metadata ?? {}, null, 2)}
              </pre>
            </div>

            {viewLog.user && (
              <div>
                <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide mb-1">{t("users.actor")}</p>
                <p className="text-sm text-secondary-700">
                  {viewLog.user.full_name ?? viewLog.user.email} <span className="text-secondary-400">({viewLog.user.email})</span>
                </p>
              </div>
            )}

            {viewLog.resolved && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-secondary-100 pt-4">
                <div>
                  <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide mb-1">{t("infra.resolvedBy")}</p>
                  <p className="text-sm text-secondary-700">
                    {viewLog.resolver?.full_name ?? viewLog.resolver?.email ?? "—"}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide mb-1">{t("infra.resolvedAt")}</p>
                  <p className="text-sm text-secondary-700">
                    {viewLog.resolved_at ? fmtDate(viewLog.resolved_at, lang) : "—"}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
