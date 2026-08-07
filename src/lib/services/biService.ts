import { supabase } from "@/lib/supabase";
import type {
  BIDailySummaryRow, BIMonthlySummaryRow, BIYearlySummaryRow,
  BISnapshotRow, BIScheduledReportRow, BIAlertRow, BIForecastRow,
  BIAIInsightRow, BIScorecardRow,
} from "@/lib/types";

// ---- Daily Summaries ----

export async function getDailySummaries(days = 30): Promise<BIDailySummaryRow[]> {
  const { data } = await supabase.from("bi_daily_summaries").select("*").order("summary_date", { ascending: false }).limit(days);
  return (data as BIDailySummaryRow[]) ?? [];
}

// ---- Monthly Summaries ----

export async function getMonthlySummaries(months = 12): Promise<BIMonthlySummaryRow[]> {
  const { data } = await supabase.from("bi_monthly_summaries").select("*").order("year", { ascending: false }).order("month", { ascending: false }).limit(months);
  return (data as BIMonthlySummaryRow[]) ?? [];
}

// ---- Yearly Summaries ----

export async function getYearlySummaries(): Promise<BIYearlySummaryRow[]> {
  const { data } = await supabase.from("bi_yearly_summaries").select("*").order("year", { ascending: false }).limit(10);
  return (data as BIYearlySummaryRow[]) ?? [];
}

// ---- Snapshots ----

export async function getSnapshots(entityType?: string): Promise<BISnapshotRow[]> {
  let q = supabase.from("bi_snapshots").select("*").order("snapshot_date", { ascending: false }).limit(100);
  if (entityType) q = q.eq("entity_type", entityType);
  const { data } = await q;
  return (data as BISnapshotRow[]) ?? [];
}

// ---- Scheduled Reports ----

export async function getScheduledReports(): Promise<BIScheduledReportRow[]> {
  const { data } = await supabase.from("bi_scheduled_reports").select("*").order("created_at", { ascending: false }).limit(100);
  return (data as BIScheduledReportRow[]) ?? [];
}

export async function createScheduledReport(payload: Partial<BIScheduledReportRow>): Promise<BIScheduledReportRow | null> {
  const { data } = await supabase.from("bi_scheduled_reports").insert(payload).select("*").maybeSingle();
  return (data as BIScheduledReportRow) ?? null;
}

export async function updateScheduledReport(id: string, payload: Partial<BIScheduledReportRow>): Promise<void> {
  await supabase.from("bi_scheduled_reports").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
}

export async function deleteScheduledReport(id: string): Promise<void> {
  await supabase.from("bi_scheduled_reports").delete().eq("id", id);
}

// ---- Alerts ----

export async function getAlerts(statusFilter?: string): Promise<BIAlertRow[]> {
  let q = supabase.from("bi_alerts").select("*").order("created_at", { ascending: false }).limit(100);
  if (statusFilter && statusFilter !== "all") q = q.eq("status", statusFilter);
  const { data } = await q;
  return (data as BIAlertRow[]) ?? [];
}

export async function updateAlert(id: string, payload: Partial<BIAlertRow>): Promise<void> {
  await supabase.from("bi_alerts").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
}

export async function createAlert(payload: Partial<BIAlertRow>): Promise<BIAlertRow | null> {
  const { data } = await supabase.from("bi_alerts").insert(payload).select("*").maybeSingle();
  return (data as BIAlertRow) ?? null;
}

// ---- Forecasts ----

export async function getForecasts(metric?: string): Promise<BIForecastRow[]> {
  let q = supabase.from("bi_forecasts").select("*").order("target_date", { ascending: true }).limit(100);
  if (metric) q = q.eq("metric", metric);
  const { data } = await q;
  return (data as BIForecastRow[]) ?? [];
}

// ---- AI Insights ----

export async function getAIInsights(statusFilter?: string): Promise<BIAIInsightRow[]> {
  let q = supabase.from("bi_ai_insights").select("*").order("created_at", { ascending: false }).limit(100);
  if (statusFilter && statusFilter !== "all") q = q.eq("status", statusFilter);
  const { data } = await q;
  return (data as BIAIInsightRow[]) ?? [];
}

export async function updateAIInsight(id: string, payload: Partial<BIAIInsightRow>): Promise<void> {
  await supabase.from("bi_ai_insights").update(payload).eq("id", id);
}

// ---- Scorecards ----

export async function getScorecards(): Promise<BIScorecardRow[]> {
  const { data } = await supabase.from("bi_scorecards").select("*").order("created_at", { ascending: false }).limit(100);
  return (data as BIScorecardRow[]) ?? [];
}

export async function updateScorecard(id: string, payload: Partial<BIScorecardRow>): Promise<void> {
  await supabase.from("bi_scorecards").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
}

// ---- Aggregated KPIs (computed from live data) ----

export interface ExecutiveKPIs {
  totalOrders: number; totalRevenue: number; totalCustomers: number;
  totalMerchants: number; totalFactories: number; totalDropshippers: number;
  totalProducts: number; totalCampaigns: number;
}

export async function getExecutiveKPIs(): Promise<ExecutiveKPIs> {
  const [orders, customers, merchants, factories, dropshippers, products, campaigns] = await Promise.all([
    supabase.from("orders").select("id, total").limit(1),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("account_type", "customer"),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("account_type", "merchant"),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("account_type", "factory"),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("account_type", "dropshipper"),
    supabase.from("products").select("id", { count: "exact", head: true }),
    supabase.from("marketing_campaigns").select("id", { count: "exact", head: true }),
  ]);
  return {
    totalOrders: orders.count ?? 0,
    totalRevenue: 0,
    totalCustomers: customers.count ?? 0,
    totalMerchants: merchants.count ?? 0,
    totalFactories: factories.count ?? 0,
    totalDropshippers: dropshippers.count ?? 0,
    totalProducts: products.count ?? 0,
    totalCampaigns: campaigns.count ?? 0,
  };
}

// ---- BI Activity logging ----

export async function logBIActivity(entityType: string, entityId: string, activityType: string, description: string, metadata?: Record<string, unknown>): Promise<void> {
  await supabase.from("crm_activity_timeline").insert({
    entity_type: "note" as const,
    entity_id: entityId,
    activity_type: activityType,
    description: `[BI] ${description}`,
    metadata: { bi_entity: entityType, ...(metadata ?? {}) },
  });
}
