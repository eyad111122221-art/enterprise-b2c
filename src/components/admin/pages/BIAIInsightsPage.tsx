import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, ErrorState, EmptyState } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input, Select } from "@/components/ui/Field";
import { Sparkles, Brain, TrendingUp, AlertTriangle, Lightbulb, Target } from "lucide-react";
import type { BIAIInsightRow, BIInsightType, BIInsightStatus } from "@/lib/types";
import { getAIInsights, updateAIInsight } from "@/lib/services/biService";

const INSIGHT_TYPE_META: Record<BIInsightType, { icon: typeof Sparkles; tone: "neutral" | "success" | "error" | "warning" | "primary"; color: string }> = {
  executive_summary: { icon: Brain, tone: "primary", color: "bg-primary-100 text-primary-600" },
  recommendation: { icon: Lightbulb, tone: "neutral", color: "bg-accent-100 text-accent-600" },
  trend: { icon: TrendingUp, tone: "primary", color: "bg-success-100 text-success-600" },
  risk: { icon: AlertTriangle, tone: "error", color: "bg-error-100 text-error-600" },
  opportunity: { icon: Target, tone: "success", color: "bg-success-100 text-success-600" },
  anomaly: { icon: AlertTriangle, tone: "warning", color: "bg-warning-100 text-warning-600" },
};

const STATUS_TONE: Record<BIInsightStatus, "neutral" | "primary" | "success" | "warning"> = {
  active: "primary", viewed: "neutral", actioned: "success", dismissed: "neutral",
};

export default function BIAIInsightsPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const { notify } = useToast();
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [insights, setInsights] = useState<BIAIInsightRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("all");
  const [typeFilter, setTypeFilter] = useState<string>("all");
  const [detailInsight, setDetailInsight] = useState<BIAIInsightRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setInsights(await getAIInsights());
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  const changeStatus = async (insight: BIAIInsightRow, status: BIInsightStatus) => {
    await updateAIInsight(insight.id, { status });
    notify(`Insight ${status}`, "success");
    void load();
    if (detailInsight?.id === insight.id) setDetailInsight({ ...insight, status });
  };

  if (!isAdmin) return <ErrorState message="Access denied" />;

  const filtered = insights.filter((i) =>
    (statusFilter === "all" || i.status === statusFilter) &&
    (typeFilter === "all" || i.insight_type === typeFilter)
  );

  const counts = {
    total: insights.length,
    active: insights.filter((i) => i.status === "active").length,
    risks: insights.filter((i) => i.insight_type === "risk").length,
    opportunities: insights.filter((i) => i.insight_type === "opportunity").length,
  };

  return (
    <div>
      <PageHeader title="AI Insights" description="Executive summaries, smart recommendations, trend detection, risks, and opportunities." />

      {/* Summary */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <div className="w-10 h-10 rounded-lg bg-primary-50 flex items-center justify-center mb-3"><Sparkles className="w-5 h-5 text-primary-600" /></div>
          <p className="text-2xl font-bold text-secondary-900">{counts.total}</p>
          <p className="text-xs text-secondary-400 font-medium mt-0.5">Total Insights</p>
        </div>
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <div className="w-10 h-10 rounded-lg bg-warning-50 flex items-center justify-center mb-3"><Brain className="w-5 h-5 text-warning-600" /></div>
          <p className="text-2xl font-bold text-secondary-900">{counts.active}</p>
          <p className="text-xs text-secondary-400 font-medium mt-0.5">Active</p>
        </div>
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <div className="w-10 h-10 rounded-lg bg-error-50 flex items-center justify-center mb-3"><AlertTriangle className="w-5 h-5 text-error-600" /></div>
          <p className="text-2xl font-bold text-secondary-900">{counts.risks}</p>
          <p className="text-xs text-secondary-400 font-medium mt-0.5">Risks</p>
        </div>
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <div className="w-10 h-10 rounded-lg bg-success-50 flex items-center justify-center mb-3"><Target className="w-5 h-5 text-success-600" /></div>
          <p className="text-2xl font-bold text-secondary-900">{counts.opportunities}</p>
          <p className="text-xs text-secondary-400 font-medium mt-0.5">Opportunities</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex gap-3 mb-4">
        <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="max-w-xs"
          options={[{ value: "all", label: "All Types" }, ...Object.keys(INSIGHT_TYPE_META).map((t) => ({ value: t, label: t.replace(/_/g, " ") }))]} />
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="max-w-xs"
          options={[{ value: "all", label: "All Statuses" }, ...["active", "viewed", "actioned", "dismissed"].map((s) => ({ value: s, label: s }))]} />
      </div>

      {loading ? <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-24 rounded-xl" />)}</div> :
       filtered.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No AI insights found" /></div> : (
        <div className="space-y-3">
          {filtered.map((ins) => {
            const meta = INSIGHT_TYPE_META[ins.insight_type];
            const Icon = meta.icon;
            return (
              <div key={ins.id} className="bg-white rounded-xl border border-secondary-200 p-5">
                <div className="flex items-start gap-3">
                  <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${meta.color}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-secondary-900">{ins.title}</span>
                      <Badge tone={meta.tone}>{ins.insight_type.replace(/_/g, " ")}</Badge>
                      <Badge tone="accent">{ins.category}</Badge>
                      <Badge tone={STATUS_TONE[ins.status]}>{ins.status}</Badge>
                    </div>
                    <p className="text-sm text-secondary-500 mt-1 line-clamp-2">{ins.description}</p>
                    {ins.confidence_score > 0 && (
                      <p className="text-xs text-secondary-300 mt-1">Confidence: {Number(ins.confidence_score).toFixed(0)}%</p>
                    )}
                  </div>
                  <div className="shrink-0 flex items-center gap-1">
                    <Button size="sm" variant="outline" onClick={() => setDetailInsight(ins)}>View</Button>
                    {ins.status === "active" && <Button size="sm" variant="outline" onClick={() => changeStatus(ins, "actioned")}>Action</Button>}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Detail Modal */}
      <Modal open={!!detailInsight} title={detailInsight?.title ?? ""} onClose={() => setDetailInsight(null)} size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setDetailInsight(null)}>Close</Button>
            {detailInsight && detailInsight.status === "active" && (
              <>
                <Button variant="outline" onClick={() => { if (detailInsight) changeStatus(detailInsight, "viewed"); }}>Mark Viewed</Button>
                <Button onClick={() => { if (detailInsight) changeStatus(detailInsight, "actioned"); }}>Mark Actioned</Button>
              </>
            )}
          </>
        }>
        {detailInsight && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge tone={INSIGHT_TYPE_META[detailInsight.insight_type].tone}>{detailInsight.insight_type.replace(/_/g, " ")}</Badge>
              <Badge tone="accent">{detailInsight.category}</Badge>
              <Badge tone={STATUS_TONE[detailInsight.status]}>{detailInsight.status}</Badge>
              {detailInsight.severity !== "info" && <Badge tone={detailInsight.severity === "critical" || detailInsight.severity === "high" ? "error" : "warning"}>{detailInsight.severity}</Badge>}
            </div>
            <p className="text-sm text-secondary-600">{detailInsight.description}</p>
            {detailInsight.confidence_score > 0 && (
              <div>
                <p className="text-xs text-secondary-400 mb-1">Confidence Score</p>
                <div className="h-2 rounded-full bg-secondary-100 overflow-hidden">
                  <div className="h-full bg-primary-500 rounded-full" style={{ width: `${detailInsight.confidence_score}%` }} />
                </div>
                <p className="text-xs text-secondary-400 mt-1">{Number(detailInsight.confidence_score).toFixed(0)}%</p>
              </div>
            )}
            {Array.isArray(detailInsight.action_items) && detailInsight.action_items.length > 0 && (
              <div>
                <p className="text-sm font-semibold text-secondary-700 mb-2">Action Items</p>
                <ul className="space-y-1">
                  {(detailInsight.action_items as string[]).map((item, i) => (
                    <li key={i} className="text-sm text-secondary-600 flex items-start gap-2">
                      <span className="w-4 h-4 rounded-full bg-primary-100 text-primary-700 text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">{i + 1}</span>
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
