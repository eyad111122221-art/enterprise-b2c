import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input, Textarea, Select } from "@/components/ui/Field";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import type { CRMTicketRow, CRMTicketMessageRow, CRMTicketStatus, CRMTicketCategory, CRMTaskPriority } from "@/lib/types";
import { getTicketMessages, addTicketMessage, updateTicket } from "@/lib/crm/crmService";
import { Plus, Eye, AlertTriangle, Clock } from "lucide-react";

const STATUSES: CRMTicketStatus[] = ["open", "in_progress", "waiting_on_customer", "resolved", "closed", "escalated"];
const CATEGORIES: CRMTicketCategory[] = ["general", "billing", "technical", "shipping", "product", "account", "complaint"];
const PRIORITIES: CRMTaskPriority[] = ["low", "medium", "high", "urgent"];

const PRIORITY_TONE: Record<CRMTaskPriority, "neutral" | "primary" | "warning" | "error"> = {
  low: "neutral", medium: "primary", high: "warning", urgent: "error",
};

const STATUS_TONE: Record<CRMTicketStatus, "neutral" | "primary" | "warning" | "success" | "error"> = {
  open: "primary", in_progress: "warning", waiting_on_customer: "neutral", resolved: "success", closed: "neutral", escalated: "error",
};

interface FormState {
  subject: string; description: string; priority: CRMTaskPriority; category: CRMTicketCategory;
}

const emptyForm: FormState = { subject: "", description: "", priority: "medium", category: "general" };

export default function CRMTicketsPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const { notify } = useToast();
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [tickets, setTickets] = useState<CRMTicketRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [viewTarget, setViewTarget] = useState<CRMTicketRow | null>(null);
  const [messages, setMessages] = useState<CRMTicketMessageRow[]>([]);
  const [reply, setReply] = useState("");
  const [loadingMessages, setLoadingMessages] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    let q = supabase.from("crm_tickets").select("*").order("created_at", { ascending: false }).limit(100);
    if (filterStatus !== "all") q = q.eq("status", filterStatus);
    const { data } = await q;
    setTickets((data as CRMTicketRow[]) ?? []);
    setLoading(false);
  }, [filterStatus]);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  const save = async () => {
    if (!form.subject.trim()) { notify("Subject is required", "error"); return; }
    setSaving(true);
    const slaHours = form.priority === "urgent" ? 4 : form.priority === "high" ? 8 : form.priority === "medium" ? 24 : 48;
    const slaDue = new Date(Date.now() + slaHours * 3600_000).toISOString();
    const { error: err } = await supabase.from("crm_tickets").insert({
      subject: form.subject.trim(), description: form.description.trim() || null,
      priority: form.priority, category: form.category, assigned_to: effectiveProfile?.id,
      sla_due_at: slaDue,
    });
    setSaving(false);
    if (err) { notify(err.message, "error"); return; }
    notify("Ticket created", "success");
    setModalOpen(false);
    setForm(emptyForm);
    void load();
  };

  const viewTicket = async (t: CRMTicketRow) => {
    setViewTarget(t);
    setLoadingMessages(true);
    const msgs = await getTicketMessages(t.id);
    setMessages(msgs);
    setLoadingMessages(false);
  };

  const sendReply = async () => {
    if (!reply.trim() || !viewTarget) return;
    await addTicketMessage(viewTarget.id, reply.trim());
    setReply("");
    const msgs = await getTicketMessages(viewTarget.id);
    setMessages(msgs);
  };

  const changeStatus = async (ticket: CRMTicketRow, status: CRMTicketStatus) => {
    await updateTicket(ticket.id, { status });
    notify(`Status changed to ${status}`, "success");
    void load();
    if (viewTarget?.id === ticket.id) setViewTarget({ ...ticket, status });
  };

  if (!isAdmin) return <ErrorState message="Access denied" />;

  const slaBreached = (t: CRMTicketRow) => t.sla_due_at && new Date(t.sla_due_at) < new Date() && t.status !== "resolved" && t.status !== "closed";

  return (
    <div>
      <PageHeader
        title="Support Tickets"
        description="Manage customer support tickets with SLA tracking."
        action={<Button onClick={() => setModalOpen(true)} size="sm"><Plus className="w-4 h-4" /> New Ticket</Button>}
      />

      <div className="mb-4">
        <Select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)} className="max-w-xs"
          options={[{ value: "all", label: "All Tickets" }, ...STATUSES.map((s) => ({ value: s, label: s.replace("_", " ").replace(/\b\w/g, (c) => c.toUpperCase()) }))]} />
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-secondary-200 p-4"><TableSkeleton rows={6} cols={4} /></div>
      ) : tickets.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No tickets found" /></div>
      ) : (
        <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-200 text-left text-xs text-secondary-400 uppercase">
                  <th className="px-4 py-3 font-semibold">Subject</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Priority</th>
                  <th className="px-4 py-3 font-semibold">Category</th>
                  <th className="px-4 py-3 font-semibold">SLA</th>
                  <th className="px-4 py-3 font-semibold">Created</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {tickets.map((t) => {
                  const breached = slaBreached(t);
                  return (
                    <tr key={t.id} className="border-b border-secondary-50 last:border-0 hover:bg-secondary-50">
                      <td className="px-4 py-3 font-medium text-secondary-700 truncate max-w-[250px]">{t.subject}</td>
                      <td className="px-4 py-3"><Badge tone={STATUS_TONE[t.status]}>{t.status.replace(/_/g, " ")}</Badge></td>
                      <td className="px-4 py-3"><Badge tone={PRIORITY_TONE[t.priority]}>{t.priority}</Badge></td>
                      <td className="px-4 py-3 text-secondary-600 capitalize">{t.category}</td>
                      <td className="px-4 py-3">
                        {t.sla_due_at ? (
                          <span className={`flex items-center gap-1 text-xs ${breached ? "text-error-600 font-semibold" : "text-secondary-400"}`}>
                            {breached ? <AlertTriangle className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                            {new Date(t.sla_due_at).toLocaleString()}
                          </span>
                        ) : "—"}
                      </td>
                      <td className="px-4 py-3 text-secondary-400 text-xs">{new Date(t.created_at).toLocaleDateString()}</td>
                      <td className="px-4 py-3 text-right">
                        <Button variant="ghost" size="sm" onClick={() => viewTicket(t)}><Eye className="w-3.5 h-3.5" /></Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* New ticket modal */}
      <Modal open={modalOpen} title="New Ticket" onClose={() => setModalOpen(false)} size="md"
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button onClick={save} loading={saving}>Create</Button></>}>
        <div className="space-y-4">
          <Field label="Subject" required><Input value={form.subject} onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))} /></Field>
          <Field label="Description"><Textarea rows={4} value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Priority">
              <Select value={form.priority} onChange={(e) => setForm((f) => ({ ...f, priority: e.target.value as CRMTaskPriority }))}
                options={PRIORITIES.map((p) => ({ value: p, label: p.charAt(0).toUpperCase() + p.slice(1) }))} />
            </Field>
            <Field label="Category">
              <Select value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as CRMTicketCategory }))}
                options={CATEGORIES.map((c) => ({ value: c, label: c.charAt(0).toUpperCase() + c.slice(1) }))} />
            </Field>
          </div>
        </div>
      </Modal>

      {/* Ticket detail modal */}
      <Modal open={!!viewTarget} title={viewTarget?.subject ?? "Ticket"} onClose={() => setViewTarget(null)} size="lg"
        footer={<Button variant="outline" onClick={() => setViewTarget(null)}>Close</Button>}>
        {viewTarget && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 flex-wrap">
              <Badge tone={STATUS_TONE[viewTarget.status]}>{viewTarget.status.replace(/_/g, " ")}</Badge>
              <Badge tone={PRIORITY_TONE[viewTarget.priority]}>{viewTarget.priority}</Badge>
              <Badge tone="neutral">{viewTarget.category}</Badge>
              {slaBreached(viewTarget) && <Badge tone="error" dot>SLA Breached</Badge>}
            </div>
            {viewTarget.description && <p className="text-sm text-secondary-600">{viewTarget.description}</p>}

            <div className="flex gap-2 flex-wrap">
              {STATUSES.map((s) => (
                <button key={s} onClick={() => changeStatus(viewTarget, s)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${viewTarget.status === s ? "bg-primary-600 text-white border-primary-600" : "bg-white text-secondary-600 border-secondary-200 hover:border-primary-300"}`}>
                  {s.replace(/_/g, " ")}
                </button>
              ))}
            </div>

            <div className="border-t border-secondary-200 pt-4">
              <p className="text-sm font-semibold text-secondary-700 mb-3">Messages</p>
              {loadingMessages ? <p className="text-sm text-secondary-400">Loading…</p> : messages.length === 0 ? (
                <p className="text-sm text-secondary-400">No messages yet.</p>
              ) : (
                <div className="space-y-3 max-h-[300px] overflow-y-auto">
                  {messages.map((m) => (
                    <div key={m.id} className={`rounded-lg p-3 text-sm ${m.is_internal ? "bg-warning-50 border border-warning-200" : "bg-secondary-100"}`}>
                      <p className="text-xs font-semibold text-secondary-400 mb-1">{new Date(m.created_at).toLocaleString()}</p>
                      <p className="text-secondary-700">{m.content}</p>
                    </div>
                  ))}
                </div>
              )}
              <div className="flex gap-2 mt-3">
                <Input value={reply} onChange={(e) => setReply(e.target.value)} onKeyDown={(e) => e.key === "Enter" && sendReply()} placeholder="Type a reply…" />
                <Button onClick={sendReply} size="sm">Send</Button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
