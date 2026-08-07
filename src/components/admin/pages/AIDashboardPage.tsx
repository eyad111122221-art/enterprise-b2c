import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { PageHeader, ErrorState } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import { Sparkles, MessageSquare, Coins, Zap, TrendingUp, Users, Bot } from "lucide-react";
import type { AIProviderRow, AIConversationRow, AIUsageDailyRow } from "@/lib/types";

export default function AIDashboardPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [providers, setProviders] = useState<AIProviderRow[]>([]);
  const [conversations, setConversations] = useState<AIConversationRow[]>([]);
  const [usage, setUsage] = useState<AIUsageDailyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [provRes, convRes, usageRes] = await Promise.all([
      supabase.from("ai_providers").select("*").order("priority", { ascending: true }),
      supabase.from("ai_conversations").select("*").order("created_at", { ascending: false }).limit(10),
      supabase.from("ai_usage_daily").select("*").order("date", { ascending: false }).limit(30),
    ]);

    if (provRes.error) setError(provRes.error.message);
    else setProviders((provRes.data as AIProviderRow[]) ?? []);
    if (!convRes.error) setConversations((convRes.data as AIConversationRow[]) ?? []);
    if (!usageRes.error) setUsage((usageRes.data as AIUsageDailyRow[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  if (!isAdmin) return <ErrorState message="Access denied" />;
  if (error) return <ErrorState message={error} />;

  const activeProvider = providers.find((p) => p.is_active);
  const totalRequests = usage.reduce((s, u) => s + u.request_count, 0);
  const totalTokens = usage.reduce((s, u) => s + u.total_tokens, 0);
  const totalCost = usage.reduce((s, u) => s + Number(u.cost_usd), 0);
  const uniqueUsers = new Set(conversations.map((c) => c.user_id)).size;

  const stats = [
    { label: "Active Provider", value: activeProvider?.display_name ?? "None", icon: Bot, color: "text-primary-600 bg-primary-50" },
    { label: "Total Requests", value: totalRequests.toLocaleString(), icon: Zap, color: "text-accent-600 bg-accent-50" },
    { label: "Total Tokens", value: totalTokens.toLocaleString(), icon: Coins, color: "text-success-600 bg-success-50" },
    { label: "Est. Cost (USD)", value: `$${totalCost.toFixed(4)}`, icon: TrendingUp, color: "text-warning-600 bg-warning-50" },
    { label: "Conversations", value: conversations.length.toString(), icon: MessageSquare, color: "text-secondary-600 bg-secondary-100" },
    { label: "Unique Users", value: uniqueUsers.toString(), icon: Users, color: "text-primary-600 bg-primary-50" },
  ];

  const features = ["assistant", "product_search", "recommendations", "order_assistant", "customer_support", "merchant_assistant", "factory_assistant", "dropshipper_assistant", "admin_assistant", "super_admin_assistant"];

  return (
    <div>
      <PageHeader title="AI Dashboard" description="Overview of AI platform usage, providers, and costs." />

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton h-28 rounded-xl" />
          ))}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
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

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-xl border border-secondary-200 p-5">
              <h3 className="font-semibold text-secondary-900 mb-4 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-primary-500" /> AI Features
              </h3>
              <div className="flex flex-wrap gap-2">
                {features.map((f) => (
                  <Badge key={f} tone="neutral" >
                    {f.replace(/_/g, " ")}
                  </Badge>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-secondary-200 p-5">
              <h3 className="font-semibold text-secondary-900 mb-4">Configured Providers</h3>
              <div className="space-y-3">
                {providers.map((p) => (
                  <div key={p.id} className="flex items-center justify-between">
                    <div>
                      <p className="text-sm font-semibold text-secondary-800">{p.display_name}</p>
                      <p className="text-xs text-secondary-400">{p.model}</p>
                    </div>
                    <Badge tone={p.is_active ? "success" : "neutral"} dot>
                      {p.is_active ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {conversations.length > 0 && (
            <div className="bg-white rounded-xl border border-secondary-200 p-5 mt-5">
              <h3 className="font-semibold text-secondary-900 mb-4">Recent Conversations</h3>
              <div className="space-y-2">
                {conversations.slice(0, 8).map((c) => (
                  <div key={c.id} className="flex items-center justify-between py-2 border-b border-secondary-100 last:border-0">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-secondary-700 truncate">{c.title}</p>
                      <p className="text-xs text-secondary-400">{c.feature.replace(/_/g, " ")} · {c.total_tokens} tokens</p>
                    </div>
                    <span className="text-xs text-secondary-400 shrink-0 ml-3">
                      {new Date(c.created_at).toLocaleDateString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
