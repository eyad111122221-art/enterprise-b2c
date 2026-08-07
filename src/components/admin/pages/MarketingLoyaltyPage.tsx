import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { PageHeader, ErrorState, EmptyState, TableSkeleton } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import { Gift, Award, Coins } from "lucide-react";
import type { MarketingLoyaltyProgramRow, MarketingLoyaltyRewardRow, MarketingLoyaltyTxnRow, LoyaltyLevel } from "@/lib/types";
import { getLoyaltyPrograms, getLoyaltyRewards, getLoyaltyTransactions } from "@/lib/services/marketingService";

const LEVEL_TONE: Record<LoyaltyLevel, "neutral" | "primary" | "warning" | "success" | "accent"> = {
  bronze: "neutral", silver: "neutral", gold: "warning", platinum: "primary", diamond: "accent",
};

const LEVEL_ORDER: LoyaltyLevel[] = ["bronze", "silver", "gold", "platinum", "diamond"];

export default function MarketingLoyaltyPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [programs, setPrograms] = useState<MarketingLoyaltyProgramRow[]>([]);
  const [rewards, setRewards] = useState<MarketingLoyaltyRewardRow[]>([]);
  const [transactions, setTransactions] = useState<MarketingLoyaltyTxnRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"members" | "rewards" | "transactions">("members");

  const load = useCallback(async () => {
    setLoading(true);
    const [p, r, t] = await Promise.all([getLoyaltyPrograms(), getLoyaltyRewards(), getLoyaltyTransactions()]);
    setPrograms(p); setRewards(r); setTransactions(t);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  if (!isAdmin) return <ErrorState message="Access denied" />;

  const totalPoints = programs.reduce((s, p) => s + p.points, 0);
  const totalEarned = programs.reduce((s, p) => s + p.total_earned, 0);
  const totalRedeemed = programs.reduce((s, p) => s + p.total_redeemed, 0);
  const levelCounts = LEVEL_ORDER.map((lvl) => ({ level: lvl, count: programs.filter((p) => p.level === lvl).length }));

  return (
    <div>
      <PageHeader title="Loyalty Program" description="Points, levels, rewards, redemption, and expiration tracking." />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <div className="w-10 h-10 rounded-lg bg-primary-50 flex items-center justify-center mb-3"><Gift className="w-5 h-5 text-primary-600" /></div>
          <p className="text-2xl font-bold text-secondary-900">{programs.length}</p>
          <p className="text-xs text-secondary-400 font-medium mt-0.5">Members</p>
        </div>
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <div className="w-10 h-10 rounded-lg bg-success-50 flex items-center justify-center mb-3"><Coins className="w-5 h-5 text-success-600" /></div>
          <p className="text-2xl font-bold text-secondary-900">{totalPoints.toLocaleString()}</p>
          <p className="text-xs text-secondary-400 font-medium mt-0.5">Active Points</p>
        </div>
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <div className="w-10 h-10 rounded-lg bg-warning-50 flex items-center justify-center mb-3"><Award className="w-5 h-5 text-warning-600" /></div>
          <p className="text-2xl font-bold text-secondary-900">{totalEarned.toLocaleString()}</p>
          <p className="text-xs text-secondary-400 font-medium mt-0.5">Total Earned</p>
        </div>
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <div className="w-10 h-10 rounded-lg bg-accent-50 flex items-center justify-center mb-3"><Coins className="w-5 h-5 text-accent-600" /></div>
          <p className="text-2xl font-bold text-secondary-900">{totalRedeemed.toLocaleString()}</p>
          <p className="text-xs text-secondary-400 font-medium mt-0.5">Total Redeemed</p>
        </div>
      </div>

      {/* Level distribution */}
      <div className="bg-white rounded-xl border border-secondary-200 p-5 mb-5">
        <h3 className="font-semibold text-secondary-900 mb-4">Level Distribution</h3>
        <div className="grid grid-cols-5 gap-4">
          {levelCounts.map((l) => (
            <div key={l.level} className="text-center">
              <div className="flex justify-center mb-2"><Badge tone={LEVEL_TONE[l.level]}>{l.level}</Badge></div>
              <p className="text-2xl font-bold text-secondary-900">{l.count}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="flex gap-2 mb-4">
        <button onClick={() => setTab("members")} className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === "members" ? "bg-primary-600 text-white" : "bg-white border border-secondary-200 text-secondary-600"}`}>Members</button>
        <button onClick={() => setTab("rewards")} className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === "rewards" ? "bg-primary-600 text-white" : "bg-white border border-secondary-200 text-secondary-600"}`}>Rewards</button>
        <button onClick={() => setTab("transactions")} className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === "transactions" ? "bg-primary-600 text-white" : "bg-white border border-secondary-200 text-secondary-600"}`}>Transactions</button>
      </div>

      {loading ? <div className="bg-white rounded-xl border border-secondary-200 p-4"><TableSkeleton rows={5} cols={4} /></div> : (
        <>
          {tab === "members" && (programs.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No loyalty members" /></div> : (
            <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-secondary-200 text-left text-xs text-secondary-400 uppercase">
                      <th className="px-4 py-3 font-semibold">Member</th>
                      <th className="px-4 py-3 font-semibold">Level</th>
                      <th className="px-4 py-3 font-semibold">Points</th>
                      <th className="px-4 py-3 font-semibold">Earned</th>
                      <th className="px-4 py-3 font-semibold">Redeemed</th>
                    </tr>
                  </thead>
                  <tbody>
                    {programs.map((p) => (
                      <tr key={p.id} className="border-b border-secondary-50 last:border-0 hover:bg-secondary-50">
                        <td className="px-4 py-3 font-medium text-secondary-700">{(p as unknown as { user?: { full_name?: string; email?: string } }).user?.full_name ?? (p as unknown as { user?: { email?: string } }).user?.email ?? p.user_id.slice(0, 8)}</td>
                        <td className="px-4 py-3"><Badge tone={LEVEL_TONE[p.level]}>{p.level}</Badge></td>
                        <td className="px-4 py-3 font-bold text-primary-600">{p.points.toLocaleString()}</td>
                        <td className="px-4 py-3 text-success-600">{p.total_earned.toLocaleString()}</td>
                        <td className="px-4 py-3 text-warning-600">{p.total_redeemed.toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}

          {tab === "rewards" && (rewards.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No rewards found" /></div> : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {rewards.map((r) => (
                <div key={r.id} className="bg-white rounded-xl border border-secondary-200 p-5">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-lg bg-primary-50 flex items-center justify-center shrink-0"><Gift className="w-5 h-5 text-primary-600" /></div>
                    <div>
                      <p className="font-semibold text-secondary-900">{r.name}</p>
                      {r.name_ar && <p className="text-xs text-secondary-400">{r.name_ar}</p>}
                    </div>
                  </div>
                  {r.description && <p className="text-sm text-secondary-500 mt-2">{r.description}</p>}
                  <div className="mt-3 flex items-center justify-between">
                    <Badge tone="primary">{r.points_required} pts</Badge>
                    <Badge tone="accent">{r.reward_type.replace(/_/g, " ")}</Badge>
                  </div>
                </div>
              ))}
            </div>
          ))}

          {tab === "transactions" && (transactions.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No transactions" /></div> : (
            <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-secondary-200 text-left text-xs text-secondary-400 uppercase">
                      <th className="px-4 py-3 font-semibold">Type</th>
                      <th className="px-4 py-3 font-semibold">Points</th>
                      <th className="px-4 py-3 font-semibold">Reference</th>
                      <th className="px-4 py-3 font-semibold">Expires</th>
                      <th className="px-4 py-3 font-semibold">Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.slice(0, 50).map((t) => (
                      <tr key={t.id} className="border-b border-secondary-50 last:border-0 hover:bg-secondary-50">
                        <td className="px-4 py-3"><Badge tone={t.transaction_type === "earn" ? "success" : t.transaction_type === "redeem" ? "warning" : t.transaction_type === "expire" ? "error" : "neutral"}>{t.transaction_type}</Badge></td>
                        <td className="px-4 py-3 font-semibold">{t.points > 0 ? "+" : ""}{t.points}</td>
                        <td className="px-4 py-3 text-secondary-400">{t.reference_type ?? "—"}</td>
                        <td className="px-4 py-3 text-secondary-400">{t.expires_at ? new Date(t.expires_at).toLocaleDateString() : "—"}</td>
                        <td className="px-4 py-3 text-secondary-400">{new Date(t.created_at).toLocaleString()}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </>
      )}
    </div>
  );
}
