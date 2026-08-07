import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, ErrorState, EmptyState } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input, Select } from "@/components/ui/Field";
import { Calendar, FileText, Download, Plus, Trash2, Play } from "lucide-react";
import type { BIScheduledReportRow, BIReportType, BIReportFrequency, BIReportFormat } from "@/lib/types";
import { getScheduledReports, createScheduledReport, updateScheduledReport, deleteScheduledReport } from "@/lib/services/biService";

const REPORT_TYPES: BIReportType[] = ["sales", "revenue", "profit", "inventory", "manufacturing", "crm", "marketing", "ai", "erp", "finance", "executive"];
const FREQUENCIES: BIReportFrequency[] = ["daily", "weekly", "monthly", "quarterly"];
const FORMATS: BIReportFormat[] = ["pdf", "excel", "csv"];

const FREQ_TONE: Record<BIReportFrequency, "neutral" | "primary" | "warning" | "success"> = {
  daily: "primary", weekly: "neutral", monthly: "warning", quarterly: "success",
};

interface FormState { name: string; name_ar: string; report_type: BIReportType; frequency: BIReportFrequency; format: BIReportFormat; recipients: string; }
const emptyForm: FormState = { name: "", name_ar: "", report_type: "executive", frequency: "monthly", format: "pdf", recipients: "" };

export default function BIScheduledReportsPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const { notify } = useToast();
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [reports, setReports] = useState<BIScheduledReportRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<BIScheduledReportRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setReports(await getScheduledReports());
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  const save = async () => {
    if (!form.name.trim()) { notify("Report name is required", "error"); return; }
    setSaving(true);
    const payload = {
      name: form.name.trim(), name_ar: form.name_ar.trim() || null,
      report_type: form.report_type, frequency: form.frequency, format: form.format,
      recipients: form.recipients.split(",").map((r) => r.trim()).filter(Boolean),
    };
    await createScheduledReport(payload);
    setSaving(false);
    notify("Scheduled report created", "success");
    setModalOpen(false);
    setForm(emptyForm);
    void load();
  };

  const toggleActive = async (r: BIScheduledReportRow) => {
    await updateScheduledReport(r.id, { is_active: !r.is_active });
    notify(`Report ${!r.is_active ? "activated" : "deactivated"}`, "success");
    void load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await deleteScheduledReport(deleteTarget.id);
    notify("Report deleted", "success");
    setDeleteTarget(null);
    void load();
  };

  if (!isAdmin) return <ErrorState message="Access denied" />;

  return (
    <div>
      <PageHeader title="Scheduled Reports" description="Automated reports delivered daily, weekly, monthly, or quarterly in PDF, Excel, or CSV."
        action={<Button size="sm" onClick={() => { setForm(emptyForm); setModalOpen(true); }}><Plus className="w-4 h-4" /> New Report</Button>} />

      {loading ? <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton h-24 rounded-xl" />)}</div> :
       reports.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No scheduled reports" message="Create automated reports to get regular insights delivered." /></div> : (
        <div className="space-y-3">
          {reports.map((r) => (
            <div key={r.id} className="bg-white rounded-xl border border-secondary-200 p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-lg bg-primary-50 flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5 text-primary-600" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-secondary-900 truncate">{r.name}</span>
                      <Badge tone={FREQ_TONE[r.frequency]}>{r.frequency}</Badge>
                      <Badge tone="accent">{r.format.toUpperCase()}</Badge>
                      <Badge tone="neutral">{r.report_type}</Badge>
                      <Badge tone={r.is_active ? "success" : "neutral"}>{r.is_active ? "Active" : "Inactive"}</Badge>
                    </div>
                    {r.recipients.length > 0 && <p className="text-xs text-secondary-400 mt-1">To: {r.recipients.join(", ")}</p>}
                    <div className="flex items-center gap-4 mt-2 text-xs text-secondary-400">
                      {r.last_run_at && <span>Last run: {new Date(r.last_run_at).toLocaleString()}</span>}
                      {r.next_run_at && <span>Next: {new Date(r.next_run_at).toLocaleString()}</span>}
                    </div>
                  </div>
                </div>
                <div className="shrink-0 flex items-center gap-1">
                  <Button size="sm" variant="outline" onClick={() => toggleActive(r)}>{r.is_active ? "Deactivate" : "Activate"}</Button>
                  <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(r)}><Trash2 className="w-3.5 h-3.5 text-error-500" /></Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} title="New Scheduled Report" onClose={() => setModalOpen(false)} size="md"
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button onClick={save} loading={saving}>Create</Button></>}>
        <div className="space-y-4">
          <Field label="Report Name" required><Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></Field>
          <Field label="Name (Arabic)"><Input value={form.name_ar} onChange={(e) => setForm((f) => ({ ...f, name_ar: e.target.value }))} /></Field>
          <div className="grid grid-cols-3 gap-4">
            <Field label="Report Type"><Select value={form.report_type} onChange={(e) => setForm((f) => ({ ...f, report_type: e.target.value as BIReportType }))} options={REPORT_TYPES.map((t) => ({ value: t, label: t }))} /></Field>
            <Field label="Frequency"><Select value={form.frequency} onChange={(e) => setForm((f) => ({ ...f, frequency: e.target.value as BIReportFrequency }))} options={FREQUENCIES.map((f) => ({ value: f, label: f }))} /></Field>
            <Field label="Format"><Select value={form.format} onChange={(e) => setForm((f) => ({ ...f, format: e.target.value as BIReportFormat }))} options={FORMATS.map((f) => ({ value: f, label: f.toUpperCase() }))} /></Field>
          </div>
          <Field label="Recipients (comma-separated emails)"><Input value={form.recipients} onChange={(e) => setForm((f) => ({ ...f, recipients: e.target.value }))} placeholder="admin@example.com, ceo@example.com" /></Field>
        </div>
      </Modal>

      <Modal open={!!deleteTarget} title="Delete Report" onClose={() => setDeleteTarget(null)} size="sm"
        footer={<><Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button><Button variant="danger" onClick={confirmDelete}>Delete</Button></>}>
        <p className="text-sm text-secondary-600">Delete scheduled report <span className="font-semibold">{deleteTarget?.name}</span>?</p>
      </Modal>
    </div>
  );
}
