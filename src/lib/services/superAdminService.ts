import { supabase } from "@/lib/supabase";
import type {
  ThemeVersionRow, WebsiteSettingRow, HomepageSectionRow,
  AdvertisementRow, SubscriptionGrantRow,
  BulkImportJobRow, BulkImportErrorRow,
} from "@/lib/types";

// ---- Theme Studio ----

export async function getThemeVersions(): Promise<ThemeVersionRow[]> {
  const { data } = await supabase.from("theme_versions").select("*").order("created_at", { ascending: false }).limit(50);
  return (data as ThemeVersionRow[]) ?? [];
}

export async function getLiveTheme(): Promise<ThemeVersionRow | null> {
  const { data } = await supabase.from("theme_versions").select("*").eq("status", "live").maybeSingle();
  return (data as ThemeVersionRow) ?? null;
}

export async function getDraftTheme(): Promise<ThemeVersionRow | null> {
  const { data } = await supabase.from("theme_versions").select("*").eq("status", "draft").order("created_at", { ascending: false }).limit(1).maybeSingle();
  return (data as ThemeVersionRow) ?? null;
}

export async function createThemeVersion(label: string, config: Record<string, unknown>, parentId?: string): Promise<ThemeVersionRow | null> {
  const { data } = await supabase.from("theme_versions").insert({
    version_label: label, config, status: "draft", parent_version_id: parentId ?? null,
  }).select("*").maybeSingle();
  return (data as ThemeVersionRow) ?? null;
}

export async function updateThemeVersion(id: string, payload: Partial<ThemeVersionRow>): Promise<void> {
  await supabase.from("theme_versions").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
}

export async function publishTheme(id: string): Promise<{ success: boolean; error?: string }> {
  // Archive current live theme, set new one as live
  const { error: archErr } = await supabase.from("theme_versions")
    .update({ status: "archived", updated_at: new Date().toISOString() })
    .eq("status", "live");
  if (archErr) return { success: false, error: archErr.message };
  const { error: pubErr } = await supabase.from("theme_versions")
    .update({ status: "live", published_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq("id", id);
  if (pubErr) return { success: false, error: pubErr.message };
  return { success: true };
}

export async function rollbackTheme(versionId: string): Promise<{ success: boolean; error?: string }> {
  const { data: target } = await supabase.from("theme_versions").select("*").eq("id", versionId).maybeSingle();
  if (!target) return { success: false, error: "Version not found" };
  return publishTheme(versionId);
}

export async function duplicateTheme(versionId: string, newLabel: string): Promise<ThemeVersionRow | null> {
  const { data: source } = await supabase.from("theme_versions").select("*").eq("id", versionId).maybeSingle();
  if (!source) return null;
  return createThemeVersion(newLabel, (source as ThemeVersionRow).config, versionId);
}

export async function deleteThemeVersion(id: string): Promise<void> {
  await supabase.from("theme_versions").delete().eq("id", id);
}

// ---- Website Settings ----

export async function getSetting(key: string): Promise<WebsiteSettingRow | null> {
  const { data } = await supabase.from("website_settings").select("*").eq("key", key).maybeSingle();
  return (data as WebsiteSettingRow) ?? null;
}

export async function getAllSettings(): Promise<WebsiteSettingRow[]> {
  const { data } = await supabase.from("website_settings").select("*").order("category", { ascending: true });
  return (data as WebsiteSettingRow[]) ?? [];
}

export async function getSettingsByCategory(category: string): Promise<WebsiteSettingRow[]> {
  const { data } = await supabase.from("website_settings").select("*").eq("category", category).order("key");
  return (data as WebsiteSettingRow[]) ?? [];
}

export async function upsertSetting(key: string, value: Record<string, unknown>, category: string, isPublic?: boolean): Promise<void> {
  await supabase.from("website_settings").upsert({
    key, value, category, is_public: isPublic ?? false, updated_at: new Date().toISOString(),
  }, { onConflict: "key" });
}

// ---- Homepage Builder ----

export async function getHomepageSections(): Promise<HomepageSectionRow[]> {
  const { data } = await supabase.from("homepage_sections").select("*").order("sort_order", { ascending: true });
  return (data as HomepageSectionRow[]) ?? [];
}

export async function createHomepageSection(payload: { section_type: string; title?: string; config?: Record<string, unknown> }): Promise<HomepageSectionRow | null> {
  const { count } = await supabase.from("homepage_sections").select("id", { count: "exact", head: true });
  const { data } = await supabase.from("homepage_sections").insert({
    section_type: payload.section_type, title: payload.title ?? null,
    config: payload.config ?? {}, sort_order: count ?? 0,
  }).select("*").maybeSingle();
  return (data as HomepageSectionRow) ?? null;
}

export async function updateHomepageSection(id: string, payload: Partial<HomepageSectionRow>): Promise<void> {
  await supabase.from("homepage_sections").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
}

export async function deleteHomepageSection(id: string): Promise<void> {
  await supabase.from("homepage_sections").delete().eq("id", id);
}

export async function reorderHomepageSections(orderedIds: string[]): Promise<void> {
  const updates = orderedIds.map((id, idx) =>
    supabase.from("homepage_sections").update({ sort_order: idx, updated_at: new Date().toISOString() }).eq("id", id)
  );
  await Promise.all(updates);
}

// ---- Advertisements ----

export async function getAdvertisements(): Promise<AdvertisementRow[]> {
  const { data } = await supabase.from("advertisements").select("*").order("created_at", { ascending: false }).limit(100);
  return (data as AdvertisementRow[]) ?? [];
}

export async function createAdvertisement(payload: Partial<AdvertisementRow>): Promise<AdvertisementRow | null> {
  const { data } = await supabase.from("advertisements").insert(payload).select("*").maybeSingle();
  return (data as AdvertisementRow) ?? null;
}

export async function updateAdvertisement(id: string, payload: Partial<AdvertisementRow>): Promise<void> {
  await supabase.from("advertisements").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
}

export async function deleteAdvertisement(id: string): Promise<void> {
  await supabase.from("advertisements").delete().eq("id", id);
}

export async function trackAdImpression(adId: string, eventType: "view" | "click", userRole?: string): Promise<void> {
  await supabase.from("ad_impressions").insert({ ad_id: adId, event_type: eventType, user_role: userRole ?? null });
  if (eventType === "view") {
    await supabase.rpc("increment_ad_impressions", { ad_id: adId });
  } else {
    await supabase.rpc("increment_ad_clicks", { ad_id: adId });
  }
}

// ---- Subscription Grants ----

export async function getSubscriptionGrants(): Promise<SubscriptionGrantRow[]> {
  const { data } = await supabase.from("subscription_grants").select("*").order("created_at", { ascending: false }).limit(100);
  return (data as SubscriptionGrantRow[]) ?? [];
}

export async function createSubscriptionGrant(payload: { user_id: string; user_email?: string; plan: string; duration_months?: number; is_lifetime: boolean; reason?: string; granted_by: string }): Promise<SubscriptionGrantRow | null> {
  const startsAt = new Date();
  let expiresAt: string | null = null;
  if (!payload.is_lifetime && payload.duration_months) {
    const exp = new Date(startsAt);
    exp.setMonth(exp.getMonth() + payload.duration_months);
    expiresAt = exp.toISOString();
  }
  const { data } = await supabase.from("subscription_grants").insert({
    user_id: payload.user_id, user_email: payload.user_email ?? null,
    plan: payload.plan, duration_months: payload.duration_months ?? null,
    is_lifetime: payload.is_lifetime, starts_at: startsAt.toISOString(),
    expires_at: expiresAt, reason: payload.reason ?? null, granted_by: payload.granted_by,
  }).select("*").maybeSingle();
  return (data as SubscriptionGrantRow) ?? null;
}

export async function revokeSubscriptionGrant(id: string): Promise<void> {
  await supabase.from("subscription_grants").update({ status: "revoked" }).eq("id", id);
}

// ---- Bulk Import ----

export async function getBulkImportJobs(): Promise<BulkImportJobRow[]> {
  const { data } = await supabase.from("bulk_import_jobs").select("*").order("created_at", { ascending: false }).limit(50);
  return (data as BulkImportJobRow[]) ?? [];
}

export async function createBulkImportJob(payload: { owner_id: string; owner_type: string; file_name: string; file_format: string; total_rows: number; metadata?: Record<string, unknown> }): Promise<BulkImportJobRow | null> {
  const { data } = await supabase.from("bulk_import_jobs").insert({
    owner_id: payload.owner_id, owner_type: payload.owner_type,
    file_name: payload.file_name, file_format: payload.file_format,
    total_rows: payload.total_rows, metadata: payload.metadata ?? {},
    status: "validating", started_at: new Date().toISOString(),
  }).select("*").maybeSingle();
  return (data as BulkImportJobRow) ?? null;
}

export async function updateBulkImportJob(id: string, payload: Partial<BulkImportJobRow>): Promise<void> {
  await supabase.from("bulk_import_jobs").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
}

export async function getBulkImportErrors(jobId: string): Promise<BulkImportErrorRow[]> {
  const { data } = await supabase.from("bulk_import_errors").select("*").eq("job_id", jobId).order("row_number", { ascending: true }).limit(500);
  return (data as BulkImportErrorRow[]) ?? [];
}

export async function createBulkImportErrors(errors: Omit<BulkImportErrorRow, "id" | "created_at">[]): Promise<void> {
  if (errors.length === 0) return;
  const chunks: Omit<BulkImportErrorRow, "id" | "created_at">[][] = [];
  for (let i = 0; i < errors.length; i += 100) chunks.push(errors.slice(i, i + 100));
  for (const chunk of chunks) {
    await supabase.from("bulk_import_errors").insert(chunk);
  }
}

// ---- Super Admin Dashboard Stats ----

export interface SuperAdminStats {
  totalRevenue: number; dailyRevenue: number; monthlyRevenue: number;
  activeUsers: number; customers: number; merchants: number;
  factories: number; dropshippers: number;
  orders: number; products: number; pendingApprovals: number;
  walletBalance: number; subscriptionRevenue: number;
  apiUsage: number; storageUsage: number;
  backgroundJobs: number; errors: number;
  platformHealth: string; avgResponseTime: number;
}

export async function getSuperAdminStats(): Promise<SuperAdminStats> {
  const queries = await Promise.all([
    supabase.from("profiles").select("id, account_type, is_active, approval_status", { count: "exact", head: false }).limit(10000),
    supabase.from("orders").select("id, total, created_at", { count: "exact", head: false }).limit(10000),
    supabase.from("products").select("id", { count: "exact", head: true }),
    supabase.from("profiles").select("id", { count: "exact", head: true }).eq("approval_status", "pending"),
    supabase.from("dev_api_logs").select("id", { count: "exact", head: true }),
    supabase.from("dev_api_logs").select("id", { count: "exact", head: true }).gte("status_code", 400),
  ]);

  const profiles = (queries[0].data as Array<{ account_type: string; is_active: boolean; approval_status: string }>) ?? [];
  const orders = (queries[1].data as Array<{ total: number; created_at: string }>) ?? [];
  const productCount = queries[2].count ?? 0;
  const pendingApprovals = queries[3].count ?? 0;
  const apiUsage = queries[4].count ?? 0;
  const errorCount = queries[5].count ?? 0;

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

  const totalRevenue = orders.reduce((s, o) => s + (Number(o.total) || 0), 0);
  const dailyRevenue = orders.filter((o) => o.created_at >= todayStart).reduce((s, o) => s + (Number(o.total) || 0), 0);
  const monthlyRevenue = orders.filter((o) => o.created_at >= monthStart).reduce((s, o) => s + (Number(o.total) || 0), 0);

  const customers = profiles.filter((p) => p.account_type === "customer").length;
  const merchants = profiles.filter((p) => p.account_type === "merchant").length;
  const factories = profiles.filter((p) => p.account_type === "factory").length;
  const dropshippers = profiles.filter((p) => p.account_type === "dropshipper").length;
  const activeUsers = profiles.filter((p) => p.is_active).length;

  return {
    totalRevenue, dailyRevenue, monthlyRevenue,
    activeUsers, customers, merchants, factories, dropshippers,
    orders: orders.length, products: productCount, pendingApprovals,
    walletBalance: 0, subscriptionRevenue: 0,
    apiUsage, storageUsage: 0,
    backgroundJobs: 0, errors: errorCount,
    platformHealth: errorCount > 100 ? "degraded" : "healthy",
    avgResponseTime: 0,
  };
}
