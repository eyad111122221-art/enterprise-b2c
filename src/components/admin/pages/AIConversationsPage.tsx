import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { PageHeader, ErrorState, EmptyState, TableSkeleton } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { MessagesSquare, Trash2, Eye } from "lucide-react";
import type { AIConversationRow, AIMessageRow } from "@/lib/types";

export default function AIConversationsPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [conversations, setConversations] = useState<AIConversationRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [viewTarget, setViewTarget] = useState<AIConversationRow | null>(null);
  const [messages, setMessages] = useState<AIMessageRow[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from("ai_conversations")
      .select("*")
      .order("updated_at", { ascending: false })
      .limit(100);
    if (err) setError(err.message);
    else setConversations((data as AIConversationRow[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  const viewMessages = async (conv: AIConversationRow) => {
    setViewTarget(conv);
    setLoadingMessages(true);
    const { data } = await supabase
      .from("ai_messages")
      .select("*")
      .eq("conversation_id", conv.id)
      .order("created_at", { ascending: true });
    setMessages((data as AIMessageRow[]) ?? []);
    setLoadingMessages(false);
  };

  const deleteConv = async (conv: AIConversationRow) => {
    await supabase.from("ai_conversations").delete().eq("id", conv.id);
    notify("Conversation deleted", "success");
    void load();
  };

  if (!isAdmin) return <ErrorState message="Access denied" />;
  if (error) return <ErrorState message={error} />;

  return (
    <div>
      <PageHeader title="AI Conversations" description="Browse and audit all AI conversations across the platform." />

      {loading ? (
        <div className="bg-white rounded-xl border border-secondary-200 p-4"><TableSkeleton rows={8} cols={4} /></div>
      ) : conversations.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200">
          <EmptyState title="No conversations yet" message="AI conversations will appear here when users start chatting." />
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-200 text-left text-xs text-secondary-400 uppercase">
                  <th className="px-4 py-3 font-semibold">Title</th>
                  <th className="px-4 py-3 font-semibold">Feature</th>
                  <th className="px-4 py-3 font-semibold">Provider</th>
                  <th className="px-4 py-3 font-semibold text-right">Tokens</th>
                  <th className="px-4 py-3 font-semibold text-right">Cost</th>
                  <th className="px-4 py-3 font-semibold">Date</th>
                  <th className="px-4 py-3 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {conversations.map((c) => (
                  <tr key={c.id} className="border-b border-secondary-50 last:border-0 hover:bg-secondary-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <MessagesSquare className="w-4 h-4 text-secondary-400 shrink-0" />
                        <span className="font-medium text-secondary-700 truncate max-w-[200px]">{c.title}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3"><Badge tone="neutral">{c.feature.replace(/_/g, " ")}</Badge></td>
                    <td className="px-4 py-3"><Badge tone="accent">{c.provider_type}</Badge></td>
                    <td className="px-4 py-3 text-right text-secondary-600">{c.total_tokens.toLocaleString()}</td>
                    <td className="px-4 py-3 text-right text-secondary-600">${Number(c.estimated_cost_usd).toFixed(4)}</td>
                    <td className="px-4 py-3 text-secondary-400 text-xs">{new Date(c.updated_at).toLocaleDateString()}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button variant="ghost" size="sm" onClick={() => viewMessages(c)}><Eye className="w-3.5 h-3.5" /></Button>
                        <Button variant="ghost" size="sm" onClick={() => deleteConv(c)}><Trash2 className="w-3.5 h-3.5 text-error-500" /></Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal
        open={!!viewTarget}
        title={viewTarget?.title ?? "Conversation"}
        onClose={() => setViewTarget(null)}
        size="lg"
        footer={<Button variant="outline" onClick={() => setViewTarget(null)}>Close</Button>}
      >
        {loadingMessages ? (
          <p className="text-sm text-secondary-400">Loading messages…</p>
        ) : messages.length === 0 ? (
          <p className="text-sm text-secondary-400">No messages in this conversation.</p>
        ) : (
          <div className="space-y-3 max-h-[500px] overflow-y-auto">
            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.role === "user" ? "justify-end" : "justify-start"}`}>
                <div className={`max-w-[80%] rounded-lg p-3 text-sm ${
                  m.role === "user"
                    ? "bg-primary-50 text-secondary-800"
                    : m.role === "system"
                    ? "bg-warning-50 text-secondary-700 font-mono text-xs"
                    : "bg-secondary-100 text-secondary-800"
                }`}>
                  <p className="text-xs font-semibold text-secondary-400 mb-1 uppercase">{m.role}</p>
                  <p className="whitespace-pre-wrap">{m.content}</p>
                  {m.total_tokens > 0 && (
                    <p className="text-[10px] text-secondary-400 mt-1.5">{m.total_tokens} tokens · {m.model}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}

function notify(msg: string, type: "success" | "error") {
  void msg;
  void type;
}
