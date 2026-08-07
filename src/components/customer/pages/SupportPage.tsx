import { useEffect, useState, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { formatDate, formatDateTime } from "@/lib/formatUtils";
import type {
  CustomerSupportTicket,
  CustomerSupportMessage,
  TicketCategory,
  TicketPriority,
  TicketStatus,
} from "@/lib/types";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Select, Input, Textarea } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { Plus, ArrowLeft, Send, MessageSquare } from "lucide-react";

const CATEGORIES: { key: TicketCategory; labelKey: string }[] = [
  { key: "order", labelKey: "customer.catOrder" },
  { key: "payment", labelKey: "customer.catPayment" },
  { key: "product", labelKey: "customer.catProduct" },
  { key: "shipping", labelKey: "customer.catShipping" },
  { key: "account", labelKey: "customer.catAccount" },
  { key: "other", labelKey: "customer.catOther" },
];

const PRIORITIES: { key: TicketPriority; labelKey: string }[] = [
  { key: "low", labelKey: "customer.prioLow" },
  { key: "normal", labelKey: "customer.prioNormal" },
  { key: "high", labelKey: "customer.prioHigh" },
  { key: "urgent", labelKey: "customer.prioUrgent" },
];

const statusTone = (status: TicketStatus) =>
  status === "closed" ? "neutral" : status === "answered" ? "success" : "primary";

const priorityTone = (p: TicketPriority) =>
  p === "urgent" ? "error" : p === "high" ? "warning" : p === "normal" ? "primary" : "neutral";

const categoryLabel = (c: TicketCategory | null) =>
  CATEGORIES.find((x) => x.key === c)?.labelKey ?? "customer.catOther";

export default function SupportPage() {
  const { profile } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();

  const [tickets, setTickets] = useState<CustomerSupportTicket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // New ticket modal
  const [addOpen, setAddOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState<TicketCategory>("order");
  const [priority, setPriority] = useState<TicketPriority>("normal");
  const [messageBody, setMessageBody] = useState("");

  // Conversation view
  const [activeTicket, setActiveTicket] = useState<CustomerSupportTicket | null>(null);
  const [messages, setMessages] = useState<CustomerSupportMessage[]>([]);
  const [msgLoading, setMsgLoading] = useState(false);
  const [replyBody, setReplyBody] = useState("");
  const [sending, setSending] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async () => {
    if (!profile?.id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from("customer_support_tickets")
        .select("*")
        .eq("customer_id", profile.id)
        .order("updated_at", { ascending: false });
      if (err) throw err;
      setTickets((data as CustomerSupportTicket[]) ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [profile?.id]);

  useEffect(() => {
    load();
  }, [load]);

  const loadMessages = useCallback(async (ticketId: string) => {
    setMsgLoading(true);
    try {
      const { data, error: err } = await supabase
        .from("customer_support_messages")
        .select("*")
        .eq("ticket_id", ticketId)
        .order("created_at", { ascending: true });
      if (err) throw err;
      setMessages((data as CustomerSupportMessage[]) ?? []);
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e), "error");
    } finally {
      setMsgLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    if (activeTicket) {
      loadMessages(activeTicket.id);
    } else {
      setMessages([]);
    }
  }, [activeTicket, loadMessages]);

  useEffect(() => {
    if (messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages]);

  function resetForm() {
    setSubject("");
    setCategory("order");
    setPriority("normal");
    setMessageBody("");
  }

  async function generateTicketNumber(): Promise<string> {
    const { data, error } = await supabase.rpc("next_support_ticket_number");
    if (error || !data) return `TKT-${Date.now().toString().slice(-6)}`;
    return data as string;
  }

  async function submitTicket() {
    if (!profile?.id || !subject.trim() || !messageBody.trim()) {
      notify(t("error.requiredFields"), "error");
      return;
    }
    setSaving(true);
    try {
      const ticketNumber = await generateTicketNumber();
      const { data: ticketData, error: ticketErr } = await supabase
        .from("customer_support_tickets")
        .insert({
          customer_id: profile.id,
          ticket_number: ticketNumber,
          subject: subject.trim(),
          category,
          priority,
          status: "open",
        })
        .select("*")
        .single();
      if (ticketErr) throw ticketErr;

      const { error: msgErr } = await supabase.from("customer_support_messages").insert({
        ticket_id: ticketData.id,
        sender_type: "customer",
        sender_id: profile.id,
        body: messageBody.trim(),
      });
      if (msgErr) throw msgErr;

      notify(t("customer.ticketCreated"), "success");
      resetForm();
      setAddOpen(false);
      load();
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e), "error");
    } finally {
      setSaving(false);
    }
  }

  async function sendReply() {
    if (!profile?.id || !activeTicket || !replyBody.trim()) return;
    setSending(true);
    try {
      const { data: msgData, error: msgErr } = await supabase
        .from("customer_support_messages")
        .insert({
          ticket_id: activeTicket.id,
          sender_type: "customer",
          sender_id: profile.id,
          body: replyBody.trim(),
        })
        .select("*")
        .single();
      if (msgErr) throw msgErr;

      setMessages((prev) => [...prev, msgData as CustomerSupportMessage]);
      setReplyBody("");

      // Update ticket status to open (customer replied) and updated_at
      const now = new Date().toISOString();
      const { error: ticketErr } = await supabase
        .from("customer_support_tickets")
        .update({ status: "open", updated_at: now })
        .eq("id", activeTicket.id);
      if (ticketErr) throw ticketErr;

      setActiveTicket({ ...activeTicket, status: "open", updated_at: now });
      setTickets((prev) =>
        prev.map((tk) =>
          tk.id === activeTicket.id ? { ...tk, status: "open", updated_at: now } : tk
        )
      );
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e), "error");
    } finally {
      setSending(false);
    }
  }

  if (loading) {
    return (
      <div>
        <PageHeader title={t("customer.support")} description={t("customer.supportSub")} />
        <TableSkeleton rows={5} cols={5} />
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title={t("customer.support")} description={t("customer.supportSub")} />
        <ErrorState message={error} />
      </div>
    );
  }

  // Conversation view
  if (activeTicket) {
    return (
      <div className="flex flex-col h-[calc(100vh-8rem)]">
        <div className="flex items-center gap-3 mb-4">
          <button
            onClick={() => setActiveTicket(null)}
            className="p-1.5 rounded-lg text-secondary-400 hover:text-secondary-700 hover:bg-secondary-100 transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1 min-w-0">
            <p className="font-700 text-secondary-900 truncate">{activeTicket.subject}</p>
            <p className="text-xs text-secondary-400">{activeTicket.ticket_number}</p>
          </div>
          <Badge tone={statusTone(activeTicket.status)} dot>
            {t(
              activeTicket.status === "open"
                ? "customer.ticketOpen"
                : activeTicket.status === "answered"
                  ? "customer.ticketAnswered"
                  : "customer.ticketClosed"
            )}
          </Badge>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto bg-white rounded-xl border border-secondary-200 p-4 space-y-3 scrollbar-thin">
          {msgLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="skeleton h-16 rounded-lg" />
              ))}
            </div>
          ) : messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <MessageSquare className="w-8 h-8 text-secondary-300 mb-2" />
              <p className="text-sm text-secondary-400">{t("customer.noTickets")}</p>
            </div>
          ) : (
            messages.map((msg) => {
              const isCustomer = msg.sender_type === "customer";
              return (
                <div
                  key={msg.id}
                  className={`flex ${isCustomer ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[75%] rounded-2xl px-4 py-2.5 ${
                      isCustomer
                        ? "bg-primary-600 text-white rounded-br-sm"
                        : "bg-secondary-100 text-secondary-800 rounded-bl-sm"
                    }`}
                  >
                    <p className="text-[10px] uppercase tracking-wide opacity-70 mb-0.5">
                      {isCustomer ? t("customer.you") : t("customer.supportTeam")}
                    </p>
                    <p className="text-sm whitespace-pre-wrap break-words">{msg.body}</p>
                    <p className={`text-[10px] mt-1 ${isCustomer ? "text-primary-100" : "text-secondary-400"}`}>
                      {formatDateTime(msg.created_at, lang)}
                    </p>
                  </div>
                </div>
              );
            })
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Reply input */}
        {activeTicket.status !== "closed" && (
          <div className="mt-3 flex items-end gap-2">
            <div className="flex-1">
              <Textarea
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
                rows={2}
                placeholder={t("customer.sendMessage")}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                    e.preventDefault();
                    sendReply();
                  }
                }}
              />
            </div>
            <Button onClick={sendReply} loading={sending} disabled={!replyBody.trim()}>
              <Send className="w-4 h-4" /> {t("customer.reply")}
            </Button>
          </div>
        )}
      </div>
    );
  }

  // Ticket list
  return (
    <div>
      <PageHeader
        title={t("customer.support")}
        description={t("customer.supportSub")}
        action={
          <Button size="sm" onClick={() => setAddOpen(true)}>
            <Plus className="w-4 h-4" /> {t("customer.newTicket")}
          </Button>
        }
      />

      {tickets.length === 0 ? (
        <EmptyState title={t("customer.noTickets")} />
      ) : (
        <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-100 bg-secondary-50/50">
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("customer.ticketNumber")}
                  </th>
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("customer.ticketSubject")}
                  </th>
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("customer.ticketCategory")}
                  </th>
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("customer.ticketPriority")}
                  </th>
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("customer.ticketStatus")}
                  </th>
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("customer.orderDate")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-secondary-50">
                {tickets.map((ticket) => (
                  <tr
                    key={ticket.id}
                    onClick={() => setActiveTicket(ticket)}
                    className="hover:bg-secondary-50/50 transition-colors cursor-pointer"
                  >
                    <td className="px-4 py-3 font-600 text-secondary-900">
                      {ticket.ticket_number}
                    </td>
                    <td className="px-4 py-3 text-secondary-700">
                      <p className="truncate max-w-xs">{ticket.subject}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone="neutral">{t(categoryLabel(ticket.category))}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={priorityTone(ticket.priority)}>
                        {t(
                          ticket.priority === "low"
                            ? "customer.prioLow"
                            : ticket.priority === "normal"
                              ? "customer.prioNormal"
                              : ticket.priority === "high"
                                ? "customer.prioHigh"
                                : "customer.prioUrgent"
                        )}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={statusTone(ticket.status)} dot>
                        {t(
                          ticket.status === "open"
                            ? "customer.ticketOpen"
                            : ticket.status === "answered"
                              ? "customer.ticketAnswered"
                              : "customer.ticketClosed"
                        )}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-secondary-500 text-xs">
                      {formatDate(ticket.created_at, lang)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* New Ticket Modal */}
      <Modal
        open={addOpen}
        title={t("customer.newTicket")}
        description={t("customer.supportSub")}
        onClose={() => {
          setAddOpen(false);
          resetForm();
        }}
        size="md"
        footer={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setAddOpen(false);
                resetForm();
              }}
            >
              {t("common.cancel")}
            </Button>
            <Button size="sm" loading={saving} onClick={submitTicket}>
              {t("common.save")}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label={t("customer.ticketSubject")} required>
            <Input value={subject} onChange={(e) => setSubject(e.target.value)} />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={t("customer.ticketCategory")} required>
              <Select
                value={category}
                onChange={(e) => setCategory(e.target.value as TicketCategory)}
                options={CATEGORIES.map((c) => ({
                  value: c.key,
                  label: t(c.labelKey),
                }))}
              />
            </Field>
            <Field label={t("customer.ticketPriority")} required>
              <Select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TicketPriority)}
                options={PRIORITIES.map((p) => ({
                  value: p.key,
                  label: t(p.labelKey),
                }))}
              />
            </Field>
          </div>
          <Field label={t("customer.messageBody")} required>
            <Textarea
              value={messageBody}
              onChange={(e) => setMessageBody(e.target.value)}
              rows={4}
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
