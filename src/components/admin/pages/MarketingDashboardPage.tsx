import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { PageHeader, ErrorState, EmptyState } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import { Megaphone, Mail, MessageSquare, Users, Ticket, Gift, Share2, Zap, BarChart3, TrendingUp } from "lucide-react";
import type { MarketingCampaignRow, MarketingCouponRow, MarketingLoyaltyProgramRow, MarketingReferralRow } from "@/lib/types";

export default function MarketingDashboardPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [campaigns, setCampaigns] = useState<MarketingCampaignRow[]>([]);
  const [coupons, setCoupons] = useState<MarketingCouponRow[]>([]);
  const [loyalty, setLoyalty] = useState<MarketingLoyaltyProgramRow[]>([]);
  const [referrals, setReferrals] = useState<MarketingReferralRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const [c, cp, l, r] = await Promise.all([
      supabase.from("marketing_campaigns").select("*").limit(200),
      supabase.from("marketing_coupons").select("*").limit(200),
      supabase.from("marketing_loyalty_programs").select("*").limit(200),
      supabase.from("marketing_referrals").select("*").limit(200),
    ]);
    setCampaigns((c.data as MarketingCampaignRow[]) ?? []);
    setCoupons((cp.data as MarketingCouponRow[]) ?? []);
    setLoyalty((l.data as MarketingLoyaltyProgramRow[]) ?? []);
    setReferrals((r.data as MarketingReferralRow[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  if (!isAdmin) return <ErrorState message="Access denied" />;

  const activeCampaigns = campaigns.filter((c) => c.status === "active").length;
  const totalSent = campaigns.reduce((s, c) => s + c.sent_count, 0);
  const totalOpens = campaigns.reduce((s, c) => s + c.open_count, 0);
  const totalClicks = campaigns.reduce((s, c) => s + c.click_count, 0);
  const totalConversions = campaigns.reduce((s, c) => s + c.conversion_count, 0);
  const totalRevenue = campaigns.reduce((s, c) => s + Number(c.revenue_attributed), 0);
  const totalBudget = campaigns.reduce((s, c) => s + Number(c.budget), 0);
  const totalSpent = campaigns.reduce((s, c) => s + Number(c.spent), 0);
  const openRate = totalSent > 0 ? ((totalOpens / totalSent) * 100).toFixed(1) : "0";
  const clickRate = totalOpens > 0 ? ((totalClicks / totalOpens) * 100).toFixed(1) : "0";
  const conversionRate = totalClicks > 0 ? ((totalConversions / totalClicks) * 100).toFixed(1) : "0";
  const roi = totalSpent > 0 ? (((totalRevenue - totalSpent) / totalSpent) * 100).toFixed(0) : "0";
  const activeCoupons = coupons.filter((c) => c.is_active).length;
  const loyaltyMembers = loyalty.length;
  const pointsIssued = loyalty.reduce((s, l) => s + l.total_earned, 0);
  const convertedReferrals = referrals.filter((r) => r.status === "converted" || r.status === "rewarded").length;

  const stats = [
    { label: "Active Campaigns", value: activeCampaigns, icon: Megaphone, color: "text-primary-600 bg-primary-50" },
    { label: "Total Sent", value: totalSent.toLocaleString(), icon: Mail, color: "text-accent-600 bg-accent-50" },
    { label: "Open Rate", value: `${openRate}%`, icon: TrendingUp, color: "text-success-600 bg-success-50" },
    { label: "Click Rate", value: `${clickRate}%`, icon: BarChart3, color: "text-warning-600 bg-warning-50" },
    { label: "Conversions", value: totalConversions, icon: Zap, color: "text-primary-600 bg-primary-50" },
    { label: "Revenue", value: `EGP ${totalRevenue.toLocaleString()}`, icon: TrendingUp, color: "text-success-600 bg-success-50" },
    { label: "ROI", value: `${roi}%`, icon: BarChart3, color: Number(roi) >= 0 ? "text-success-600 bg-success-50" : "text-error-600 bg-error-50" },
    { label: "Active Coupons", value: activeCoupons, icon: Ticket, color: "text-accent-600 bg-accent-50" },
    { label: "Loyalty Members", value: loyaltyMembers, icon: Gift, color: "text-primary-600 bg-primary-50" },
    { label: "Points Issued", value: pointsIssued.toLocaleString(), icon: Gift, color: "text-warning-600 bg-warning-50" },
    { label: "Converted Referrals", value: convertedReferrals, icon: Share2, color: "text-success-600 bg-success-50" },
    { label: "Budget Used", value: `EGP ${totalSpent.toLocaleString()}`, icon: Users, color: "text-secondary-600 bg-secondary-100" },
  ];

  return (
    <div>
      <PageHeader title="Marketing Dashboard" description="Unified view of campaigns, email/SMS performance, loyalty, referrals, and ROI." />

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 12 }).map((_, i) => <div key={i} className="skeleton h-28 rounded-xl" />)}
        </div>
      ) : campaigns.length === 0 && coupons.length === 0 && loyalty.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No marketing data yet" message="Create campaigns, coupons, and loyalty programs to see analytics here." /></div>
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
            {/* Campaign Funnel */}
            <div className="bg-white rounded-xl border border-secondary-200 p-5">
              <h3 className="font-semibold text-secondary-900 mb-4">Campaign Funnel</h3>
              <div className="space-y-3">
                {[
                  { label: "Sent", value: totalSent, pct: 100, color: "bg-primary-500" },
                  { label: "Opened", value: totalOpens, pct: totalSent > 0 ? (totalOpens / totalSent) * 100 : 0, color: "bg-accent-500" },
                  { label: "Clicked", value: totalClicks, pct: totalSent > 0 ? (totalClicks / totalSent) * 100 : 0, color: "bg-warning-500" },
                  { label: "Converted", value: totalConversions, pct: totalSent > 0 ? (totalConversions / totalSent) * 100 : 0, color: "bg-success-500" },
                ].map((f) => (
                  <div key={f.label}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="font-medium text-secondary-700">{f.label}</span>
                      <span className="text-secondary-400">{f.value.toLocaleString()} ({f.pct.toFixed(1)}%)</span>
                    </div>
                    <div className="h-3 rounded-full bg-secondary-100 overflow-hidden">
                      <div className={`h-full ${f.color} rounded-full transition-all`} style={{ width: `${Math.min(f.pct, 100)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
              <div className="border-t border-secondary-100 mt-4 pt-3 grid grid-cols-3 gap-3 text-center">
                <div><p className="text-xs text-secondary-400">Open Rate</p><p className="text-lg font-bold text-secondary-900">{openRate}%</p></div>
                <div><p className="text-xs text-secondary-400">Click Rate</p><p className="text-lg font-bold text-secondary-900">{clickRate}%</p></div>
                <div><p className="text-xs text-secondary-400">Conv. Rate</p><p className="text-lg font-bold text-secondary-900">{conversionRate}%</p></div>
              </div>
            </div>

            {/* Campaign Status Breakdown */}
            <div className="bg-white rounded-xl border border-secondary-200 p-5">
              <h3 className="font-semibold text-secondary-900 mb-4">Campaign Status</h3>
              {campaigns.length === 0 ? <EmptyState title="No campaigns" /> : (
                <div className="space-y-3">
                  {["draft", "scheduled", "active", "paused", "completed", "cancelled"].map((st) => {
                    const count = campaigns.filter((c) => c.status === st).length;
                    const pct = campaigns.length > 0 ? (count / campaigns.length) * 100 : 0;
                    return (
                      <div key={st}>
                        <div className="flex justify-between text-sm mb-1">
                          <span className="font-medium text-secondary-700 capitalize">{st}</span>
                          <span className="text-secondary-400">{count}</span>
                        </div>
                        <div className="h-2 rounded-full bg-secondary-100 overflow-hidden">
                          <div className="h-full bg-primary-400 rounded-full" style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
              <div className="border-t border-secondary-100 mt-4 pt-3">
                <div className="flex justify-between text-sm">
                  <span className="text-secondary-400">Total Budget</span>
                  <span className="font-bold text-secondary-900">EGP {totalBudget.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-sm mt-1">
                  <span className="text-secondary-400">Total Spent</span>
                  <span className="font-bold text-warning-600">EGP {totalSpent.toLocaleString()}</span>
                </div>
                <div className="flex justify-between text-sm mt-1">
                  <span className="text-secondary-400">Revenue Attributed</span>
                  <span className="font-bold text-success-600">EGP {totalRevenue.toLocaleString()}</span>
                </div>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
