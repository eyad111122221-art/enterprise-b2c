import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, ErrorState, EmptyState } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input, Select } from "@/components/ui/Field";
import { ProgressBar } from "@/components/ui/Charts";
import { Target, TrendingUp, CheckCircle2, AlertTriangle } from "lucide-react";
import type { BIScorecardRow, BIScorecardStatus, BIScorecardPeriod } from "@/lib/types";
import { getScorecards, updateScorecard } from "@/lib/services/biService";

const STATUS_TONE: Record<BIScorecardStatus, "neutral" | "warning" | "error" | "success"> = {
  on_track: "success", at_risk: "warning", behind: "error", exceeded: "success", achieved: "success",
};

const STATUS_ICON: Record<BIScorecardStatus, typeof Target> = {
  on_track: CheckCircle2, at_risk: AlertTriangle, behind: AlertTriangle, exceeded: TrendingUp, achieved: CheckCircle2,
};

export default function BIScorecardsPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const { notify } = useToast();
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [scorecards, setScorecards] = useState<BIScorecardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [editTarget, setEditTarget] = useState<BIScorecardRow | null>(null);
  const [editActual, setEditActual] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setScorecards(await getScorecards());
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  const saveActual = async () => {
    if (!editTarget) return;
    const actual = Number(editActual) || 0;
    const target = Number(editTarget.target_value);
    let status: BIScorecardStatus = "on_track";
    if (actual >= target) status = actual > target * 1.1 ? "exceeded" : "achieved";
    else if (actual >= target * 0.75) status = "at_risk";
    else status = "behind";
    await updateScorecard(editTarget.id, { actual_value: actual, status });
    notify("Scorecard updated", "success");
    setEditTarget(null);
    void load();
  };

  if (!isAdmin) return <ErrorState message="Access denied" />;

  const onTrack = scorecards.filter((s) => s.status === "on_track" || s.status === "achieved").length;
  const atRisk = scorecards.filter((s) => s.status === "at_risk").length;
  const behind = scorecards.filter((s) => s.status === "behind").length;

  return (
    <div>
      <PageHeader title="KPI Scorecards" description="Goal tracking with target vs. actual comparisons across all business metrics." />

      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <div className="w-10 h-10 rounded-lg bg-success-50 flex items-center justify-center mb-3"><CheckCircle2 className="w-5 h-5 text-success-600" /></div>
          <p className="text-2xl font-bold text-secondary-900">{onTrack}</p>
          <p className="text-xs text-secondary-400 font-medium mt-0.5">On Track</p>
        </div>
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <div className="w-10 h-10 rounded-lg bg-warning-50 flex items-center justify-center mb-3"><AlertTriangle className="w-5 h-5 text-warning-600" /></div>
          <p className="text-2xl font-bold text-secondary-900">{atRisk}</p>
          <p className="text-xs text-secondary-400 font-medium mt-0.5">At Risk</p>
        </div>
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <div className="w-10 h-10 rounded-lg bg-error-50 flex items-center justify-center mb-3"><AlertTriangle className="w-5 h-5 text-error-600" /></div>
          <p className="text-2xl font-bold text-secondary-900">{behind}</p>
          <p className="text-xs text-secondary-400 font-medium mt-0.5">Behind</p>
        </div>
      </div>

      {loading ? <div className="space-y-4">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-20 rounded-xl" />)}</div> :
       scorecards.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No scorecards found" /></div> : (
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <div className="space-y-5">
            {scorecards.map((s) => {
              const Icon = STATUS_ICON[s.status] ?? Target;
              return (
                <div key={s.id} className="border-b border-secondary-50 last:border-0 pb-4 last:pb-0">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <Icon className={`w-4 h-4 ${s.status === "behind" ? "text-error-500" : s.status === "at_risk" ? "text-warning-500" : "text-success-500"}`} />
                      <span className="font-semibold text-secondary-800">{s.name}</span>
                      <Badge tone={STATUS_TONE[s.status]}>{s.status.replace(/_/g, " ")}</Badge>
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => { setEditTarget(s); setEditActual(String(s.actual_value)); }}>Update</Button>
                  </div>
                  <ProgressBar
                    label={s.metric}
                    value={Number(s.actual_value)}
                    max={Number(s.target_value)}
                    color={s.status === "achieved" || s.status === "exceeded" ? "bg-success-500" : s.status === "at_risk" ? "bg-warning-500" : s.status === "behind" ? "bg-error-500" : "bg-primary-500"}
                    valueFormat={(v) => s.unit === "EGP" ? `EGP ${(v / 1000).toFixed(0)}k` : s.unit === "percent" ? `${v}%` : v.toLocaleString()}
                  />
                </div>
              );
            })}
          </div>
        </div>
      )}

      <Modal open={!!editTarget} title="Update Scorecard" onClose={() => setEditTarget(null)} size="sm"
        footer={<><Button variant="outline" onClick={() => setEditTarget(null)}>Cancel</Button><Button onClick={saveActual}>Save</Button></>}>
        {editTarget && (
          <div className="space-y-3">
            <p className="text-sm text-secondary-600">Update actual value for <span className="font-semibold">{editTarget.name}</span></p>
            <p className="text-xs text-secondary-400">Target: {editTarget.unit === "EGP" ? `EGP ${Number(editTarget.target_value).toLocaleString()}` : editTarget.unit === "percent" ? `${editTarget.target_value}%` : editTarget.target_value.toLocaleString()}</p>
            <Field label={`Actual Value (${editTarget.unit})`}><Input type="number" value={editActual} onChange={(e) => setEditActual(e.target.value)} /></Field>
          </div>
        )}
      </Modal>
    </div>
  );
}
