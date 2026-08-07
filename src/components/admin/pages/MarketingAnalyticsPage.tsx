import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { PageHeader, ErrorState, EmptyState } from "@/components/ui/states";
import { BarChart3, TrendingUp, DollarSign, Users, Zap, Mail, MessageSquare } from "lucide-react";
import type { MarketingCampaignRow } from "@/lib/types";

export default function MarketingAnalyticsPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [campaigns, setCampaigns] = useState<MarketingCampaignRow[]>([]);
  const [emailLogs, setEmailLogs] = useState<{ status: string }[]>([]);
  const [smsLogs, setSMSLogs] = useState<{ status: string }[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const [c, el, sl] = await Promise.all([
      supabase.from("marketing_campaigns").select("*").limit(500),
      supabase.from("marketing_email_logs").select("status").limit(500),
      supabase.from("marketing_sms_logs").select("status").limit(500),
    ]);
    setCampaigns((c.data as MarketingCampaignRow[]) ?? []);
    setEmailLogs((el.data as { status: string }[]) ?? []);
    setSMSLogs((sl.data as { status: string }[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  if (!isAdmin) return <ErrorState message="Access denied" />;

  const totalSent = campaigns.reduce((s, c) => s + c.sent_count, 0);
  const totalOpens = campaigns.reduce((s, c) => s + c.open_count, 0);
  const totalClicks = campaigns.reduce((s, c) => s + c.click_count, 0);
  const totalConversions = campaigns.reduce((s, c) => s + c.conversion_count, 0);
  const totalRevenue = campaigns.reduce((s, c) => s + Number(c.revenue_attributed), 0);
  const totalSpent = campaigns.reduce((s, c) => s + Number(c.spent), 0);
  const totalBudget = campaigns.reduce((s, c) => s + Number(c.budget), 0);

  const openRate = totalSent > 0 ? (totalOpens / totalSent) * 100 : 0;
  const clickRate = totalOpens > 0 ? (totalClicks / totalOpens) * 100 : 0;
  const convRate = totalClicks > 0 ? (totalConversions / totalClicks) * 100 : 0;
  const roi = totalSpent > 0 ? ((totalRevenue - totalSpent) / totalSpent) * 100 : 0;
  const cac = totalConversions > 0 ? totalSpent / totalConversions : 0;

  const emailSent = emailLogs.filter((l) => l.status !== "pending").length;
  const emailOpened = emailLogs.filter((l) => l.status === "opened" || l.status === "clicked").length;
  const emailClicked = emailLogs.filter((l) => l.status === "clicked").length;
  const emailBounced = emailLogs.filter((l) => l.status === "bounced").length;

  const smsSent = smsLogs.filter((l) => l.status !== "pending").length;
  const smsDelivered = smsLogs.filter((l) => l.status === "delivered").length;
  const smsFailed = smsLogs.filter((l) => l.status === "failed").length;

  const stats = [
    { label: "Total Sent", value: totalSent.toLocaleString(), icon: Mail, color: "text-primary-600 bg-primary-50" },
    { label: "Open Rate", value: `${openRate.toFixed(1)}%`, icon: TrendingUp, color: "text-success-600 bg-success-50" },
    { label: "Click Rate", value: `${clickRate.toFixed(1)}%`, icon: BarChart3, color: "text-warning-600 bg-warning-50" },
    { label: "Conversions", value: totalConversions, icon: Zap, color: "text-primary-600 bg-primary-50" },
    { label: "Revenue", value: `EGP ${totalRevenue.toLocaleString()}`, icon: DollarSign, color: "text-success-600 bg-success-50" },
    { label: "ROI", value: `${roi.toFixed(0)}%`, icon: TrendingUp, color: roi >= 0 ? "text-success-600 bg-success-50" : "text-error-600 bg-error-50" },
    { label: "CAC", value: `EGP ${cac.toFixed(0)}`, icon: Users, color: "text-accent-600 bg-accent-50" },
    { label: "Budget Used", value: `${totalSpent > 0 && totalBudget > 0 ? ((totalSpent / totalBudget) * 100).toFixed(0) : 0}%`, icon: DollarSign, color: "text-warning-600 bg-warning-50" },
  ];

  return (
    <div>
      <PageHeader title="Marketing Analytics" description="Campaign performance, funnel analysis, ROI, CAC, and channel breakdown." />

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => <div key={i} className="skeleton h-28 rounded-xl" />)}
        </div>
      ) : campaigns.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No analytics data yet" message="Analytics will appear once you have active campaigns." /></div>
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
            {/* Funnel */}
            <div className="bg-white rounded-xl border border-secondary-200 p-5">
              <h3 className="font-semibold text-secondary-900 mb-4">Conversion Funnel</h3>
              <div className="space-y-4">
                {[
                  { label: "Sent", value: totalSent, color: "bg-primary-500" },
                  { label: "Opened", value: totalOpens, color: "bg-accent-500" },
                  { label: "Clicked", value: totalClicks, color: "bg-warning-500" },
                  { label: "Converted", value: totalConversions, color: "bg-success-500" },
                ].map((f, i) => {
                  const pct = totalSent > 0 ? (f.value / totalSent) * 100 : 0;
                  const stepRate = i > 0 && [
                    { label: "Opened", value: totalOpens },
                    { label: "Clicked", value: totalClicks },
                    { label: "Converted", value: totalConversions },
                  ][i - 1].value > 0 ? (f.value / [
                    { label: "Opened", value: totalOpens },
                    { label: "Clicked", value: totalClicks },
                    { label: "Converted", value: totalConversions },
                  ][i - 1].value) * 100 : 0;
                  return (
                    <div key={f.label}>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="font-medium text-secondary-700">{f.label}</span>
                        <span className="text-secondary-400">{f.value.toLocaleString()} ({pct.toFixed(1)}%)</span>
                      </div>
                      <div className="h-3 rounded-full bg-secondary-100 overflow-hidden">
                        <div className={`h-full ${f.color} rounded-full transition-all`} style={{ width: `${Math.min(pct, 100)}%` }} />
                      </div>
                      {i > 0 && <p className="text-xs text-secondary-300 mt-0.5">Step rate: {stepRate.toFixed(1)}%</p>}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Channel Performance */}
            <div className="bg-white rounded-xl border border-secondary-200 p-5">
              <h3 className="font-semibold text-secondary-900 mb-4">Channel Performance</h3>
              <div className="space-y-4">
                <div>
                  <div className="flex items-center gap-2 mb-2"><Mail className="w-4 h-4 text-primary-500" /><span className="text-sm font-medium text-secondary-700">Email</span></div>
                  <div className="grid grid-cols-4 gap-2 text-center text-xs">
                    <div className="bg-secondary-50 rounded-lg p-2"><p className="font-bold text-secondary-900">{emailSent}</p><p className="text-secondary-400">Sent</p></div>
                    <div className="bg-success-50 rounded-lg p-2"><p className="font-bold text-success-600">{emailOpened}</p><p className="text-secondary-400">Opened</p></div>
                    <div className="bg-warning-50 rounded-lg p-2"><p className="font-bold text-warning-600">{emailClicked}</p><p className="text-secondary-400">Clicked</p></div>
                    <div className="bg-error-50 rounded-lg p-2"><p className="font-bold text-error-600">{emailBounced}</p><p className="text-secondary-400">Bounced</p></div>
                  </div>
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-2"><MessageSquare className="w-4 h-4 text-accent-500" /><span className="text-sm font-medium text-secondary-700">SMS</span></div>
                  <div className="grid grid-cols-3 gap-2 text-center text-xs">
                    <div className="bg-secondary-50 rounded-lg p-2"><p className="font-bold text-secondary-900">{smsSent}</p><p className="text-secondary-400">Sent</p></div>
                    <div className="bg-success-50 rounded-lg p-2"><p className="font-bold text-success-600">{smsDelivered}</p><p className="text-secondary-400">Delivered</p></div>
                    <div className="bg-error-50 rounded-lg p-2"><p className="font-bold text-error-600">{smsFailed}</p><p className="text-secondary-400">Failed</p></div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Campaign ROI Table */}
          <div className="bg-white rounded-xl border border-secondary-200 p-5 mt-5">
            <h3 className="font-semibold text-secondary-900 mb-4">Campaign ROI</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-secondary-200 text-left text-xs text-secondary-400 uppercase">
                    <th className="px-4 py-3 font-semibold">Campaign</th>
                    <th className="px-4 py-3 font-semibold">Spent</th>
                    <th className="px-4 py-3 font-semibold">Revenue</th>
                    <th className="px-4 py-3 font-semibold">ROI</th>
                    <th className="px-4 py-3 font-semibold">Conversions</th>
                    <th className="px-4 py-3 font-semibold">CAC</th>
                  </tr>
                </thead>
                <tbody>
                  {campaigns.filter((c) => Number(c.spent) > 0 || Number(c.revenue_attributed) > 0).slice(0, 20).map((c) => {
                    const cRoi = Number(c.spent) > 0 ? ((Number(c.revenue_attributed) - Number(c.spent)) / Number(c.spent)) * 100 : 0;
                    const cCac = c.conversion_count > 0 ? Number(c.spent) / c.conversion_count : 0;
                    return (
                      <tr key={c.id} className="border-b border-secondary-50 last:border-0">
                        <td className="px-4 py-3 font-medium text-secondary-700 truncate max-w-[200px]">{c.name}</td>
                        <td className="px-4 py-3 text-warning-600">EGP {Number(c.spent).toLocaleString()}</td>
                        <td className="px-4 py-3 text-success-600">EGP {Number(c.revenue_attributed).toLocaleString()}</td>
                        <td className="px-4 py-3 font-bold {cRoi >= 0 ? 'text-success-600' : 'text-error-600'}">{cRoi.toFixed(0)}%</td>
                        <td className="px-4 py-3">{c.conversion_count}</td>
                        <td className="px-4 py-3 text-secondary-400">EGP {cCac.toFixed(0)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
