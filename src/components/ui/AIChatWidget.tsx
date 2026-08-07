import { useState, useRef, useEffect, useCallback } from "react";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { Send, X, Sparkles, MessageSquare } from "lucide-react";
import { createConversation, sendMessage, getMessages, type SendMessageOpts } from "@/lib/ai/aiService";
import type { AIFeature, AIMessageRow } from "@/lib/types";

interface AIChatWidgetProps {
  feature?: AIFeature;
  title?: string;
}

export default function AIChatWidget({ feature = "assistant", title }: AIChatWidgetProps) {
  const { profile } = useAuth();
  const { t, lang } = useLang();
  const effectiveProfile = profile;
  const [open, setOpen] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AIMessageRow[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  const featureLabel = title ?? t(`ai.feature.${feature}`) ?? feature.replace(/_/g, " ");
  const userRole = effectiveProfile?.role ?? effectiveProfile?.account_type ?? "user";
  const userId = effectiveProfile?.id ?? null;

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const startConversation = useCallback(async () => {
    if (!userId) { setError("Please sign in to use the AI assistant."); return; }
    try {
      const conv = await createConversation({ feature, title: featureLabel }, userId);
      setConversationId(conv.id);
    } catch (err) {
      setError((err as Error).message);
    }
  }, [feature, featureLabel, userId]);

  const loadMessages = useCallback(async (convId: string) => {
    const msgs = await getMessages(convId);
    setMessages(msgs);
  }, []);

  const handleOpen = async () => {
    setOpen(true);
    if (!conversationId) {
      await startConversation();
    } else {
      await loadMessages(conversationId);
    }
  };

  const handleSend = async () => {
    if (!input.trim() || sending || !conversationId || !userId) return;
    const userText = input.trim();
    setInput("");
    setSending(true);
    setError(null);

    setMessages((prev) => [
      ...prev,
      { id: "temp-user", conversation_id: conversationId, role: "user", content: userText, prompt_tokens: 0, completion_tokens: 0, total_tokens: 0, cost_usd: 0, model: null, created_at: new Date().toISOString() },
    ]);

    try {
      const opts: SendMessageOpts = {
        conversationId,
        content: userText,
        feature,
        userRole,
        userId,
        lang,
      };
      const res = await sendMessage(opts);
      setMessages((prev) => [
        ...prev.filter((m) => m.id !== "temp-user"),
        { id: "temp-user-2", conversation_id: conversationId, role: "user", content: userText, prompt_tokens: 0, completion_tokens: 0, total_tokens: 0, cost_usd: 0, model: null, created_at: new Date().toISOString() },
        res.messageRow,
      ]);
    } catch (err) {
      setMessages((prev) => prev.filter((m) => m.id !== "temp-user"));
      setError((err as Error).message);
    } finally {
      setSending(false);
    }
  };

  if (!effectiveProfile) return null;

  return (
    <>
      {/* Floating button */}
      <button
        onClick={handleOpen}
        className="fixed bottom-5 right-5 z-50 w-14 h-14 rounded-full bg-gradient-to-br from-primary-500 to-primary-700 text-white shadow-elev flex items-center justify-center hover:scale-105 transition-all"
        aria-label="AI Assistant"
      >
        <Sparkles className="w-6 h-6" />
      </button>

      {/* Chat panel */}
      {open && (
        <>
          <div className="fixed inset-0 z-50 lg:hidden" onClick={() => setOpen(false)} />
          <div className={`fixed bottom-0 z-50 w-full sm:w-[400px] bg-white rounded-t-2xl sm:rounded-2xl shadow-elev border border-secondary-200 flex flex-col ${lang === "ar" ? "left-0" : "right-0"} bottom-0 max-h-[600px] sm:bottom-5`} style={{ [lang === "ar" ? "left" : "right"]: "0" }}>
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-secondary-200 bg-gradient-to-r from-primary-50 to-accent-50 rounded-t-2xl">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center">
                  <MessageSquare className="w-4 h-4 text-white" />
                </div>
                <div>
                  <p className="text-sm font-bold text-secondary-900">{featureLabel}</p>
                  <p className="text-[10px] text-secondary-400">AI Assistant</p>
                </div>
              </div>
              <button onClick={() => setOpen(false)} className="p-1.5 rounded-lg hover:bg-white/60 transition-colors">
                <X className="w-4 h-4 text-secondary-500" />
              </button>
            </div>

            {/* Messages */}
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[300px] max-h-[400px]" dir={lang === "ar" ? "rtl" : "ltr"}>
              {messages.length === 0 && !error && (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <Sparkles className="w-8 h-8 text-primary-300 mb-2" />
                  <p className="text-sm text-secondary-400">{t("ai.welcome")}</p>
                  <p className="text-xs text-secondary-300 mt-1">{t("ai.welcomeSub")}</p>
                </div>
              )}
              {messages.map((m) => (
                <div key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                  <div className={`max-w-[85%] rounded-lg px-3 py-2 text-sm ${
                    m.role === "user"
                      ? "bg-primary-600 text-white"
                      : "bg-secondary-100 text-secondary-800"
                  }`}>
                    <p className="whitespace-pre-wrap">{m.content}</p>
                  </div>
                </div>
              ))}
              {sending && (
                <div className="flex justify-start">
                  <div className="bg-secondary-100 rounded-lg px-3 py-2">
                    <div className="flex gap-1">
                      <span className="w-2 h-2 rounded-full bg-secondary-400 animate-bounce" style={{ animationDelay: "0ms" }} />
                      <span className="w-2 h-2 rounded-full bg-secondary-400 animate-bounce" style={{ animationDelay: "150ms" }} />
                      <span className="w-2 h-2 rounded-full bg-secondary-400 animate-bounce" style={{ animationDelay: "300ms" }} />
                    </div>
                  </div>
                </div>
              )}
              {error && (
                <div className="bg-error-50 text-error-600 rounded-lg px-3 py-2 text-sm text-center">
                  {error}
                </div>
              )}
            </div>

            {/* Input */}
            <div className="border-t border-secondary-200 p-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleSend()}
                  placeholder={t("ai.inputPlaceholder") ?? "Type your message…"}
                  disabled={sending}
                  className="flex-1 px-3 py-2 rounded-lg border border-secondary-200 text-sm focus:outline-none focus:ring-2 focus:ring-primary-500/30 focus:border-primary-400"
                  dir={lang === "ar" ? "rtl" : "ltr"}
                />
                <button
                  onClick={handleSend}
                  disabled={sending || !input.trim()}
                  className="w-10 h-10 rounded-lg bg-primary-600 text-white flex items-center justify-center disabled:opacity-40 hover:bg-primary-700 transition-colors shrink-0"
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </>
      )}
    </>
  );
}
