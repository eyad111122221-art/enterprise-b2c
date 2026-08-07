import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { PageHeader, ErrorState, EmptyState } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import { Coins, Zap, TrendingUp, BarChart3 } from "lucide-react";
import type { AIUsageDailyRow } from "@/lib/types";

export default function AIAnalyticsPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [usage, setUsage] = useState<AIUsageDailyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from("ai_usage_daily")
      .select("*")
      .order("date", { ascending: false })
      .limit(30);
    if (err) setError(err.message);
    else setUsage((data as AIUsageDailyRow[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  if (!isAdmin) return <ErrorState message="Access denied" />;
  if (error) return <ErrorState message={error} />;

  const totalRequests = usage.reduce((s, u) => s + u.request_count, 0);
  const totalPromptTokens = usage.reduce((s, u) => s + u.prompt_tokens, 0);
  const totalCompletionTokens = usage.reduce((s, u) => s + u.completion_tokens, 0);
  const totalTokens = usage.reduce((s, u) => s + u.total_tokens, 0);
  const totalCost = usage.reduce((s, u) => s + Number(u.cost_usd), 0);

  const byFeature = usage.reduce<Record<string, { requests: number; tokens: number; cost: number }>>((acc, u) => {
    if (!acc[u.feature]) acc[u.feature] = { requests: 0, tokens: 0, cost: 0 };
    acc[u.feature].requests += u.request_count;
    acc[u.feature].tokens += u.total_tokens;
    acc[u.feature].cost += Number(u.cost_usd);
    return acc;
  }, {});

  const byProvider = usage.reduce<Record<string, { requests: number; tokens: number; cost: number }>>((acc, u) => {
    if (!acc[u.provider_type]) acc[u.provider_type] = { requests: 0, tokens: 0, cost: 0 };
    acc[u.provider_type].requests += u.request_count;
    acc[u.provider_type].tokens += u.total_tokens;
    acc[u.provider_type].cost += Number(u.cost_usd);
    return acc;
  }, {});

  const stats = [
    { label: "Total Requests", value: totalRequests.toLocaleString(), icon: Zap, color: "text-accent-600 bg-accent-50" },
    { label: "Prompt Tokens", value: totalPromptTokens.toLocaleString(), icon: Coins, color: "text-primary-600 bg-primary-50" },
    { label: "Completion Tokens", value: totalCompletionTokens.toLocaleString(), icon: TrendingUp, color: "text-success-600 bg-success-50" },
    { label: "Total Cost (USD)", value: `$${totalCost.toFixed(4)}`, icon: BarChart3, color: "text-warning-600 bg-warning-50" },
  ];

  return (
    <div>
      <PageHeader title="AI Usage Analytics" description="Token usage and cost breakdowns by feature and provider." />

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-28 rounded-xl" />)}
        </div>
      ) : usage.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200">
          <EmptyState title="No usage data yet" message="Analytics will appear once users start using AI features." />
        </div>
      ) : (
        <>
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

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white rounded-xl border border-secondary-200 p-5">
              <h3 className="font-semibold text-secondary-900 mb-4">Usage by Feature</h3>
              <div className="space-y-3">
                {Object.entries(byFeature).map(([feature, data]) => (
                  <div key={feature}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="font-medium text-secondary-700 capitalize">{feature.replace(/_/g, " ")}</span>
                      <span className="text-secondary-400">{data.requests} req · {data.tokens.toLocaleString()} tokens</span>
                    </div>
                    <div className="h-2 rounded-full bg-secondary-100 overflow-hidden">
                      <div className="h-full bg-primary-500 rounded-full" style={{ width: `${totalRequests > 0 ? (data.requests / totalRequests) * 100 : 0}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-xl border border-secondary-200 p-5">
              <h3 className="font-semibold text-secondary-900 mb-4">Usage by Provider</h3>
              <div className="space-y-3">
                {Object.entries(byProvider).map(([provider, data]) => (
                  <div key={provider}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="font-medium text-secondary-700 capitalize">{provider}</span>
                      <span className="text-secondary-400">{data.requests} req · ${data.cost.toFixed(4)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-secondary-100 overflow-hidden">
                      <div className="h-full bg-accent-500 rounded-full" style={{ width: `${totalRequests > 0 ? (data.requests / totalRequests) * 100 : 0}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-secondary-200 p-5 mt-5">
            <h3 className="font-semibold text-secondary-900 mb-4">Daily Breakdown</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-secondary-200 text-left text-xs text-secondary-400 uppercase">
                    <th className="pb-2 font-semibold">Date</th>
                    <th className="pb-2 font-semibold">Provider</th>
                    <th className="pb-2 font-semibold">Feature</th>
                    <th className="pb-2 font-semibold text-right">Requests</th>
                    <th className="pb-2 font-semibold text-right">Tokens</th>
                    <th className="pb-2 font-semibold text-right">Cost</th>
                  </tr>
                </thead>
                <tbody>
                  {usage.slice(0, 15).map((u) => (
                    <tr key={u.id} className="border-b border-secondary-50 last:border-0">
                      <td className="py-2.5 text-secondary-600">{new Date(u.date).toLocaleDateString()}</td>
                      <td className="py-2.5"><Badge tone="neutral">{u.provider_type}</Badge></td>
                      <td className="py-2.5 text-secondary-600 capitalize">{u.feature.replace(/_/g, " ")}</td>
                      <td className="py-2.5 text-right text-secondary-600">{u.request_count}</td>
                      <td className="py-2.5 text-right text-secondary-600">{u.total_tokens.toLocaleString()}</td>
                      <td className="py-2.5 text-right text-secondary-600">${Number(u.cost_usd).toFixed(4)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
