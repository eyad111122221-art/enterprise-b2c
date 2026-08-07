import { supabase } from "@/lib/supabase";
import type {
  DevAPIKeyRow, DevOAuthAppRow, DevOAuthTokenRow,
  DevWebhookEndpointRow, DevWebhookDeliveryRow,
  DevAPILogRow, DevRateLimitRow,
} from "@/lib/types";

// ---- API Keys ----

export async function getAPIKeys(): Promise<DevAPIKeyRow[]> {
  const { data } = await supabase.from("dev_api_keys").select("*").order("created_at", { ascending: false }).limit(100);
  return (data as DevAPIKeyRow[]) ?? [];
}

export async function createAPIKey(payload: Partial<DevAPIKeyRow>): Promise<{ key: DevAPIKeyRow | null; plaintext: string | null }> {
  const raw = `esk_${generateRandomString(40)}`;
  const keyHash = await hashKey(raw);
  const keyPrefix = raw.slice(0, 12);
  const { data } = await supabase.from("dev_api_keys").insert({
    ...payload,
    key_prefix: keyPrefix,
    key_hash: keyHash,
  }).select("*").maybeSingle();
  return { key: (data as DevAPIKeyRow) ?? null, plaintext: data ? raw : null };
}

export async function updateAPIKey(id: string, payload: Partial<DevAPIKeyRow>): Promise<void> {
  await supabase.from("dev_api_keys").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
}

export async function revokeAPIKey(id: string, reason: string): Promise<void> {
  await supabase.from("dev_api_keys").update({
    is_active: false, revoked_at: new Date().toISOString(), revoked_reason: reason, updated_at: new Date().toISOString(),
  }).eq("id", id);
}

export async function deleteAPIKey(id: string): Promise<void> {
  await supabase.from("dev_api_keys").delete().eq("id", id);
}

async function hashKey(key: string): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(key));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  let h = 0;
  for (let i = 0; i < key.length; i++) h = ((h << 5) - h + key.charCodeAt(i)) | 0;
  return `fallback_${Math.abs(h)}`;
}

function generateRandomString(len: number): string {
  const chars = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789";
  return Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
}

function generateUUID(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return generateRandomString(36);
}

// ---- OAuth Applications ----

export async function getOAuthApps(): Promise<DevOAuthAppRow[]> {
  const { data } = await supabase.from("dev_oauth_applications").select("*").order("created_at", { ascending: false }).limit(100);
  return (data as DevOAuthAppRow[]) ?? [];
}

export async function createOAuthApp(payload: { name: string; description?: string; redirect_uris: string[]; scopes: string[]; owner_id: string; pkce_required?: boolean }): Promise<{ app: DevOAuthAppRow | null; clientSecret: string | null }> {
  const clientId = `cli_${generateRandomString(24)}`;
  const clientSecret = `sec_${generateRandomString(40)}`;
  const secretHash = await hashKey(clientSecret);
  const { data } = await supabase.from("dev_oauth_applications").insert({
    name: payload.name, description: payload.description ?? null,
    client_id: clientId, client_secret_hash: secretHash,
    redirect_uris: payload.redirect_uris, scopes: payload.scopes,
    owner_id: payload.owner_id, pkce_required: payload.pkce_required ?? false,
  }).select("*").maybeSingle();
  return { app: (data as DevOAuthAppRow) ?? null, clientSecret: data ? clientSecret : null };
}

export async function deleteOAuthApp(id: string): Promise<void> {
  await supabase.from("dev_oauth_applications").delete().eq("id", id);
}

// ---- OAuth Tokens ----

export async function getOAuthTokens(): Promise<DevOAuthTokenRow[]> {
  const { data } = await supabase.from("dev_oauth_tokens").select("*").order("created_at", { ascending: false }).limit(100);
  return (data as DevOAuthTokenRow[]) ?? [];
}

export async function revokeOAuthToken(id: string): Promise<void> {
  await supabase.from("dev_oauth_tokens").update({ is_revoked: true, revoked_at: new Date().toISOString() }).eq("id", id);
}

// ---- Webhook Endpoints ----

export async function getWebhookEndpoints(): Promise<DevWebhookEndpointRow[]> {
  const { data } = await supabase.from("dev_webhook_endpoints").select("*").order("created_at", { ascending: false }).limit(100);
  return (data as DevWebhookEndpointRow[]) ?? [];
}

export async function createWebhookEndpoint(payload: { name: string; url: string; owner_id: string; event_types: string[] }): Promise<DevWebhookEndpointRow | null> {
  const signingSecret = `whsec_${generateRandomString(32)}`;
  const { data } = await supabase.from("dev_webhook_endpoints").insert({
    name: payload.name, url: payload.url, signing_secret: signingSecret,
    owner_id: payload.owner_id, event_types: payload.event_types,
  }).select("*").maybeSingle();
  return (data as DevWebhookEndpointRow) ?? null;
}

export async function updateWebhookEndpoint(id: string, payload: Partial<DevWebhookEndpointRow>): Promise<void> {
  await supabase.from("dev_webhook_endpoints").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
}

export async function deleteWebhookEndpoint(id: string): Promise<void> {
  await supabase.from("dev_webhook_endpoints").delete().eq("id", id);
}

// ---- Webhook Deliveries ----

export async function getWebhookDeliveries(endpointId?: string): Promise<DevWebhookDeliveryRow[]> {
  let q = supabase.from("dev_webhook_deliveries").select("*").order("created_at", { ascending: false }).limit(200);
  if (endpointId) q = q.eq("endpoint_id", endpointId);
  const { data } = await q;
  return (data as DevWebhookDeliveryRow[]) ?? [];
}

export async function replayWebhookDelivery(id: string): Promise<void> {
  await supabase.from("dev_webhook_deliveries").update({ status: "replayed" as const }).eq("id", id);
}

// ---- API Logs ----

export async function getAPILogs(limit = 200): Promise<DevAPILogRow[]> {
  const { data } = await supabase.from("dev_api_logs").select("*").order("created_at", { ascending: false }).limit(limit);
  return (data as DevAPILogRow[]) ?? [];
}

// ---- Rate Limits ----

export async function getRateLimits(): Promise<DevRateLimitRow[]> {
  const { data } = await supabase.from("dev_rate_limits").select("*").order("created_at", { ascending: false }).limit(100);
  return (data as DevRateLimitRow[]) ?? [];
}

export async function updateRateLimit(id: string, payload: Partial<DevRateLimitRow>): Promise<void> {
  await supabase.from("dev_rate_limits").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", id);
}

// ---- Monitoring Stats ----

export interface APIMonitoringStats {
  totalRequests: number; errorCount: number; errorRate: number;
  avgLatency: number; requestsPerMinute: number;
  statusBreakdown: { status: number; count: number }[];
  topPaths: { path: string; count: number }[];
}

export async function getAPIStats(): Promise<APIMonitoringStats> {
  const { data } = await supabase.from("dev_api_logs").select("status_code, response_time_ms, path, created_at").limit(500).order("created_at", { ascending: false });
  const logs = (data as Pick<DevAPILogRow, "status_code" | "response_time_ms" | "path" | "created_at">[]) ?? [];
  const totalRequests = logs.length;
  const errorCount = logs.filter((l) => l.status_code >= 400).length;
  const errorRate = totalRequests > 0 ? (errorCount / totalRequests) * 100 : 0;
  const avgLatency = logs.length > 0 ? logs.reduce((s, l) => s + l.response_time_ms, 0) / logs.length : 0;
  const statusMap = new Map<number, number>();
  logs.forEach((l) => statusMap.set(l.status_code, (statusMap.get(l.status_code) ?? 0) + 1));
  const pathMap = new Map<string, number>();
  logs.forEach((l) => pathMap.set(l.path, (pathMap.get(l.path) ?? 0) + 1));
  return {
    totalRequests, errorCount, errorRate, avgLatency,
    requestsPerMinute: 0,
    statusBreakdown: Array.from(statusMap.entries()).map(([status, count]) => ({ status, count })).sort((a, b) => b.count - a.count).slice(0, 10),
    topPaths: Array.from(pathMap.entries()).map(([path, count]) => ({ path, count })).sort((a, b) => b.count - a.count).slice(0, 10),
  };
}
