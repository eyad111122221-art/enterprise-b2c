import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useLang } from "@/context/LanguageContext";
import type { AuditLog } from "@/lib/types";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { PageHeader, EmptyState, TableSkeleton } from "@/components/ui/states";
import { ScrollText, Search } from "lucide-react";
import { Input } from "@/components/ui/Field";

export default function AuditLogsPage() {
  const { t, lang } = useLang();
  const [rows, setRows] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  const load = useCallback(async () => {
    setLoading(true);
    let q = supabase
      .from("audit_logs")
      .select("*, actor:profiles!actor_id(email, full_name)")
      .order("created_at", { ascending: false })
      .range((page - 1) * pageSize, page * pageSize - 1);
    if (search.trim()) {
      q = q.or(`action.ilike.%${search}%,entity_type.ilike.%${search}%`);
    }
    const { data } = await q;
    setRows((data as AuditLog[]) ?? []);
    setLoading(false);
  }, [search, page]);

  useEffect(() => {
    const timer = setTimeout(load, 300);
    return () => clearTimeout(timer);
  }, [load]);

  const timeAgo = (dateStr: string) => {
    const diff = Date.now() - new Date(dateStr).getTime();
    const mins = Math.floor(diff / 60000);
    const hours = Math.floor(mins / 60);
    const days = Math.floor(hours / 24);
    if (days > 0) return new Date(dateStr).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US");
    if (hours > 0) return lang === "ar" ? `قبل ${hours} ساعة` : `${hours}h ago`;
    if (mins > 0) return lang === "ar" ? `قبل ${mins} دقيقة` : `${mins}m ago`;
    return lang === "ar" ? "الآن" : "just now";
  };

  const actionTone = (action: string) => {
    if (action.includes("approve") || action.includes("activate") || action.includes("reactivate")) return "success" as const;
    if (action.includes("reject") || action.includes("suspend") || action.includes("delete")) return "error" as const;
    if (action.includes("update") || action.includes("reset")) return "warning" as const;
    return "neutral" as const;
  };

  return (
    <div>
      <PageHeader title={t("users.auditLogs")} description={t("users.auditSub")} />

      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary-400 rtl:left-auto rtl:right-3" />
        <Input
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder={t("common.search")}
          className="pl-10 rtl:pl-3 rtl:pr-10"
        />
      </div>

      <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
        {loading ? (
          <div className="p-4"><TableSkeleton cols={4} /></div>
        ) : rows.length === 0 ? (
          <EmptyState title={t("users.noLogs")} />
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-200 bg-secondary-50/60 text-left">
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("users.actor")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("users.action")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("users.entity")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("users.time")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((log) => (
                  <tr key={log.id} className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50">
                    <td className="px-4 py-3">
                      <p className="text-secondary-700 font-600">{log.actor?.full_name ?? log.actor?.email ?? "System"}</p>
                      {log.actor?.email && log.actor?.full_name && <p className="text-xs text-secondary-400">{log.actor.email}</p>}
                    </td>
                    <td className="px-4 py-3"><Badge tone={actionTone(log.action)}>{log.action}</Badge></td>
                    <td className="px-4 py-3 text-secondary-500">
                      {log.entity_type ? <span className="font-mono text-xs">{log.entity_type}</span> : "—"}
                      {log.entity_id && <span className="text-secondary-300 font-mono text-xs block">{log.entity_id.slice(0, 8)}…</span>}
                    </td>
                    <td className="px-4 py-3 text-secondary-400 text-xs whitespace-nowrap">{timeAgo(log.created_at)}</td>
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
