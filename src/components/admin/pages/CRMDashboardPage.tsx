import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { PageHeader, ErrorState, EmptyState } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import { Users, Target, TrendingUp, DollarSign, Ticket as TicketIcon, CheckSquare, AlertTriangle, Heart, Activity } from "lucide-react";
import type { CRMLeadRow, CRMPipelineDealRow, CRMTicketRow, CRMTaskRow, CRMCustomerHealthRow } from "@/lib/types";
import { getRecentActivity } from "@/lib/crm/crmService";
import type { CRMActivityTimelineRow } from "@/lib/types";

export default function CRMDashboardPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [leads, setLeads] = useState<CRMLeadRow[]>([]);
  const [deals, setDeals] = useState<CRMPipelineDealRow[]>([]);
  const [tickets, setTickets] = useState<CRMTicketRow[]>([]);
  const [tasks, setTasks] = useState<CRMTaskRow[]>([]);
  const [health, setHealth] = useState<CRMCustomerHealthRow[]>([]);
  const [activity, setActivity] = useState<CRMActivityTimelineRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const [leadsRes, dealsRes, ticketsRes, tasksRes, healthRes, actRes] = await Promise.all([
      supabase.from("crm_leads").select("*").limit(200),
      supabase.from("crm_pipeline_deals").select("*").eq("is_archived", false).limit(200),
      supabase.from("crm_tickets").select("*").limit(200),
      supabase.from("crm_tasks").select("*").limit(200),
      supabase.from("crm_customer_health").select("*").limit(100),
      getRecentActivity(10),
    ]);
    setLeads((leadsRes.data as CRMLeadRow[]) ?? []);
    setDeals((dealsRes.data as CRMPipelineDealRow[]) ?? []);
    setTickets((ticketsRes.data as CRMTicketRow[]) ?? []);
    setTasks((tasksRes.data as CRMTaskRow[]) ?? []);
    setHealth((healthRes.data as CRMCustomerHealthRow[]) ?? []);
    setActivity(actRes);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  if (!isAdmin) return <ErrorState message="Access denied" />;

  const totalPipelineValue = deals.reduce((s, d) => s + Number(d.value), 0);
  const weightedPipeline = deals.reduce((s, d) => s + Number(d.value) * (d.probability / 100), 0);
  const wonLeads = leads.filter((l) => l.status === "won" || l.status === "converted").length;
  const openTickets = tickets.filter((t) => t.status === "open" || t.status === "in_progress").length;
  const urgentTickets = tickets.filter((t) => t.priority === "urgent" && t.status !== "resolved" && t.status !== "closed").length;
  const pendingTasks = tasks.filter((t) => t.status === "pending").length;
  const overdueTasks = tasks.filter((t) => t.status === "pending" && t.due_date && new Date(t.due_date) < new Date()).length;
  const atRiskCustomers = health.filter((h) => h.churn_risk === "high" || h.churn_risk === "critical").length;

  const stats = [
    { label: "Total Leads", value: leads.length, icon: Users, color: "text-primary-600 bg-primary-50" },
    { label: "Pipeline Value", value: `EGP ${totalPipelineValue.toLocaleString()}`, icon: DollarSign, color: "text-success-600 bg-success-50" },
    { label: "Forecast", value: `EGP ${Math.round(weightedPipeline).toLocaleString()}`, icon: TrendingUp, color: "text-accent-600 bg-accent-50" },
    { label: "Won Leads", value: wonLeads, icon: Target, color: "text-success-600 bg-success-50" },
    { label: "Open Tickets", value: openTickets, icon: TicketIcon, color: "text-warning-600 bg-warning-50" },
    { label: "Pending Tasks", value: pendingTasks, icon: CheckSquare, color: "text-secondary-600 bg-secondary-100" },
  ];

  return (
    <div>
      <PageHeader title="CRM Dashboard" description="Unified view of leads, deals, tickets, tasks, and customer health." />

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-28 rounded-xl" />)}
        </div>
      ) : (
        <>
          {/* Alerts */}
          {(urgentTickets > 0 || overdueTasks > 0 || atRiskCustomers > 0) && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
              {urgentTickets > 0 && (
                <div className="flex items-center gap-3 bg-error-50 border border-error-200 rounded-xl p-4">
                  <AlertTriangle className="w-5 h-5 text-error-600" />
                  <div>
                    <p className="text-sm font-bold text-error-700">{urgentTickets} Urgent Tickets</p>
                    <p className="text-xs text-error-500">Need immediate attention</p>
                  </div>
                </div>
              )}
              {overdueTasks > 0 && (
                <div className="flex items-center gap-3 bg-warning-50 border border-warning-200 rounded-xl p-4">
                  <AlertTriangle className="w-5 h-5 text-warning-600" />
                  <div>
                    <p className="text-sm font-bold text-warning-700">{overdueTasks} Overdue Tasks</p>
                    <p className="text-xs text-warning-500">Past due date</p>
                  </div>
                </div>
              )}
              {atRiskCustomers > 0 && (
                <div className="flex items-center gap-3 bg-error-50 border border-error-200 rounded-xl p-4">
                  <Heart className="w-5 h-5 text-error-600" />
                  <div>
                    <p className="text-sm font-bold text-error-700">{atRiskCustomers} At-Risk Customers</p>
                    <p className="text-xs text-error-500">High churn risk</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Stats */}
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
            {/* Lead Status Breakdown */}
            <div className="bg-white rounded-xl border border-secondary-200 p-5">
              <h3 className="font-semibold text-secondary-900 mb-4">Lead Pipeline</h3>
              <div className="space-y-2">
                {["new", "qualified", "proposal", "negotiation", "won", "lost"].map((st) => {
                  const count = leads.filter((l) => l.status === st).length;
                  return (
                    <div key={st} className="flex items-center justify-between">
                      <span className="text-sm text-secondary-600 capitalize">{st}</span>
                      <Badge tone={st === "won" ? "success" : st === "lost" ? "error" : "neutral"}>{count}</Badge>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Recent Activity */}
            <div className="bg-white rounded-xl border border-secondary-200 p-5">
              <h3 className="font-semibold text-secondary-900 mb-4 flex items-center gap-2">
                <Activity className="w-4 h-4 text-primary-500" /> Recent Activity
              </h3>
              {activity.length === 0 ? (
                <EmptyState title="No activity yet" />
              ) : (
                <div className="space-y-2">
                  {activity.map((a) => (
                    <div key={a.id} className="flex items-start gap-3 py-2 border-b border-secondary-50 last:border-0">
                      <div className="w-8 h-8 rounded-lg bg-primary-50 flex items-center justify-center shrink-0">
                        <Activity className="w-4 h-4 text-primary-500" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm text-secondary-700 truncate">{a.description}</p>
                        <p className="text-xs text-secondary-400">{new Date(a.created_at).toLocaleString()}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
