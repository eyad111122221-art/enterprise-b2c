import { supabase } from "@/lib/supabase";
import type { WebhookEndpoint, WebhookLog } from "@/lib/types";

export async function getWebhookEndpoints(): Promise<WebhookEndpoint[]> {
  const { data, error } = await supabase.from("webhook_endpoints").select("*").order("provider_key", { ascending: true });
  if (error) return [];
  return data as WebhookEndpoint[];
}

export async function getWebhookLogs(page: number = 1, pageSize: number = 50): Promise<{ logs: WebhookLog[]; total: number }> {
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const [dataResult, countResult] = await Promise.all([
    supabase.from("webhook_logs").select("*").order("created_at", { ascending: false }).range(from, to),
    supabase.from("webhook_logs").select("id", { count: "exact", head: true }),
  ]);

  if (dataResult.error) return { logs: [], total: 0 };
  return {
    logs: (dataResult.data as WebhookLog[]) ?? [],
    total: countResult.count ?? 0,
  };
}

export async function logWebhook(
  endpointId: string,
  providerKey: string,
  payload: Record<string, unknown>,
  eventType: string | null = null,
  status: "received" | "processed" | "failed" | "ignored" = "received",
  errorMessage: string | null = null,
): Promise<void> {
  await supabase.from("webhook_logs").insert({
    endpoint_id: endpointId,
    provider_key: providerKey,
    event_type: eventType,
    payload,
    status,
    error_message: errorMessage,
    processed_at: status !== "received" ? new Date().toISOString() : null,
  });
}

export async function verifyWebhookSignature(
  endpoint: WebhookEndpoint,
  signature: string | null,
  body: string,
): Promise<boolean> {
  if (!endpoint.secret) return true;
  if (!signature) return false;
  return constantTimeEqual(signature, endpoint.secret);
}

export function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

export function getWebhookUrl(endpoint: WebhookEndpoint): string {
  const baseUrl = import.meta.env.VITE_SUPABASE_URL ?? "";
  return `${baseUrl}/functions/v1/webhook-receiver/${endpoint.url_path}`;
}
