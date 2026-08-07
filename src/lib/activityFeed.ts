import { supabase } from "@/lib/supabase";
import type { ActivityFeedItem } from "@/lib/types";

export async function logActivity(
  action: string,
  description: string,
  options: {
    actorId?: string | null;
    actorRole?: string | null;
    entityType?: string | null;
    entityId?: string | null;
    metadata?: Record<string, unknown>;
    countryId?: string | null;
  } = {},
): Promise<void> {
  await supabase.from("activity_feed").insert({
    action,
    description,
    actor_id: options.actorId ?? null,
    actor_role: options.actorRole ?? null,
    entity_type: options.entityType ?? null,
    entity_id: options.entityId ?? null,
    metadata: options.metadata ?? {},
    country_id: options.countryId ?? null,
  });
}

export async function getActivityFeed(limit: number = 50, offset: number = 0): Promise<ActivityFeedItem[]> {
  const { data, error } = await supabase
    .from("activity_feed")
    .select("*, actor:profiles!actor_id(id, full_name, email, role, company_name)")
    .order("created_at", { ascending: false })
    .range(offset, offset + limit - 1);
  if (error) return [];
  return (data as ActivityFeedItem[]) ?? [];
}

export async function getActivityForEntity(entityType: string, entityId: string): Promise<ActivityFeedItem[]> {
  const { data, error } = await supabase
    .from("activity_feed")
    .select("*")
    .eq("entity_type", entityType)
    .eq("entity_id", entityId)
    .order("created_at", { ascending: false });
  if (error) return [];
  return (data as ActivityFeedItem[]) ?? [];
}
