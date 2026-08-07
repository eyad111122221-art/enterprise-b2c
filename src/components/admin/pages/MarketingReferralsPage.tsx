import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { PageHeader, ErrorState, EmptyState, TableSkeleton } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import { Share2, Link2, TrendingUp, Gift } from "lucide-react";
import type { MarketingReferralRow, ReferralStatus } from "@/lib/types";
import { getReferrals } from "@/lib/services/marketingService";

const STATUS_TONE: Record<ReferralStatus, "neutral" | "primary" | "success" | "warning" | "error"> = {
  pending: "neutral", signed_up: "primary", converted: "success", rewarded: "success", expired: "error",
};

export default function MarketingReferralsPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [referrals, setReferrals] = useState<MarketingReferralRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setReferrals(await getReferrals());
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  if (!isAdmin) return <ErrorState message="Access denied" />;

  const totalReferrals = referrals.length;
  const converted = referrals.filter((r) => r.status === "converted" || r.status === "rewarded").length;
  const pending = referrals.filter((r) => r.status === "pending" || r.status === "signed_up").length;
  const conversionRate = totalReferrals > 0 ? ((converted / totalReferrals) * 100).toFixed(1) : "0";

  return (
    <div>
      <PageHeader title="Referral System" description="Referral links, conversion tracking, and reward management." />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <div className="w-10 h-10 rounded-lg bg-primary-50 flex items-center justify-center mb-3"><Share2 className="w-5 h-5 text-primary-600" /></div>
          <p className="text-2xl font-bold text-secondary-900">{totalReferrals}</p>
          <p className="text-xs text-secondary-400 font-medium mt-0.5">Total Referrals</p>
        </div>
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <div className="w-10 h-10 rounded-lg bg-success-50 flex items-center justify-center mb-3"><TrendingUp className="w-5 h-5 text-success-600" /></div>
          <p className="text-2xl font-bold text-secondary-900">{converted}</p>
          <p className="text-xs text-secondary-400 font-medium mt-0.5">Converted</p>
        </div>
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <div className="w-10 h-10 rounded-lg bg-warning-50 flex items-center justify-center mb-3"><Gift className="w-5 h-5 text-warning-600" /></div>
          <p className="text-2xl font-bold text-secondary-900">{conversionRate}%</p>
          <p className="text-xs text-secondary-400 font-medium mt-0.5">Conversion Rate</p>
        </div>
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <div className="w-10 h-10 rounded-lg bg-accent-50 flex items-center justify-center mb-3"><Link2 className="w-5 h-5 text-accent-600" /></div>
          <p className="text-2xl font-bold text-secondary-900">{pending}</p>
          <p className="text-xs text-secondary-400 font-medium mt-0.5">Pending</p>
        </div>
      </div>

      {loading ? <div className="bg-white rounded-xl border border-secondary-200 p-4"><TableSkeleton rows={5} cols={5} /></div> :
       referrals.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No referrals found" /></div> : (
        <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-200 text-left text-xs text-secondary-400 uppercase">
                  <th className="px-4 py-3 font-semibold">Referrer</th>
                  <th className="px-4 py-3 font-semibold">Code</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Referrer Reward</th>
                  <th className="px-4 py-3 font-semibold">Referred Reward</th>
                  <th className="px-4 py-3 font-semibold">Converted</th>
                </tr>
              </thead>
              <tbody>
                {referrals.map((r) => (
                  <tr key={r.id} className="border-b border-secondary-50 last:border-0 hover:bg-secondary-50">
                    <td className="px-4 py-3 font-medium text-secondary-700">{(r as unknown as { referrer?: { full_name?: string; email?: string } }).referrer?.full_name ?? (r as unknown as { referrer?: { email?: string } }).referrer?.email ?? r.referrer_id.slice(0, 8)}</td>
                    <td className="px-4 py-3"><span className="font-mono font-bold text-primary-600">{r.referral_code}</span></td>
                    <td className="px-4 py-3"><Badge tone={STATUS_TONE[r.status]}>{r.status.replace(/_/g, " ")}</Badge></td>
                    <td className="px-4 py-3 text-secondary-600">{r.referrer_reward_type}: {Number(r.referrer_reward_value)}</td>
                    <td className="px-4 py-3 text-secondary-600">{r.referred_reward_type}: {Number(r.referred_reward_value)}</td>
                    <td className="px-4 py-3 text-secondary-400">{r.converted_at ? new Date(r.converted_at).toLocaleDateString() : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
