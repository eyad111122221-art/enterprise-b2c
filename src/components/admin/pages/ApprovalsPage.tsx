import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { useToast } from "@/components/ui/Toast";
import type { Profile, ApprovalStatus, FactoryDocument, FactoryDocumentType } from "@/lib/types";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Input, Field, Textarea } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { PageHeader, EmptyState, TableSkeleton } from "@/components/ui/states";
import { Check, X, Factory, Building2, FileText, Pause, Play, Eye, ShieldCheck, FileCheck } from "lucide-react";

const TABS: { key: ApprovalStatus; labelKey: string }[] = [
  { key: "pending", labelKey: "approvals.pending" },
  { key: "approved", labelKey: "approvals.approved" },
  { key: "suspended", labelKey: "approvals.suspended" },
  { key: "rejected", labelKey: "approvals.rejected" },
];

type ActionMode = "approve" | "reject" | "suspend" | "reactivate";

export default function ApprovalsPage() {
  const { profile } = useAuth();
  const { t } = useLang();
  const { notify } = useToast();
  const [tab, setTab] = useState<ApprovalStatus>("pending");
  const [rows, setRows] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionTarget, setActionTarget] = useState<Profile | null>(null);
  const [actionMode, setActionMode] = useState<ActionMode>("approve");
  const [rejectReason, setRejectReason] = useState("");
  const [actionLoading, setActionLoading] = useState(false);
  const [detail, setDetail] = useState<Profile | null>(null);
  const [detailDocs, setDetailDocs] = useState<FactoryDocument[]>([]);
  const [docsLoading, setDocsLoading] = useState(false);

  const load = async () => {
    if (!profile) return;
    setLoading(true);
    const { data, error } = await supabase
      .from("profiles")
      .select("*, city:cities(*), governorate:governorates(*), country:countries(*)")
      .eq("account_type", "factory")
      .eq("approval_status", tab)
      .order("created_at", { ascending: tab === "pending" });
    if (error) notify(error.message, "error");
    setRows((data as Profile[]) ?? []);
    setLoading(false);
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, profile]);

  const openDetail = async (p: Profile) => {
    setDetail(p);
    setDocsLoading(true);
    const { data } = await supabase
      .from("factory_documents")
      .select("*")
      .eq("factory_id", p.id)
      .order("created_at", { ascending: false });
    setDetailDocs((data as FactoryDocument[]) ?? []);
    setDocsLoading(false);
  };

  const doAction = async () => {
    if (!actionTarget || !profile) return;
    setActionLoading(true);
    let newStatus: ApprovalStatus = "approved";
    let reason: string | null = null;
    let actionLabel = "";

    if (actionMode === "approve") {
      newStatus = "approved";
      actionLabel = "factory.approve";
    } else if (actionMode === "reject") {
      newStatus = "rejected";
      reason = rejectReason || null;
      actionLabel = "factory.reject";
    } else if (actionMode === "suspend") {
      newStatus = "suspended";
      actionLabel = "factory.suspend";
    } else if (actionMode === "reactivate") {
      newStatus = "approved";
      actionLabel = "factory.reactivate";
    }

    const { error } = await supabase
      .from("profiles")
      .update({
        approval_status: newStatus,
        rejection_reason: reason,
        approved_by: profile.id,
        approved_at: new Date().toISOString(),
      })
      .eq("id", actionTarget.id);

    if (error) {
      notify(error.message, "error");
    } else {
      notify(t(`approvals.${actionMode}`));
      // Log the audit action
      await supabase.rpc("log_audit", {
        p_action: actionLabel,
        p_entity_type: "profile",
        p_entity_id: actionTarget.id,
        p_details: { factory: actionTarget.company_name ?? actionTarget.email, reason },
      });
      if (detail?.id === actionTarget.id) {
        setDetail({ ...actionTarget, approval_status: newStatus, rejection_reason: reason });
      }
      await load();
    }
    setActionLoading(false);
    setActionTarget(null);
    setRejectReason("");
  };

  const startAction = (p: Profile, mode: ActionMode) => {
    setActionTarget(p);
    setActionMode(mode);
    setRejectReason("");
  };

  const verifyDoc = async (doc: FactoryDocument) => {
    if (!profile) return;
    const { error } = await supabase
      .from("factory_documents")
      .update({ verified: !doc.verified, verified_by: profile.id, verified_at: new Date().toISOString() })
      .eq("id", doc.id);
    if (error) {
      notify(error.message, "error");
    } else {
      notify(t("approvals.markVerified"));
      setDetailDocs(detailDocs.map((d) => (d.id === doc.id ? { ...d, verified: !d.verified } : d)));
    }
  };

  const docTypeLabel: Record<FactoryDocumentType, string> = {
    license: t("approvals.businessLicense"),
    tax_certificate: t("approvals.taxId"),
    commercial_reg: "Commercial Registration",
    other: "Other",
  };

  return (
    <div>
      <PageHeader title={t("approvals.title")} description={t("approvals.sub")} />

      {/* Tabs */}
      <div className="flex gap-1 mb-5 bg-secondary-100 p-1 rounded-xl w-fit overflow-x-auto scrollbar-thin">
        {TABS.map((s) => (
          <button
            key={s.key}
            onClick={() => setTab(s.key)}
            className={`px-4 py-1.5 rounded-lg text-sm font-600 transition-colors whitespace-nowrap ${
              tab === s.key ? "bg-white text-secondary-900 shadow-soft" : "text-secondary-500 hover:text-secondary-700"
            }`}
          >
            {t(s.labelKey)}
          </button>
        ))}
      </div>

      <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
        {loading ? (
          <div className="p-4"><TableSkeleton cols={4} /></div>
        ) : rows.length === 0 ? (
          <EmptyState title={t("approvals.empty")} />
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-200 bg-secondary-50/60 text-left">
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("dash.factories")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Contact</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Location</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Registered</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id} className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-lg bg-secondary-700 text-white flex items-center justify-center"><Factory className="w-4 h-4" /></div>
                        <div className="min-w-0">
                          <p className="font-600 text-secondary-900 truncate">{p.company_name ?? p.full_name}</p>
                          {p.company_type && <p className="text-xs text-secondary-400 capitalize">{p.company_type}</p>}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-secondary-700">{p.full_name}</p>
                      <p className="text-xs text-secondary-400">{p.email}</p>
                    </td>
                    <td className="px-4 py-3 text-secondary-500">
                      {p.country?.name ?? "—"}
                      {p.governorate && <span className="text-secondary-400"> · {p.governorate.name}</span>}
                    </td>
                    <td className="px-4 py-3 text-secondary-500 text-xs">{new Date(p.created_at).toLocaleDateString()}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button onClick={() => openDetail(p)} className="p-1.5 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50" title={t("approvals.viewDetails")}><Eye className="w-4 h-4" /></button>
                        {tab === "pending" && (
                          <>
                            <button onClick={() => startAction(p, "approve")} className="p-1.5 rounded-lg text-success-600 hover:bg-success-50" title={t("approvals.approve")}><Check className="w-4 h-4" /></button>
                            <button onClick={() => startAction(p, "reject")} className="p-1.5 rounded-lg text-error-600 hover:bg-error-50" title={t("approvals.reject")}><X className="w-4 h-4" /></button>
                          </>
                        )}
                        {tab === "approved" && (
                          <button onClick={() => startAction(p, "suspend")} className="p-1.5 rounded-lg text-warning-600 hover:bg-warning-50" title={t("approvals.suspend")}><Pause className="w-4 h-4" /></button>
                        )}
                        {tab === "suspended" && (
                          <button onClick={() => startAction(p, "reactivate")} className="p-1.5 rounded-lg text-success-600 hover:bg-success-50" title={t("approvals.reactivate")}><Play className="w-4 h-4" /></button>
                        )}
                        {tab === "rejected" && (
                          <button onClick={() => startAction(p, "approve")} className="p-1.5 rounded-lg text-success-600 hover:bg-success-50" title={t("approvals.approve")}><Check className="w-4 h-4" /></button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Detail modal with documents */}
      <Modal
        open={!!detail}
        title={detail?.company_name ?? t("approvals.viewDetails")}
        onClose={() => setDetail(null)}
        size="lg"
        footer={
          <>
            {detail && detail.approval_status !== "approved" && (
              <Button variant="primary" size="sm" onClick={() => startAction(detail, "approve")}><Check className="w-4 h-4" /> {t("approvals.approve")}</Button>
            )}
            {detail && detail.approval_status === "approved" && (
              <Button variant="outline" size="sm" onClick={() => startAction(detail, "suspend")}><Pause className="w-4 h-4" /> {t("approvals.suspend")}</Button>
            )}
            <Button variant="outline" size="sm" onClick={() => setDetail(null)}>{t("common.close")}</Button>
          </>
        }
      >
        {detail && (
          <div className="space-y-5">
            {/* Factory info */}
            <div className="grid grid-cols-2 gap-3">
              <DetailRow icon={Factory} label={t("auth.companyName")} value={detail.company_name} />
              <DetailRow icon={Factory} label={t("auth.companyType")} value={detail.company_type} />
              <DetailRow icon={FileText} label={t("approvals.businessLicense")} value={detail.business_license} />
              <DetailRow icon={FileText} label={t("approvals.taxId")} value={detail.tax_id} />
              <DetailRow icon={Building2} label={t("auth.address")} value={detail.address} />
              <DetailRow icon={Building2} label={t("auth.website")} value={detail.website} />
            </div>
            <div className="pt-2 border-t border-secondary-100" />
            <div className="grid grid-cols-2 gap-3">
              <DetailRow icon={Building2} label={t("common.fullName")} value={detail.full_name} />
              <DetailRow icon={Building2} label={t("common.email")} value={detail.email} />
              <DetailRow icon={Building2} label={t("common.phone")} value={detail.phone} />
              <DetailRow icon={ShieldCheck} label={t("approvals.verification")} value={detail.approval_status} />
            </div>

            {detail.rejection_reason && (
              <div className="p-3 rounded-lg bg-error-50 border border-error-200">
                <p className="text-xs font-600 text-error-700 uppercase mb-1">{t("auth.rejectionReason")}</p>
                <p className="text-sm text-error-800">{detail.rejection_reason}</p>
              </div>
            )}

            {/* Documents */}
            <div className="pt-2 border-t border-secondary-100">
              <div className="flex items-center gap-2 mb-3">
                <FileCheck className="w-4 h-4 text-primary-600" />
                <h3 className="font-700 text-secondary-900 text-sm">{t("approvals.documents")}</h3>
              </div>
              {docsLoading ? (
                <div className="space-y-2">
                  <div className="skeleton h-12 rounded-lg" />
                  <div className="skeleton h-12 rounded-lg" />
                </div>
              ) : detailDocs.length === 0 ? (
                <p className="text-sm text-secondary-400 py-3 text-center">{t("approvals.noDocuments")}</p>
              ) : (
                <div className="space-y-2">
                  {detailDocs.map((doc) => (
                    <div key={doc.id} className="flex items-center gap-3 p-2.5 rounded-lg border border-secondary-200 hover:bg-secondary-50">
                      <div className="w-9 h-9 rounded-lg bg-secondary-100 text-secondary-500 flex items-center justify-center"><FileText className="w-4 h-4" /></div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-600 text-secondary-800 truncate">{doc.file_name}</p>
                        <p className="text-xs text-secondary-400">{docTypeLabel[doc.document_type]}</p>
                      </div>
                      <Badge tone={doc.verified ? "success" : "neutral"} dot>{doc.verified ? t("approvals.verified") : t("approvals.unverified")}</Badge>
                      <button onClick={() => verifyDoc(doc)} className="text-xs font-600 text-primary-600 hover:text-primary-700 px-2 py-1 rounded hover:bg-primary-50">
                        {doc.verified ? t("approvals.unverified") : t("approvals.markVerified")}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Action confirm: approve / suspend / reactivate */}
      <ConfirmDialog
        open={!!actionTarget && actionMode !== "reject"}
        title={t(`approvals.${actionMode}`)}
        message={`${t(`approvals.${actionMode}`)} ${actionTarget?.company_name ?? actionTarget?.full_name}?`}
        confirmLabel={t(`approvals.${actionMode}`)}
        loading={actionLoading}
        onConfirm={doAction}
        onCancel={() => setActionTarget(null)}
        destructive={actionMode === "suspend"}
      />

      {/* Reject modal with reason */}
      <Modal
        open={!!actionTarget && actionMode === "reject"}
        title={t("approvals.reject")}
        onClose={() => setActionTarget(null)}
        footer={
          <>
            <Button variant="outline" onClick={() => setActionTarget(null)}>{t("common.cancel")}</Button>
            <Button variant="danger" onClick={doAction} loading={actionLoading}>{t("approvals.reject")}</Button>
          </>
        }
      >
        <Field label={t("approvals.rejectReason")}>
          <Textarea value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} rows={4} placeholder={t("approvals.rejectPlaceholder")} />
        </Field>
      </Modal>
    </div>
  );
}

function DetailRow({ icon: Icon, label, value }: { icon: React.ComponentType<{ className?: string }>; label: string; value: string | null | undefined }) {
  return (
    <div className="flex items-start gap-3">
      <div className="w-8 h-8 rounded-lg bg-secondary-100 text-secondary-500 flex items-center justify-center shrink-0"><Icon className="w-4 h-4" /></div>
      <div className="min-w-0">
        <p className="text-xs font-600 text-secondary-400 uppercase tracking-wide">{label}</p>
        <p className="text-sm text-secondary-800 break-words">{value ?? "—"}</p>
      </div>
    </div>
  );
}
