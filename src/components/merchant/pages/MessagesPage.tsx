import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { formatTime as fmtTime, formatDate as fmtDate } from "@/lib/formatUtils";
import type { MerchantMessage, Profile } from "@/lib/types";
import { PageHeader, EmptyState, ErrorState } from "@/components/ui/states";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Input, Textarea, Select, Field } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import {
  Send,
  Plus,
  Building2,
  Inbox,
  ArrowRight,
} from "lucide-react";

type MessageWithFactory = MerchantMessage & { factory?: Profile | null };

interface Thread {
  factoryId: string;
  factory: Profile | null;
  messages: MessageWithFactory[];
  lastMessage: MessageWithFactory | null;
  unreadCount: number;
}

interface NewMessageForm {
  factoryId: string;
  subject: string;
  body: string;
}

export default function MessagesPage() {
  const { profile, merchantEmployee } = useAuth();
  const { t, lang, dir } = useLang();
  const { notify } = useToast();
  const merchantId = profile?.account_type === "merchant" ? profile.id : merchantEmployee?.merchant_id;

  const [messages, setMessages] = useState<MessageWithFactory[]>([]);
  const [threads, setThreads] = useState<Thread[]>([]);
  const [selectedFactoryId, setSelectedFactoryId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // New message modal
  const [composeOpen, setComposeOpen] = useState(false);
  const [factories, setFactories] = useState<Profile[]>([]);
  const [form, setForm] = useState<NewMessageForm>({ factoryId: "", subject: "", body: "" });
  const [sending, setSending] = useState(false);

  // Reply state
  const [replyBody, setReplyBody] = useState("");
  const [replying, setReplying] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const loadMessages = useCallback(async () => {
    if (!merchantId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { data, error: qErr } = await supabase
        .from("merchant_messages")
        .select("*, factory:profiles!factory_id(company_name, company_name_ar, id, email)")
        .eq("merchant_id", merchantId)
        .order("created_at", { ascending: true });
      if (qErr) throw qErr;
      const all = (data as MessageWithFactory[]) ?? [];
      setMessages(all);
      // Group by factory_id
      const map = new Map<string, Thread>();
      for (const msg of all) {
        const fid = msg.factory_id;
        if (!map.has(fid)) {
          map.set(fid, {
            factoryId: fid,
            factory: msg.factory ?? null,
            messages: [],
            lastMessage: null,
            unreadCount: 0,
          });
        }
        const thread = map.get(fid)!;
        thread.messages.push(msg);
        if (!msg.read_at && msg.sender_type === "factory") thread.unreadCount += 1;
        if (!thread.lastMessage || new Date(msg.created_at) > new Date(thread.lastMessage.created_at)) {
          thread.lastMessage = msg;
        }
      }
      // Sort threads by last message date desc
      const sorted = Array.from(map.values()).sort(
        (a, b) =>
          new Date(b.lastMessage?.created_at ?? 0).getTime() - new Date(a.lastMessage?.created_at ?? 0).getTime()
      );
      setThreads(sorted);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [merchantId]);

  const loadFactories = useCallback(async () => {
    if (!merchantId) {
      const { data } = await supabase
        .from("profiles")
        .select("id, company_name")
        .eq("account_type", "factory")
        .eq("approval_status", "approved")
        .order("company_name", { ascending: true });
      setFactories((data as Profile[]) ?? []);
      return;
    }
    const [favRes, allRes] = await Promise.all([
      supabase
        .from("merchant_favorites")
        .select("factory:profiles!factory_id(id, company_name)")
        .eq("merchant_id", merchantId),
      supabase
        .from("profiles")
        .select("id, company_name")
        .eq("account_type", "factory")
        .eq("approval_status", "approved")
        .order("company_name", { ascending: true }),
    ]);
    const favFactories = ((favRes.data as { factory: Profile | null }[] | null)?.map((d) => d.factory).filter(Boolean) as Profile[]) ?? [];
    const allFactories = (allRes.data as Profile[]) ?? [];
    const seen = new Set(favFactories.map((f) => f.id));
    const merged = [...favFactories, ...allFactories.filter((f) => !seen.has(f.id))];
    setFactories(merged);
  }, [merchantId]);

  useEffect(() => {
    loadMessages();
    loadFactories();
  }, [loadMessages, loadFactories]);

  // Mark messages as read when a thread is opened
  const markAsRead = useCallback(async (factoryId: string) => {
    if (!merchantId) return;
    try {
      await supabase
        .from("merchant_messages")
        .update({ read_at: new Date().toISOString() })
        .eq("merchant_id", merchantId)
        .eq("factory_id", factoryId)
        .is("read_at", null)
        .eq("sender_type", "factory");
      // Update local state to reflect read
      setMessages((prev) =>
        prev.map((m) =>
          m.factory_id === factoryId && !m.read_at && m.sender_type === "factory"
            ? { ...m, read_at: new Date().toISOString() }
            : m
        )
      );
      setThreads((prev) =>
        prev.map((th) => (th.factoryId === factoryId ? { ...th, unreadCount: 0 } : th))
      );
    } catch (err) {
      // Non-fatal — best effort
      /* mark as read failure handled */
    }
  }, [merchantId]);

  const openThread = (factoryId: string) => {
    setSelectedFactoryId(factoryId);
    markAsRead(factoryId);
  };

  // Scroll to bottom when thread changes
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [selectedFactoryId, messages]);

  const selectedThread = threads.find((th) => th.factoryId === selectedFactoryId) ?? null;

  async function sendMessage() {
    if (!merchantId || !profile) return;
    if (!form.factoryId || !form.body.trim()) {
      notify(t("merchant.messageBody"), "error");
      return;
    }
    setSending(true);
    try {
      const { error: insErr } = await supabase.from("merchant_messages").insert({
        merchant_id: merchantId,
        factory_id: form.factoryId,
        sender_type: "merchant",
        sender_id: profile.id,
        subject: form.subject.trim() || null,
        body: form.body.trim(),
        read_at: new Date().toISOString(),
      });
      if (insErr) throw insErr;
      notify(t("merchant.messageSent"), "success");
      setForm({ factoryId: "", subject: "", body: "" });
      setComposeOpen(false);
      await loadMessages();
      // Auto-select the thread we just sent to
      setSelectedFactoryId(form.factoryId);
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setSending(false);
    }
  }

  async function sendReply() {
    if (!merchantId || !profile || !selectedFactoryId) return;
    if (!replyBody.trim()) {
      notify(t("merchant.messageBody"), "error");
      return;
    }
    setReplying(true);
    try {
      const { error: insErr } = await supabase.from("merchant_messages").insert({
        merchant_id: merchantId,
        factory_id: selectedFactoryId,
        sender_type: "merchant",
        sender_id: profile.id,
        subject: null,
        body: replyBody.trim(),
        read_at: new Date().toISOString(),
      });
      if (insErr) throw insErr;
      setReplyBody("");
      await loadMessages();
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setReplying(false);
    }
  }

  const factoryName = (f: Profile | null) =>
    f ? (lang === "ar" && f.company_name ? f.company_name : f.company_name ?? "—") : "—";

  const formatTime = (iso: string) => {
    const d = new Date(iso);
    const isToday = d.toDateString() === new Date().toDateString();
    return isToday ? fmtTime(iso, lang) : fmtDate(iso, lang);
  };

  const factoryOptions = factories.map((f) => ({
    value: f.id,
    label: f.company_name ?? f.id,
  }));

  if (loading) {
    return (
      <div>
        <PageHeader title={t("merchant.messages")} description={t("merchant.messagesSub")} />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 h-[600px]">
          <div className="skeleton rounded-2xl" />
          <div className="lg:col-span-2 skeleton rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title={t("merchant.messages")} description={t("merchant.messagesSub")} />
        <ErrorState message={error} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={t("merchant.messages")}
        description={t("merchant.messagesSub")}
        action={
          <Button size="sm" onClick={() => setComposeOpen(true)}>
            <Plus className="w-4 h-4" /> {t("merchant.newMessage")}
          </Button>
        }
      />

      {threads.length === 0 && !selectedThread ? (
        <EmptyState
          title={t("merchant.noMessages")}
          message={t("merchant.messagesSub")}
          action={
            <Button size="sm" onClick={() => setComposeOpen(true)}>
              <Plus className="w-4 h-4" /> {t("merchant.newMessage")}
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 bg-white rounded-2xl border border-secondary-200 overflow-hidden h-[600px]">
          {/* Threads list (left panel) */}
          <div className={`border-r border-secondary-100 flex flex-col ${selectedThread ? "hidden lg:flex" : "flex"}`}>
            <div className="px-4 py-3 border-b border-secondary-100 flex items-center gap-2">
              <Inbox className="w-4 h-4 text-secondary-400" />
              <p className="text-sm font-600 text-secondary-700">{t("merchant.messages")}</p>
              <Badge tone="neutral" className="ml-auto">{threads.length}</Badge>
            </div>
            <div className="flex-1 overflow-y-auto scrollbar-thin">
              {threads.length === 0 ? (
                <div className="p-6 text-center text-sm text-secondary-400">{t("merchant.noMessages")}</div>
              ) : (
                <div className="divide-y divide-secondary-50">
                  {threads.map((thread) => {
                    const isSelected = thread.factoryId === selectedFactoryId;
                    const last = thread.lastMessage;
                    return (
                      <button
                        key={thread.factoryId}
                        onClick={() => openThread(thread.factoryId)}
                        className={`w-full text-start px-4 py-3 flex items-start gap-3 transition-colors ${
                          isSelected ? "bg-accent-50" : "hover:bg-secondary-50/50"
                        }`}
                      >
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-secondary-100 to-secondary-200 flex items-center justify-center shrink-0">
                          <Building2 className="w-5 h-5 text-secondary-500" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-sm font-600 text-secondary-900 truncate">
                              {factoryName(thread.factory)}
                            </p>
                            {last && (
                              <span className="text-[11px] text-secondary-400 shrink-0">{formatTime(last.created_at)}</span>
                            )}
                          </div>
                          <p className="text-xs text-secondary-500 truncate mt-0.5">
                            {last?.subject ? `${last.subject}: ` : ""}
                            {last?.body ?? "—"}
                          </p>
                        </div>
                        {thread.unreadCount > 0 && (
                          <Badge tone="error" className="shrink-0">
                            {thread.unreadCount}
                          </Badge>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Conversation (right panel) */}
          <div className={`lg:col-span-2 flex flex-col ${selectedThread ? "flex" : "hidden lg:flex"}`}>
            {selectedThread ? (
              <>
                {/* Thread header */}
                <div className="px-4 py-3 border-b border-secondary-100 flex items-center gap-3">
                  <button
                    onClick={() => setSelectedFactoryId(null)}
                    className="lg:hidden p-1.5 rounded-lg text-secondary-400 hover:bg-secondary-100"
                  >
                    <ArrowRight className={`w-4 h-4 ${dir === "rtl" ? "rotate-180" : ""}`} />
                  </button>
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-accent-100 to-accent-200 flex items-center justify-center shrink-0">
                    <Building2 className="w-5 h-5 text-accent-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-600 text-secondary-900 truncate">{factoryName(selectedThread.factory)}</p>
                    <p className="text-xs text-secondary-400 truncate">{selectedThread.factory?.email ?? "—"}</p>
                  </div>
                </div>

                {/* Messages */}
                <div className="flex-1 overflow-y-auto scrollbar-thin p-4 space-y-3 bg-secondary-50/30">
                  {selectedThread.messages.map((msg) => {
                    const isMerchant = msg.sender_type === "merchant";
                    return (
                      <div key={msg.id} className={`flex ${isMerchant ? "justify-end" : "justify-start"}`}>
                        <div
                          className={`max-w-[75%] rounded-2xl px-4 py-2.5 ${
                            isMerchant
                              ? "bg-accent-600 text-white rounded-br-md"
                              : "bg-white border border-secondary-200 text-secondary-900 rounded-bl-md"
                          }`}
                        >
                          {msg.subject && (
                            <p className={`text-xs font-700 mb-1 ${isMerchant ? "text-white/80" : "text-secondary-500"}`}>
                              {msg.subject}
                            </p>
                          )}
                          <p className="text-sm whitespace-pre-wrap break-words">{msg.body}</p>
                          <p className={`text-[11px] mt-1 ${isMerchant ? "text-white/60" : "text-secondary-400"}`}>
                            {formatTime(msg.created_at)}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                  <div ref={messagesEndRef} />
                </div>

                {/* Reply box */}
                <div className="px-4 py-3 border-t border-secondary-100 bg-white">
                  <div className="flex items-end gap-2">
                    <Textarea
                      value={replyBody}
                      onChange={(e) => setReplyBody(e.target.value)}
                      placeholder={t("merchant.reply")}
                      rows={1}
                      className="flex-1 resize-none"
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          sendReply();
                        }
                      }}
                    />
                    <Button
                      size="md"
                      loading={replying}
                      onClick={sendReply}
                      disabled={!replyBody.trim()}
                    >
                      <Send className={`w-4 h-4 ${dir === "rtl" ? "rotate-180" : ""}`} />
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center">
                <EmptyState title={t("merchant.noMessages")} message={t("merchant.messagesSub")} />
              </div>
            )}
          </div>
        </div>
      )}

      {/* New message modal */}
      <Modal
        open={composeOpen}
        title={t("merchant.newMessage")}
        description={t("merchant.messagesSub")}
        onClose={() => setComposeOpen(false)}
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setComposeOpen(false)} disabled={sending}>
              {t("common.cancel")}
            </Button>
            <Button size="sm" loading={sending} onClick={sendMessage} disabled={!form.factoryId || !form.body.trim()}>
              <Send className="w-4 h-4" /> {t("merchant.sendMessage")}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label={t("merchant.messageTo")} required>
            <Select
              value={form.factoryId}
              onChange={(e) => setForm((f) => ({ ...f, factoryId: e.target.value }))}
              options={factoryOptions}
              placeholder={t("merchant.selectFactory")}
            />
          </Field>
          <Field label={t("merchant.messageSubject")}>
            <Input
              value={form.subject}
              onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
              placeholder={t("merchant.messageSubject")}
            />
          </Field>
          <Field label={t("merchant.messageBody")} required>
            <Textarea
              value={form.body}
              onChange={(e) => setForm((f) => ({ ...f, body: e.target.value }))}
              placeholder={t("merchant.messageBody")}
              rows={5}
            />
          </Field>
        </div>
      </Modal>
    </div>
  );
}
