import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, ErrorState, EmptyState } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input, Select } from "@/components/ui/Field";
import { AlertTriangle, CheckCircle2, XCircle, Bell } from "lucide-react";
import type { BIAlertRow, BIAlertStatus } from "@/lib/types";
import { getAlerts, updateAlert } from "@/lib/services/biService";

const SEVERITY_TONE: Record<string, "neutral" | "warning" | "error"> = {
  low: "neutral", medium: "warning", high: "error", critical: "error",
};

const SEVERITY_COLOR: Record<string, string> = {
  low: "bg-secondary-50 border-secondary-200 text-secondary-500",
  medium: "bg-warning-50 border-warning-200 text-warning-600",
  high: "bg-error-50 border-error-200 text-error-600",
  critical: "bg-error-100 border-error-300 text-error-700",
};

const STATUS_TONE: Record<BIAlertStatus, "neutral" | "primary" | "success" | "warning" | "error"> = {
  active: "error", acknowledged: "warning", resolved: "success", dismissed: "neutral",
};

export default function BIAlertsPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const { notify } = useToast();
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [alerts, setAlerts] = useState<BIAlertRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const load = useCallback(async () => {
    setLoading(true);
    setAlerts(await getAlerts());
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  const changeStatus = async (alert: BIAlertRow, status: BIAlertStatus) => {
    await updateAlert(alert.id, { status, acknowledged_by: status === "acknowledged" ? effectiveProfile?.id : alert.acknowledged_by });
    notify(`Alert ${status}`, "success");
    void load();
  };

  if (!isAdmin) return <ErrorState message="Access denied" />;

  const filtered = statusFilter === "all" ? alerts : alerts.filter((a) => a.status === statusFilter);
  const activeCount = alerts.filter((a) => a.status === "active").length;
  const criticalCount = alerts.filter((a) => a.severity === "critical" && a.status === "active").length;
  const resolvedCount = alerts.filter((a) => a.status === "resolved").length;

  return (
    <div>
      <PageHeader title="Business Alerts" description="Revenue drops, sales spikes, low inventory, high churn, and failed payments alerts." />

      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <div className="w-10 h-10 rounded-lg bg-error-50 flex items-center justify-center mb-3"><Bell className="w-5 h-5 text-error-600" /></div>
          <p className="text-2xl font-bold text-secondary-900">{activeCount}</p>
          <p className="text-xs text-secondary-400 font-medium mt-0.5">Active</p>
        </div>
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <div className="w-10 h-10 rounded-lg bg-error-100 flex items-center justify-center mb-3"><AlertTriangle className="w-5 h-5 text-error-600" /></div>
          <p className="text-2xl font-bold text-secondary-900">{criticalCount}</p>
          <p className="text-xs text-secondary-400 font-medium mt-0.5">Critical</p>
        </div>
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <div className="w-10 h-10 rounded-lg bg-success-50 flex items-center justify-center mb-3"><CheckCircle2 className="w-5 h-5 text-success-600" /></div>
          <p className="text-2xl font-bold text-secondary-900">{resolvedCount}</p>
          <p className="text-xs text-secondary-400 font-medium mt-0.5">Resolved</p>
        </div>
      </div>

      <div className="mb-4">
        <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="max-w-xs"
          options={[{ value: "all", label: "All Statuses" }, ...["active", "acknowledged", "resolved", "dismissed"].map((s) => ({ value: s, label: s }))]} />
      </div>

      {loading ? <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-20 rounded-xl" />)}</div> :
       filtered.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No alerts" message="Business alerts will appear here when thresholds are breached." /></div> : (
        <div className="space-y-3">
          {filtered.map((a) => (
            <div key={a.id} className={`rounded-xl border p-5 ${SEVERITY_COLOR[a.severity] ?? SEVERITY_COLOR.medium}`}>
              <div className="flex items-start gap-3">
                <div className="shrink-0">
                  {a.severity === "critical" || a.severity === "high" ? <AlertTriangle className="w-5 h-5" /> : <Bell className="w-5 h-5" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-secondary-900">{a.title}</span>
                    <Badge tone={SEVERITY_TONE[a.severity] ?? "warning"}>{a.severity}</Badge>
                    <Badge tone="neutral">{a.alert_type.replace(/_/g, " ")}</Badge>
                    <Badge tone={STATUS_TONE[a.status]}>{a.status}</Badge>
                  </div>
                  <p className="text-sm text-secondary-600 mt-1">{a.message}</p>
                  <div className="flex items-center gap-4 mt-2 text-xs text-secondary-400">
                    <span>Value: {Number(a.metric_value).toLocaleString()}</span>
                    <span>Threshold: {Number(a.threshold_value).toLocaleString()}</span>
                    <span>{new Date(a.created_at).toLocaleString()}</span>
                  </div>
                </div>
                <div className="shrink-0 flex items-center gap-1">
                  {a.status === "active" && <Button size="sm" variant="outline" onClick={() => changeStatus(a, "acknowledged")}>Acknowledge</Button>}
                  {a.status === "acknowledged" && <Button size="sm" variant="outline" onClick={() => changeStatus(a, "resolved")}><CheckCircle2 className="w-3.5 h-3.5" /> Resolve</Button>}
                  {(a.status === "active" || a.status === "acknowledged") && <Button size="sm" variant="ghost" onClick={() => changeStatus(a, "dismissed")}><XCircle className="w-3.5 h-3.5" /> Dismiss</Button>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
