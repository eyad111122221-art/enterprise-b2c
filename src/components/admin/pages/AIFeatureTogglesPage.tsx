import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, ErrorState, EmptyState } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import { ToggleLeft } from "lucide-react";
import type { FeatureFlag } from "@/lib/types";

export default function AIFeatureTogglesPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const { notify } = useToast();
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [flags, setFlags] = useState<FeatureFlag[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase.from("feature_flags").select("*").like("key", "ai_%").order("key", { ascending: true });
    if (err) setError(err.message);
    else setFlags((data as FeatureFlag[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  const toggle = async (flag: FeatureFlag) => {
    const next = !flag.is_enabled;
    setFlags((prev) => prev.map((f) => (f.id === flag.id ? { ...f, is_enabled: next } : f)));
    const { error: err } = await supabase.from("feature_flags").update({ is_enabled: next }).eq("id", flag.id);
    if (err) { notify(err.message, "error"); void load(); return; }
    notify(`${flag.label} ${next ? "enabled" : "disabled"}`, "success");
  };

  if (!isAdmin) return <ErrorState message="Access denied" />;
  if (error) return <ErrorState message={error} />;

  return (
    <div>
      <PageHeader title="AI Feature Toggles" description="Enable or disable individual AI features across the platform." />

      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-24 rounded-xl" />)}
        </div>
      ) : flags.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200">
          <EmptyState title="No AI feature flags found" />
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {flags.map((f) => (
            <div key={f.id} className="bg-white rounded-xl border border-secondary-200 p-5 flex items-center justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-primary-50 flex items-center justify-center shrink-0">
                  <ToggleLeft className="w-5 h-5 text-primary-600" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono text-sm font-semibold text-secondary-800">{f.key}</span>
                    <Badge tone={f.is_enabled ? "success" : "neutral"} dot>{f.is_enabled ? "Enabled" : "Disabled"}</Badge>
                  </div>
                  <p className="text-sm font-medium text-secondary-700 mt-0.5">{f.label}</p>
                  {f.description && <p className="text-xs text-secondary-400 mt-0.5">{f.description}</p>}
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={f.is_enabled}
                onClick={() => toggle(f)}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${f.is_enabled ? "bg-success-600" : "bg-secondary-300"}`}
              >
                <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${f.is_enabled ? "translate-x-6" : "translate-x-1"}`} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
