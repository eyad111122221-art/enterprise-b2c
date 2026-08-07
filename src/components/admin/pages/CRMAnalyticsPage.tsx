import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { PageHeader, ErrorState, EmptyState } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import { TrendingUp, Users, Target, DollarSign, Activity, Gauge } from "lucide-react";
import type { CRMLeadRow, CRMPipelineDealRow, CRMPipelineStageRow, CRMTicketRow, CRMCompanyRow } from "@/lib/types";

export default function CRMAnalyticsPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [leads, setLeads] = useState<CRMLeadRow[]>([]);
  const [deals, setDeals] = useState<CRMPipelineDealRow[]>([]);
  const [stages, setStages] = useState<CRMPipelineStageRow[]>([]);
  const [tickets, setTickets] = useState<CRMTicketRow[]>([]);
  const [companies, setCompanies] = useState<CRMCompanyRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const [leadsRes, dealsRes, stagesRes, ticketsRes, companiesRes] = await Promise.all([
      supabase.from("crm_leads").select("*").limit(500),
      supabase.from("crm_pipeline_deals").select("*").eq("is_archived", false).limit(500),
      supabase.from("crm_pipeline_stages").select("*").order("sort_order"),
      supabase.from("crm_tickets").select("*").limit(500),
      supabase.from("crm_companies").select("*").limit(500),
    ]);
    setLeads((leadsRes.data as CRMLeadRow[]) ?? []);
    setDeals((dealsRes.data as CRMPipelineDealRow[]) ?? []);
    setStages((stagesRes.data as CRMPipelineStageRow[]) ?? []);
    setTickets((ticketsRes.data as CRMTicketRow[]) ?? []);
    setCompanies((companiesRes.data as CRMCompanyRow[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  if (!isAdmin) return <ErrorState message="Access denied" />;

  // Lead conversion funnel
  const funnel = ["new", "qualified", "proposal", "negotiation", "won"].map((st) => ({
    stage: st, count: leads.filter((l) => l.status === st || (st === "won" && l.status === "converted")).length,
  }));
  const conversionRate = leads.length > 0 ? ((leads.filter((l) => l.status === "won" || l.status === "converted").length / leads.length) * 100).toFixed(1) : "0";

  // Revenue analytics
  const totalPipeline = deals.reduce((s, d) => s + Number(d.value), 0);
  const weightedForecast = deals.reduce((s, d) => s + Number(d.value) * (d.probability / 100), 0);
  const wonValue = deals.filter((d) => stages.find((s) => s.id === d.stage_id)?.is_won).reduce((s, d) => s + Number(d.value), 0);

  // Ticket SLA
  const resolvedTickets = tickets.filter((t) => t.status === "resolved" || t.status === "closed").length;
  const slaBreached = tickets.filter((t) => t.sla_due_at && new Date(t.sla_due_at) < new Date() && t.status !== "resolved" && t.status !== "closed").length;
  const resolutionRate = tickets.length > 0 ? ((resolvedTickets / tickets.length) * 100).toFixed(0) : "0";

  // Company breakdown
  const byType = TYPES_MAP.map(([key, label]) => ({
    type: label, count: companies.filter((c) => c.company_type === key).length,
  }));

  const stats = [
    { label: "Conversion Rate", value: `${conversionRate}%`, icon: Target, color: "text-success-600 bg-success-50" },
    { label: "Pipeline Value", value: `EGP ${totalPipeline.toLocaleString()}`, icon: DollarSign, color: "text-primary-600 bg-primary-50" },
    { label: "Weighted Forecast", value: `EGP ${Math.round(weightedForecast).toLocaleString()}`, icon: TrendingUp, color: "text-accent-600 bg-accent-50" },
    { label: "Won Revenue", value: `EGP ${wonValue.toLocaleString()}`, icon: DollarSign, color: "text-success-600 bg-success-50" },
    { label: "Ticket Resolution", value: `${resolutionRate}%`, icon: Gauge, color: "text-warning-600 bg-warning-50" },
    { label: "Total Companies", value: companies.length.toString(), icon: Users, color: "text-secondary-600 bg-secondary-100" },
  ];

  return (
    <div>
      <PageHeader title="CRM Analytics" description="Lead conversion, sales funnel, revenue forecast, and SLA performance." />

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-28 rounded-xl" />)}
        </div>
      ) : leads.length === 0 && deals.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200">
          <EmptyState title="No CRM data yet" message="Analytics will appear once you have leads and deals." />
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
            {/* Sales Funnel */}
            <div className="bg-white rounded-xl border border-secondary-200 p-5">
              <h3 className="font-semibold text-secondary-900 mb-4 flex items-center gap-2">
                <Activity className="w-4 h-4 text-primary-500" /> Sales Funnel
              </h3>
              <div className="space-y-3">
                {funnel.map((f, i) => {
                  const maxCount = funnel[0]?.count || 1;
                  const pct = (f.count / maxCount) * 100;
                  return (
                    <div key={f.stage}>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="font-medium text-secondary-700 capitalize">{f.stage}</span>
                        <span className="text-secondary-400">{f.count}</span>
                      </div>
                      <div className="h-6 rounded-lg bg-secondary-100 overflow-hidden">
                        <div className="h-full bg-gradient-to-r from-primary-400 to-primary-600 rounded-lg flex items-center px-2 text-xs text-white font-medium"
                          style={{ width: `${Math.max(pct, 5)}%` }}>
                          {f.count > 0 && f.count}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Company Breakdown */}
            <div className="bg-white rounded-xl border border-secondary-200 p-5">
              <h3 className="font-semibold text-secondary-900 mb-4">Companies by Type</h3>
              <div className="space-y-3">
                {byType.map((t) => (
                  <div key={t.type}>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="font-medium text-secondary-700 capitalize">{t.type}</span>
                      <span className="text-secondary-400">{t.count}</span>
                    </div>
                    <div className="h-2 rounded-full bg-secondary-100 overflow-hidden">
                      <div className="h-full bg-accent-500 rounded-full"
                        style={{ width: `${companies.length > 0 ? (t.count / companies.length) * 100 : 0}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* SLA Dashboard */}
          <div className="bg-white rounded-xl border border-secondary-200 p-5 mt-5">
            <h3 className="font-semibold text-secondary-900 mb-4">SLA Performance</h3>
            <div className="grid grid-cols-3 gap-4">
              <div className="text-center">
                <p className="text-3xl font-bold text-secondary-900">{tickets.length}</p>
                <p className="text-xs text-secondary-400 mt-1">Total Tickets</p>
              </div>
              <div className="text-center">
                <p className="text-3xl font-bold text-success-600">{resolvedTickets}</p>
                <p className="text-xs text-secondary-400 mt-1">Resolved</p>
              </div>
              <div className="text-center">
                <p className="text-3xl font-bold text-error-600">{slaBreached}</p>
                <p className="text-xs text-secondary-400 mt-1">SLA Breached</p>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

const TYPES_MAP: [string, string][] = [["factory", "Factories"], ["merchant", "Merchants"], ["dropshipper", "Dropshippers"]];
