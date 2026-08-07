import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { PageHeader, ErrorState, EmptyState } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import { Heart, AlertTriangle, TrendingUp, Calendar, Smile } from "lucide-react";
import type { CRMCustomerHealthRow, CRMCompanyRow } from "@/lib/types";

interface HealthWithCompany extends CRMCustomerHealthRow {
  company?: Pick<CRMCompanyRow, "id" | "name" | "company_type" | "account_status">;
}

const RISK_TONE: Record<string, "success" | "warning" | "error"> = {
  low: "success", medium: "warning", high: "error", critical: "error",
};

function scoreColor(score: number): string {
  if (score >= 75) return "text-success-600 bg-success-50";
  if (score >= 50) return "text-warning-600 bg-warning-50";
  return "text-error-600 bg-error-50";
}

function scoreBar(score: number): string {
  if (score >= 75) return "bg-success-500";
  if (score >= 50) return "bg-warning-500";
  return "bg-error-500";
}

export default function CRMCustomerSuccessPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [health, setHealth] = useState<HealthWithCompany[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("crm_customer_health")
      .select("*, company:crm_companies!inner(id,name,company_type,account_status)")
      .order("health_score", { ascending: true })
      .limit(100);
    setHealth((data as unknown as HealthWithCompany[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  if (!isAdmin) return <ErrorState message="Access denied" />;

  const avgHealth = health.length > 0 ? Math.round(health.reduce((s, h) => s + h.health_score, 0) / health.length) : 0;
  const atRisk = health.filter((h) => h.churn_risk === "high" || h.churn_risk === "critical").length;
  const renewalsUpcoming = health.filter((h) => h.renewal_date && new Date(h.renewal_date) > new Date() && new Date(h.renewal_date) < new Date(Date.now() + 90 * 86400_000)).length;
  const avgSatisfaction = health.filter((h) => h.satisfaction_score != null).length > 0
    ? (health.filter((h) => h.satisfaction_score != null).reduce((s, h) => s + (h.satisfaction_score ?? 0), 0) / health.filter((h) => h.satisfaction_score != null).length).toFixed(1)
    : "—";

  const stats = [
    { label: "Avg Health Score", value: `${avgHealth}/100`, icon: Heart, color: scoreColor(avgHealth) },
    { label: "At-Risk Customers", value: atRisk.toString(), icon: AlertTriangle, color: "text-error-600 bg-error-50" },
    { label: "Upcoming Renewals", value: renewalsUpcoming.toString(), icon: Calendar, color: "text-primary-600 bg-primary-50" },
    { label: "Avg Satisfaction", value: `${avgSatisfaction}/5`, icon: Smile, color: "text-accent-600 bg-accent-50" },
  ];

  return (
    <div>
      <PageHeader title="Customer Success" description="Health scores, churn risk, renewal tracking, and satisfaction." />

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-28 rounded-xl" />)}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            {stats.map((s) => {
              const Icon = s.icon;
              return (
                <div key={s.label} className="bg-white rounded-xl border border-secondary-200 p-5">
                  <div className={`w-10 h-10 rounded-lg ${s.color} flex items-center justify-center mb-3`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <p className="text-2xl font-bold text-secondary-900">{s.value}</p>
                  <p className="text-xs text-secondary-400 font-medium mt-0.5">{s.label}</p>
                </div>
              );
            })}
          </div>

          {health.length === 0 ? (
            <div className="bg-white rounded-xl border border-secondary-200">
              <EmptyState title="No customer health data" message="Health scores will appear once companies are tracked." />
            </div>
          ) : (
            <div className="space-y-3">
              {health.map((h) => (
                <div key={h.id} className="bg-white rounded-xl border border-secondary-200 p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className={`w-10 h-10 rounded-lg ${scoreColor(h.health_score)} flex items-center justify-center shrink-0`}>
                        <Heart className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-secondary-900">{h.company?.name ?? "Unknown"}</p>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <Badge tone="neutral">{h.company?.company_type ?? "—"}</Badge>
                          <Badge tone={RISK_TONE[h.churn_risk] ?? "neutral"} dot>{h.churn_risk} risk</Badge>
                          {h.renewal_date && <Badge tone="primary">Renews {new Date(h.renewal_date).toLocaleDateString()}</Badge>}
                        </div>
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className={`text-2xl font-bold ${h.health_score >= 75 ? "text-success-600" : h.health_score >= 50 ? "text-warning-600" : "text-error-600"}`}>{h.health_score}</p>
                      <p className="text-xs text-secondary-400">Health</p>
                    </div>
                  </div>
                  <div className="mt-3 h-2 rounded-full bg-secondary-100 overflow-hidden">
                    <div className={`h-full rounded-full ${scoreBar(h.health_score)}`} style={{ width: `${h.health_score}%` }} />
                  </div>
                  {h.notes && <p className="text-sm text-secondary-400 mt-2">{h.notes}</p>}
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
