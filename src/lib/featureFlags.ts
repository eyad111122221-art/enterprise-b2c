import { supabase } from "@/lib/supabase";
import type { FeatureFlag } from "@/lib/types";

let flagCache: Map<string, FeatureFlag> = new Map();
let cacheTime = 0;
const CACHE_TTL = 60_000;

async function loadFlags(): Promise<Map<string, FeatureFlag>> {
  const now = Date.now();
  if (flagCache.size > 0 && now - cacheTime < CACHE_TTL) return flagCache;
  const { data, error } = await supabase.from("feature_flags").select("*");
  if (!error && data) {
    flagCache = new Map(data.map((f: FeatureFlag) => [f.key, f]));
    cacheTime = now;
  }
  return flagCache;
}

export async function isFeatureEnabled(key: string, userRole?: string): Promise<boolean> {
  const flags = await loadFlags();
  const flag = flags.get(key);
  if (!flag || !flag.is_enabled) return false;
  if (flag.target_roles.length > 0 && userRole && !flag.target_roles.includes(userRole)) return false;
  if (flag.rollout_percentage > 0 && flag.rollout_percentage < 100) {
    const hash = key.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
    return (hash % 100) < flag.rollout_percentage;
  }
  return true;
}

export function isFeatureEnabledSync(key: string): boolean {
  const flag = flagCache.get(key);
  if (!flag) return false;
  return flag.is_enabled;
}

export async function getAllFeatureFlags(): Promise<FeatureFlag[]> {
  const flags = await loadFlags();
  return Array.from(flags.values());
}

export async function toggleFeatureFlag(key: string, enabled: boolean): Promise<void> {
  await supabase.from("feature_flags").update({ is_enabled: enabled, updated_at: new Date().toISOString() }).eq("key", key);
  flagCache.clear();
  cacheTime = 0;
}

export function clearFlagCache(): void {
  flagCache.clear();
  cacheTime = 0;
}
