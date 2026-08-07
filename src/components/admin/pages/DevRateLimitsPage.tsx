import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, ErrorState, EmptyState } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { Field, Input, Select } from "@/components/ui/Field";
import { Zap, Save } from "lucide-react";
import type { DevRateLimitRow, RateLimitIdentifierType } from "@/lib/types";
import { getRateLimits, updateRateLimit } from "@/lib/services/devPlatformService";

const TYPE_LABELS: Record<RateLimitIdentifierType, string> = {
  api_key: "API Key", organization: "Organization", ip: "IP Address", user: "User",
};

export default function DevRateLimitsPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const { notify } = useToast();
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [limits, setLimits] = useState<DevRateLimitRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<Record<string, { perMin: string; perHour: string; perDay: string; burst: string }>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setLimits(await getRateLimits());
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  const startEdit = (r: DevRateLimitRow) => {
    setEditing((e) => ({ ...e, [r.id]: { perMin: String(r.requests_per_minute), perHour: String(r.requests_per_hour), perDay: String(r.requests_per_day), burst: String(r.burst_limit) } }));
  };

  const save = async (r: DevRateLimitRow) => {
    const ed = editing[r.id];
    if (!ed) return;
    await updateRateLimit(r.id, {
      requests_per_minute: Number(ed.perMin) || 60,
      requests_per_hour: Number(ed.perHour) || 1000,
      requests_per_day: Number(ed.perDay) || 10000,
      burst_limit: Number(ed.burst) || 10,
    });
    notify("Rate limit updated", "success");
    setEditing((e) => { const n = { ...e }; delete n[r.id]; return n; });
    void load();
  };

  if (!isAdmin) return <ErrorState message="Access denied" />;

  return (
    <div>
      <PageHeader title="Rate Limiting" description="Per API key, per organization, per IP, and per user rate limits with burst control." />

      {loading ? <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton h-32 rounded-xl" />)}</div> :
       limits.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No rate limits configured" /></div> : (
        <div className="space-y-4">
          {limits.map((r) => {
            const isEditing = !!editing[r.id];
            const ed = editing[r.id];
            const usagePct = r.requests_per_day > 0 ? (r.current_day_count / r.requests_per_day) * 100 : 0;
            return (
              <div key={r.id} className="bg-white rounded-xl border border-secondary-200 p-5">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-lg bg-warning-50 flex items-center justify-center"><Zap className="w-5 h-5 text-warning-600" /></div>
                    <div>
                      <p className="font-semibold text-secondary-900">{r.identifier}</p>
                      <Badge tone="neutral">{TYPE_LABELS[r.identifier_type]}</Badge>
                    </div>
                  </div>
                  {isEditing ? (
                    <Button size="sm" onClick={() => save(r)}><Save className="w-3.5 h-3.5" /> Save</Button>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => startEdit(r)}>Edit</Button>
                  )}
                </div>

                <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                  {isEditing ? (
                    <>
                      <div>
                        <label className="text-xs text-secondary-400 mb-1 block">Per Minute</label>
                        <Input type="number" value={ed.perMin} onChange={(e) => setEditing((s) => ({ ...s, [r.id]: { ...s[r.id], perMin: e.target.value } }))} />
                      </div>
                      <div>
                        <label className="text-xs text-secondary-400 mb-1 block">Per Hour</label>
                        <Input type="number" value={ed.perHour} onChange={(e) => setEditing((s) => ({ ...s, [r.id]: { ...s[r.id], perHour: e.target.value } }))} />
                      </div>
                      <div>
                        <label className="text-xs text-secondary-400 mb-1 block">Per Day</label>
                        <Input type="number" value={ed.perDay} onChange={(e) => setEditing((s) => ({ ...s, [r.id]: { ...s[r.id], perDay: e.target.value } }))} />
                      </div>
                      <div>
                        <label className="text-xs text-secondary-400 mb-1 block">Burst</label>
                        <Input type="number" value={ed.burst} onChange={(e) => setEditing((s) => ({ ...s, [r.id]: { ...s[r.id], burst: e.target.value } }))} />
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="text-center bg-secondary-50 rounded-lg p-3"><p className="text-xl font-bold text-secondary-900">{r.requests_per_minute}</p><p className="text-xs text-secondary-400">Per Minute</p></div>
                      <div className="text-center bg-secondary-50 rounded-lg p-3"><p className="text-xl font-bold text-secondary-900">{r.requests_per_hour.toLocaleString()}</p><p className="text-xs text-secondary-400">Per Hour</p></div>
                      <div className="text-center bg-secondary-50 rounded-lg p-3"><p className="text-xl font-bold text-secondary-900">{r.requests_per_day.toLocaleString()}</p><p className="text-xs text-secondary-400">Per Day</p></div>
                      <div className="text-center bg-secondary-50 rounded-lg p-3"><p className="text-xl font-bold text-secondary-900">{r.burst_limit}</p><p className="text-xs text-secondary-400">Burst Limit</p></div>
                    </>
                  )}
                </div>

                {/* Current Usage */}
                {!isEditing && (
                  <div className="mt-4 pt-4 border-t border-secondary-100">
                    <div className="flex justify-between text-xs mb-1">
                      <span className="text-secondary-400">Today's Usage</span>
                      <span className="text-secondary-500 font-medium">{r.current_day_count.toLocaleString()} / {r.requests_per_day.toLocaleString()} ({usagePct.toFixed(1)}%)</span>
                    </div>
                    <div className="h-2 rounded-full bg-secondary-100 overflow-hidden">
                      <div className={`h-full rounded-full ${usagePct > 80 ? "bg-error-500" : usagePct > 60 ? "bg-warning-500" : "bg-success-500"}`} style={{ width: `${Math.min(usagePct, 100)}%` }} />
                    </div>
                    {r.last_request_at && <p className="text-xs text-secondary-300 mt-2">Last request: {new Date(r.last_request_at).toLocaleString()}</p>}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
