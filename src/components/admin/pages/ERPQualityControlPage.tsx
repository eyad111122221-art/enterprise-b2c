import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { PageHeader, ErrorState, EmptyState, TableSkeleton } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import type { ERPInspectionRow, ERPDefectRow, InspectionType, InspectionStatus, DefectSeverity, DefectStatus } from "@/lib/types";
import { getInspections, getDefects, updateInspection, updateDefect } from "@/lib/services/erpService";
import { ClipboardCheck, AlertTriangle, CheckCircle2, XCircle } from "lucide-react";

const INSPECTION_TYPES: InspectionType[] = ["incoming", "in_process", "final"];
const INSPECTION_STATUSES: InspectionStatus[] = ["pending", "passed", "failed", "conditional"];
const DEFECT_SEVERITIES: DefectSeverity[] = ["low", "medium", "high", "critical"];
const DEFECT_STATUSES: DefectStatus[] = ["open", "in_progress", "resolved", "closed"];

const STATUS_TONE: Record<string, "neutral" | "success" | "error" | "warning"> = {
  pending: "neutral", passed: "success", failed: "error", conditional: "warning",
  open: "error", in_progress: "warning", resolved: "success", closed: "neutral",
};

const SEVERITY_TONE: Record<DefectSeverity, "neutral" | "warning" | "error"> = {
  low: "neutral", medium: "warning", high: "error", critical: "error",
};

export default function ERPQualityControlPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [inspections, setInspections] = useState<ERPInspectionRow[]>([]);
  const [defects, setDefects] = useState<ERPDefectRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"inspections" | "defects">("inspections");

  const load = useCallback(async () => {
    setLoading(true);
    const [inspData, defData] = await Promise.all([getInspections(), getDefects()]);
    setInspections(inspData); setDefects(defData);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  const changeInspectionStatus = async (insp: ERPInspectionRow, status: InspectionStatus) => {
    await updateInspection(insp.id, { status });
    void load();
  };

  const changeDefectStatus = async (d: ERPDefectRow, status: DefectStatus) => {
    await updateDefect(d.id, { status, resolved_by: status === "resolved" || status === "closed" ? effectiveProfile?.id : d.resolved_by });
    void load();
  };

  if (!isAdmin) return <ErrorState message="Access denied" />;

  const pendingInspections = inspections.filter((i) => i.status === "pending").length;
  const failedInspections = inspections.filter((i) => i.status === "failed").length;
  const openDefects = defects.filter((d) => d.status === "open" || d.status === "in_progress").length;
  const criticalDefects = defects.filter((d) => d.severity === "critical" && d.status !== "closed").length;

  const stats = [
    { label: "Pending Inspections", value: pendingInspections, icon: ClipboardCheck, color: "text-secondary-600 bg-secondary-100" },
    { label: "Failed Inspections", value: failedInspections, icon: XCircle, color: "text-error-600 bg-error-50" },
    { label: "Open Defects", value: openDefects, icon: AlertTriangle, color: "text-warning-600 bg-warning-50" },
    { label: "Critical Defects", value: criticalDefects, icon: AlertTriangle, color: "text-error-600 bg-error-50" },
  ];

  return (
    <div>
      <PageHeader title="Quality Control" description="Inspection tracking, defect management, and corrective actions." />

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

      <div className="flex gap-2 mb-4">
        <button onClick={() => setTab("inspections")} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium ${tab === "inspections" ? "bg-primary-600 text-white" : "bg-white border border-secondary-200 text-secondary-600"}`}>
          <ClipboardCheck className="w-4 h-4" /> Inspections <span className={`px-1.5 py-0.5 rounded text-xs ${tab === "inspections" ? "bg-white/20" : "bg-secondary-100"}`}>{inspections.length}</span>
        </button>
        <button onClick={() => setTab("defects")} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium ${tab === "defects" ? "bg-primary-600 text-white" : "bg-white border border-secondary-200 text-secondary-600"}`}>
          <AlertTriangle className="w-4 h-4" /> Defects <span className={`px-1.5 py-0.5 rounded text-xs ${tab === "defects" ? "bg-white/20" : "bg-secondary-100"}`}>{defects.length}</span>
        </button>
      </div>

      {loading ? <div className="bg-white rounded-xl border border-secondary-200 p-4"><TableSkeleton rows={5} cols={4} /></div> : (
        <>
          {tab === "inspections" && (inspections.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No inspections found" /></div> : (
            <div className="space-y-3">
              {inspections.map((insp) => {
                const passRate = insp.quantity_inspected > 0 ? Math.round((Number(insp.quantity_passed) / Number(insp.quantity_inspected)) * 100) : 0;
                return (
                  <div key={insp.id} className="bg-white rounded-xl border border-secondary-200 p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <div className="w-10 h-10 rounded-lg bg-primary-50 flex items-center justify-center shrink-0">
                          <ClipboardCheck className="w-5 h-5 text-primary-600" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-secondary-900">{insp.inspection_number}</span>
                            <Badge tone={STATUS_TONE[insp.status] ?? "neutral"}>{insp.status}</Badge>
                            <Badge tone="accent">{insp.inspection_type.replace(/_/g, " ")}</Badge>
                          </div>
                          <div className="flex items-center gap-4 mt-2 text-xs text-secondary-400">
                            <span>Inspected: {Number(insp.quantity_inspected)}</span>
                            <span className="text-success-600">Passed: {Number(insp.quantity_passed)}</span>
                            <span className="text-error-600">Failed: {Number(insp.quantity_failed)}</span>
                            <span>Pass rate: {passRate}%</span>
                          </div>
                          {insp.batch_number && <p className="text-xs text-secondary-400 mt-1">Batch: {insp.batch_number}</p>}
                        </div>
                      </div>
                      <div className="shrink-0 flex items-center gap-1">
                        {insp.status === "pending" && (
                          <>
                            <Button size="sm" variant="outline" onClick={() => changeInspectionStatus(insp, "passed")}><CheckCircle2 className="w-3.5 h-3.5 text-success-600" /></Button>
                            <Button size="sm" variant="outline" onClick={() => changeInspectionStatus(insp, "failed")}><XCircle className="w-3.5 h-3.5 text-error-600" /></Button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ))}

          {tab === "defects" && (defects.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No defects found" /></div> : (
            <div className="space-y-3">
              {defects.map((d) => (
                <div key={d.id} className="bg-white rounded-xl border border-secondary-200 p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 ${d.severity === "critical" || d.severity === "high" ? "bg-error-50" : "bg-warning-50"}`}>
                        <AlertTriangle className={`w-5 h-5 ${d.severity === "critical" || d.severity === "high" ? "text-error-600" : "text-warning-600"}`} />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-secondary-900">{d.defect_type}</span>
                          <Badge tone={SEVERITY_TONE[d.severity]}>{d.severity}</Badge>
                          <Badge tone={STATUS_TONE[d.status] ?? "neutral"}>{d.status.replace(/_/g, " ")}</Badge>
                        </div>
                        {d.description && <p className="text-sm text-secondary-500 mt-1">{d.description}</p>}
                        {d.corrective_action && <p className="text-xs text-primary-600 mt-1">Corrective: {d.corrective_action}</p>}
                        <p className="text-xs text-secondary-400 mt-1">Qty: {Number(d.quantity)}</p>
                      </div>
                    </div>
                    <div className="shrink-0">
                      {d.status !== "resolved" && d.status !== "closed" && (
                        <Button size="sm" variant="outline" onClick={() => changeDefectStatus(d, "resolved")}>Resolve</Button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ))}
        </>
      )}
    </div>
  );
}
