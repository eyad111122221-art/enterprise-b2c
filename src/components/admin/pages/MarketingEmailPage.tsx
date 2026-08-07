import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input, Select, Textarea } from "@/components/ui/Field";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import type { MarketingEmailTemplateRow, MarketingSMSTemplateRow, MarketingEmailLogRow, MarketingSMSLogRow } from "@/lib/types";
import { getEmailTemplates, createEmailTemplate, updateEmailTemplate, deleteEmailTemplate, getSMSTemplates, createSMSTemplate, deleteSMSTemplate, getEmailLogs, getSMSLogs } from "@/lib/services/marketingService";
import { Plus, Pencil, Trash2, Mail, MessageSquare, BarChart3 } from "lucide-react";

const EMAIL_CATEGORIES = ["general", "promotional", "transactional", "newsletter", "welcome", "abandoned_cart", "reorder", "loyalty", "referral"];
const SMS_CATEGORIES = ["general", "promotional", "transactional", "otp", "reminder", "loyalty", "referral"];

interface EmailForm { name: string; name_ar: string; subject: string; body_html: string; body_text: string; variables: string; category: string; }
const emptyEmailForm: EmailForm = { name: "", name_ar: "", subject: "", body_html: "", body_text: "", variables: "", category: "general" };

interface SMSForm { name: string; name_ar: string; body: string; variables: string; category: string; }
const emptySMSForm: SMSForm = { name: "", name_ar: "", body: "", variables: "", category: "general" };

export default function MarketingEmailPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const { notify } = useToast();
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [tab, setTab] = useState<"email_templates" | "sms_templates" | "email_logs" | "sms_logs">("email_templates");
  const [emailTemplates, setEmailTemplates] = useState<MarketingEmailTemplateRow[]>([]);
  const [smsTemplates, setSMSTemplates] = useState<MarketingSMSTemplateRow[]>([]);
  const [emailLogs, setEmailLogs] = useState<MarketingEmailLogRow[]>([]);
  const [smsLogs, setSMSLogs] = useState<MarketingSMSLogRow[]>([]);
  const [loading, setLoading] = useState(true);

  const [emailModal, setEmailModal] = useState(false);
  const [editingEmail, setEditingEmail] = useState<MarketingEmailTemplateRow | null>(null);
  const [emailForm, setEmailForm] = useState<EmailForm>(emptyEmailForm);
  const [savingEmail, setSavingEmail] = useState(false);
  const [deleteEmail, setDeleteEmail] = useState<MarketingEmailTemplateRow | null>(null);

  const [smsModal, setSMSModal] = useState(false);
  const [smsForm, setSMSForm] = useState<SMSForm>(emptySMSForm);
  const [savingSMS, setSavingSMS] = useState(false);
  const [deleteSMS, setDeleteSMS] = useState<MarketingSMSTemplateRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [et, st, el, sl] = await Promise.all([getEmailTemplates(), getSMSTemplates(), getEmailLogs(), getSMSLogs()]);
    setEmailTemplates(et); setSMSTemplates(st); setEmailLogs(el); setSMSLogs(sl);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  const openAddEmail = () => { setEditingEmail(null); setEmailForm(emptyEmailForm); setEmailModal(true); };
  const openEditEmail = (t: MarketingEmailTemplateRow) => {
    setEditingEmail(t);
    setEmailForm({ name: t.name, name_ar: t.name_ar ?? "", subject: t.subject, body_html: t.body_html, body_text: t.body_text ?? "", variables: t.variables.join(", "), category: t.category });
    setEmailModal(true);
  };

  const saveEmail = async () => {
    if (!emailForm.name.trim() || !emailForm.subject.trim()) { notify("Name and subject are required", "error"); return; }
    setSavingEmail(true);
    const payload = {
      name: emailForm.name.trim(), name_ar: emailForm.name_ar.trim() || null,
      subject: emailForm.subject.trim(), body_html: emailForm.body_html, body_text: emailForm.body_text.trim() || null,
      variables: emailForm.variables.split(",").map((v) => v.trim()).filter(Boolean),
      category: emailForm.category as MarketingEmailTemplateRow["category"],
    };
    if (editingEmail) await updateEmailTemplate(editingEmail.id, payload);
    else await createEmailTemplate(payload);
    setSavingEmail(false);
    notify("Email template saved", "success");
    setEmailModal(false);
    void load();
  };

  const confirmDeleteEmail = async () => {
    if (!deleteEmail) return;
    await deleteEmailTemplate(deleteEmail.id);
    notify("Template deleted", "success");
    setDeleteEmail(null);
    void load();
  };

  const saveSMS = async () => {
    if (!smsForm.name.trim() || !smsForm.body.trim()) { notify("Name and body are required", "error"); return; }
    setSavingSMS(true);
    await createSMSTemplate({
      name: smsForm.name.trim(), name_ar: smsForm.name_ar.trim() || null,
      body: smsForm.body.trim(), variables: smsForm.variables.split(",").map((v) => v.trim()).filter(Boolean),
      category: smsForm.category as MarketingSMSTemplateRow["category"],
    });
    setSavingSMS(false);
    notify("SMS template saved", "success");
    setSMSModal(false);
    setSMSForm(emptySMSForm);
    void load();
  };

  const confirmDeleteSMS = async () => {
    if (!deleteSMS) return;
    await deleteSMSTemplate(deleteSMS.id);
    notify("SMS template deleted", "success");
    setDeleteSMS(null);
    void load();
  };

  if (!isAdmin) return <ErrorState message="Access denied" />;

  const tabs = [
    { key: "email_templates" as const, label: "Email Templates", icon: Mail, count: emailTemplates.length },
    { key: "sms_templates" as const, label: "SMS Templates", icon: MessageSquare, count: smsTemplates.length },
    { key: "email_logs" as const, label: "Email Logs", icon: BarChart3, count: emailLogs.length },
    { key: "sms_logs" as const, label: "SMS Logs", icon: BarChart3, count: smsLogs.length },
  ];

  return (
    <div>
      <PageHeader title="Email & SMS Marketing" description="Templates, delivery tracking, open/click analytics for email and SMS."
        action={tab === "email_templates" ? <Button onClick={openAddEmail} size="sm"><Plus className="w-4 h-4" /> Email Template</Button> : tab === "sms_templates" ? <Button onClick={() => setSMSModal(true)} size="sm"><Plus className="w-4 h-4" /> SMS Template</Button> : undefined} />

      <div className="flex gap-2 mb-4 flex-wrap">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button key={t.key} onClick={() => setTab(t.key)} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium ${tab === t.key ? "bg-primary-600 text-white" : "bg-white border border-secondary-200 text-secondary-600"}`}>
              <Icon className="w-4 h-4" /> {t.label} <span className={`px-1.5 py-0.5 rounded text-xs ${tab === t.key ? "bg-white/20" : "bg-secondary-100"}`}>{t.count}</span>
            </button>
          );
        })}
      </div>

      {loading ? <div className="bg-white rounded-xl border border-secondary-200 p-4"><TableSkeleton rows={5} cols={4} /></div> : (
        <>
          {tab === "email_templates" && (emailTemplates.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No email templates" /></div> : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {emailTemplates.map((t) => (
                <div key={t.id} className="bg-white rounded-xl border border-secondary-200 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-primary-50 flex items-center justify-center shrink-0">
                        <Mail className="w-5 h-5 text-primary-600" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-secondary-900 truncate">{t.name}</p>
                        <p className="text-xs text-secondary-400 mt-0.5 truncate">{t.subject}</p>
                      </div>
                    </div>
                    <div className="shrink-0 flex items-center gap-0.5">
                      <Button variant="ghost" size="sm" onClick={() => openEditEmail(t)}><Pencil className="w-3.5 h-3.5" /></Button>
                      <Button variant="ghost" size="sm" onClick={() => setDeleteEmail(t)}><Trash2 className="w-3.5 h-3.5 text-error-500" /></Button>
                    </div>
                  </div>
                  <div className="mt-3 flex items-center gap-2">
                    <Badge tone="accent">{t.category.replace(/_/g, " ")}</Badge>
                    {t.variables.length > 0 && <Badge tone="neutral">{t.variables.length} vars</Badge>}
                  </div>
                </div>
              ))}
            </div>
          ))}

          {tab === "sms_templates" && (smsTemplates.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No SMS templates" /></div> : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {smsTemplates.map((t) => (
                <div key={t.id} className="bg-white rounded-xl border border-secondary-200 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-accent-50 flex items-center justify-center shrink-0">
                        <MessageSquare className="w-5 h-5 text-accent-600" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-secondary-900 truncate">{t.name}</p>
                        <p className="text-xs text-secondary-400 mt-0.5 line-clamp-2">{t.body}</p>
                      </div>
                    </div>
                    <div className="shrink-0">
                      <Button variant="ghost" size="sm" onClick={() => setDeleteSMS(t)}><Trash2 className="w-3.5 h-3.5 text-error-500" /></Button>
                    </div>
                  </div>
                  <div className="mt-3"><Badge tone="accent">{t.category}</Badge></div>
                </div>
              ))}
            </div>
          ))}

          {tab === "email_logs" && (emailLogs.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No email logs" /></div> : (
            <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-secondary-200 text-left text-xs text-secondary-400 uppercase">
                      <th className="px-4 py-3 font-semibold">Recipient</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Subject</th>
                      <th className="px-4 py-3 font-semibold">Sent</th>
                      <th className="px-4 py-3 font-semibold">Opened</th>
                      <th className="px-4 py-3 font-semibold">Clicked</th>
                    </tr>
                  </thead>
                  <tbody>
                    {emailLogs.slice(0, 50).map((l) => (
                      <tr key={l.id} className="border-b border-secondary-50 last:border-0 hover:bg-secondary-50">
                        <td className="px-4 py-3 font-medium text-secondary-700 truncate max-w-[200px]">{l.recipient_email}</td>
                        <td className="px-4 py-3"><Badge tone={l.status === "opened" || l.status === "clicked" ? "success" : l.status === "bounced" || l.status === "failed" ? "error" : "neutral"}>{l.status}</Badge></td>
                        <td className="px-4 py-3 text-secondary-600 truncate max-w-[200px]">{l.subject ?? "—"}</td>
                        <td className="px-4 py-3 text-secondary-400">{l.sent_at ? new Date(l.sent_at).toLocaleString() : "—"}</td>
                        <td className="px-4 py-3 text-secondary-400">{l.opened_at ? new Date(l.opened_at).toLocaleString() : "—"}</td>
                        <td className="px-4 py-3 text-secondary-400">{l.clicked_at ? new Date(l.clicked_at).toLocaleString() : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}

          {tab === "sms_logs" && (smsLogs.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No SMS logs" /></div> : (
            <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-secondary-200 text-left text-xs text-secondary-400 uppercase">
                      <th className="px-4 py-3 font-semibold">Phone</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Body</th>
                      <th className="px-4 py-3 font-semibold">Sent</th>
                    </tr>
                  </thead>
                  <tbody>
                    {smsLogs.slice(0, 50).map((l) => (
                      <tr key={l.id} className="border-b border-secondary-50 last:border-0 hover:bg-secondary-50">
                        <td className="px-4 py-3 font-medium text-secondary-700">{l.recipient_phone}</td>
                        <td className="px-4 py-3"><Badge tone={l.status === "delivered" ? "success" : l.status === "failed" ? "error" : "neutral"}>{l.status}</Badge></td>
                        <td className="px-4 py-3 text-secondary-600 truncate max-w-[200px]">{l.body ?? "—"}</td>
                        <td className="px-4 py-3 text-secondary-400">{l.sent_at ? new Date(l.sent_at).toLocaleString() : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </>
      )}

      {/* Email Template Modal */}
      <Modal open={emailModal} title={editingEmail ? "Edit Email Template" : "New Email Template"} onClose={() => setEmailModal(false)} size="lg"
        footer={<><Button variant="outline" onClick={() => setEmailModal(false)}>Cancel</Button><Button onClick={saveEmail} loading={savingEmail}>Save</Button></>}>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Template Name" required><Input value={emailForm.name} onChange={(e) => setEmailForm((f) => ({ ...f, name: e.target.value }))} /></Field>
            <Field label="Name (Arabic)"><Input value={emailForm.name_ar} onChange={(e) => setEmailForm((f) => ({ ...f, name_ar: e.target.value }))} /></Field>
          </div>
          <Field label="Subject" required><Input value={emailForm.subject} onChange={(e) => setEmailForm((f) => ({ ...f, subject: e.target.value }))} /></Field>
          <Field label="Category">
            <Select value={emailForm.category} onChange={(e) => setEmailForm((f) => ({ ...f, category: e.target.value }))} options={EMAIL_CATEGORIES.map((c) => ({ value: c, label: c.replace(/_/g, " ") }))} />
          </Field>
          <Field label="HTML Body"><Textarea rows={6} value={emailForm.body_html} onChange={(e) => setEmailForm((f) => ({ ...f, body_html: e.target.value }))} /></Field>
          <Field label="Plain Text Body"><Textarea rows={3} value={emailForm.body_text} onChange={(e) => setEmailForm((f) => ({ ...f, body_text: e.target.value }))} /></Field>
          <Field label="Variables (comma-separated)"><Input value={emailForm.variables} onChange={(e) => setEmailForm((f) => ({ ...f, variables: e.target.value }))} placeholder="first_name, order_number" /></Field>
        </div>
      </Modal>

      {/* SMS Template Modal */}
      <Modal open={smsModal} title="New SMS Template" onClose={() => setSMSModal(false)} size="md"
        footer={<><Button variant="outline" onClick={() => setSMSModal(false)}>Cancel</Button><Button onClick={saveSMS} loading={savingSMS}>Save</Button></>}>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Template Name" required><Input value={smsForm.name} onChange={(e) => setSMSForm((f) => ({ ...f, name: e.target.value }))} /></Field>
            <Field label="Name (Arabic)"><Input value={smsForm.name_ar} onChange={(e) => setSMSForm((f) => ({ ...f, name_ar: e.target.value }))} /></Field>
          </div>
          <Field label="Category">
            <Select value={smsForm.category} onChange={(e) => setSMSForm((f) => ({ ...f, category: e.target.value }))} options={SMS_CATEGORIES.map((c) => ({ value: c, label: c.replace(/_/g, " ") }))} />
          </Field>
          <Field label="SMS Body" required><Textarea rows={4} value={smsForm.body} onChange={(e) => setSMSForm((f) => ({ ...f, body: e.target.value }))} maxLength={160} /></Field>
          <Field label="Variables (comma-separated)"><Input value={smsForm.variables} onChange={(e) => setSMSForm((f) => ({ ...f, variables: e.target.value }))} placeholder="order_number, tracking_link" /></Field>
        </div>
      </Modal>

      {/* Delete modals */}
      <Modal open={!!deleteEmail} title="Delete Template" onClose={() => setDeleteEmail(null)} size="sm"
        footer={<><Button variant="outline" onClick={() => setDeleteEmail(null)}>Cancel</Button><Button variant="danger" onClick={confirmDeleteEmail}>Delete</Button></>}>
        <p className="text-sm text-secondary-600">Delete email template <span className="font-semibold">{deleteEmail?.name}</span>?</p>
      </Modal>
      <Modal open={!!deleteSMS} title="Delete SMS Template" onClose={() => setDeleteSMS(null)} size="sm"
        footer={<><Button variant="outline" onClick={() => setDeleteSMS(null)}>Cancel</Button><Button variant="danger" onClick={confirmDeleteSMS}>Delete</Button></>}>
        <p className="text-sm text-secondary-600">Delete SMS template <span className="font-semibold">{deleteSMS?.name}</span>?</p>
      </Modal>
    </div>
  );
}
