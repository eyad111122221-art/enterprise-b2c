import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import type { ActivityFeedItem } from "@/lib/types";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Field";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { Activity, Search } from "lucide-react";

const ROLES = ["admin", "customer", "merchant", "factory", "dropshipper"] as const;

const roleTone: Record<string, "neutral" | "primary" | "success" | "warning" | "error" | "accent"> = {
  admin: "error",
  super_admin: "error",
  customer: "primary",
  merchant: "accent",
  factory: "warning",
  dropshipper: "success",
};

export default function ActivityFeedPage() {
  const { profile } = useAuth();
  const { t, lang } = useLang();
  const [rows, setRows] = useState<ActivityFeedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState<"all" | string>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 20;

  if (profile && profile.role !== "admin" && profile.role !== "super_admin") {
    return <ErrorState message={t("common.accessDenied")} />;
  }

  const fmtDate = (d: string) =>
    new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-US", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(d));

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    let q = supabase
      .from("activity_feed")
      .select("*, actor:profiles!actor_id(id, full_name, email, role, company_name)")
      .order("created_at", { ascending: false })
      .range((page - 1) * pageSize, page * pageSize - 1);
    if (roleFilter !== "all") q = q.eq("actor_role", roleFilter);
    if (search.trim()) q = q.ilike("description", `%${search.trim()}%`);
    const { data, error: err } = await q;
    if (err) {
      setError(err.message);
      setRows([]);
    } else {
      setRows((data as ActivityFeedItem[]) ?? []);
    }
    setLoading(false);
  }, [roleFilter, search, page]);

  useEffect(() => {
    const timer = setTimeout(load, 300);
    return () => clearTimeout(timer);
  }, [load]);

  const actorName = (item: ActivityFeedItem) =>
    item.actor?.full_name ?? item.actor?.email ?? "System";

  return (
    <div>
      <PageHeader title={t("infra.activityFeed")} description={t("infra.recentActivity")} />

      <div className="flex flex-wrap items-center gap-3 mb-4">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary-400 rtl:left-auto rtl:right-3" />
          <Input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            placeholder={t("common.search")}
            className="pl-10 rtl:pl-3 rtl:pr-10"
          />
        </div>
        <div className="w-48">
          <Select
            value={roleFilter}
            onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
            options={[
              { value: "all", label: t("common.all") },
              ...ROLES.map((r) => ({ value: r, label: r })),
            ]}
          />
        </div>
      </div>

      <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
        {loading ? (
          <div className="p-4"><TableSkeleton cols={5} /></div>
        ) : error ? (
          <ErrorState message={error} />
        ) : rows.length === 0 ? (
          <EmptyState title={t("infra.noActivity")} />
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-200 bg-secondary-50/60 text-left">
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.action")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.activity")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.actor")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("users.assignRole")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.entity")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.fileUploadedAt")}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((item) => (
                  <tr key={item.id} className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Activity className="w-4 h-4 text-secondary-400 shrink-0" />
                        <span className="font-600 text-secondary-900 font-mono text-xs">{item.action}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-secondary-600 max-w-xs truncate">{item.description}</td>
                    <td className="px-4 py-3">
                      <p className="font-600 text-secondary-900 truncate max-w-[160px]">{actorName(item)}</p>
                      {item.actor?.email && (
                        <p className="text-xs text-secondary-400 truncate max-w-[160px]">{item.actor.email}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      {item.actor_role ? (
                        <Badge tone={roleTone[item.actor_role] ?? "neutral"} className="capitalize">{item.actor_role}</Badge>
                      ) : (
                        <span className="text-secondary-300">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-secondary-500">
                      {item.entity_type ? (
                        <span className="font-mono text-xs">{item.entity_type}</span>
                      ) : (
                        <span className="text-secondary-300">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-secondary-400 text-xs whitespace-nowrap">{fmtDate(item.created_at)}</td>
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
