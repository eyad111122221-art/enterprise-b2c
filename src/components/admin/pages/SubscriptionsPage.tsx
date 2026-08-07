import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, ErrorState, EmptyState } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input, Select } from "@/components/ui/Field";
import { Gift, Plus, Ban, Search } from "lucide-react";
import type { SubscriptionGrantRow, SubscriptionPlanType } from "@/lib/types";
import { getSubscriptionGrants, createSubscriptionGrant, revokeSubscriptionGrant } from "@/lib/services/superAdminService";
import { supabase } from "@/lib/supabase";

const PLANS = ["free", "basic", "pro", "enterprise"] as const;
const DURATIONS = [
  { value: "1", label: "1 Month" },
  { value: "3", label: "3 Months" },
  { value: "6", label: "6 Months" },
  { value: "12", label: "1 Year" },
  { value: "lifetime", label: "Lifetime" },
];

export default function SubscriptionsPage() {
  const { profile } = useAuth();
  const { notify } = useToast();
  const isAdmin = profile?.role === "admin" || profile?.role === "super_admin";

  const [grants, setGrants] = useState<SubscriptionGrantRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<SubscriptionGrantRow | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<Array<{ id: string; email: string; full_name: string | null; account_type: string }>>([]);
  const [selectedUser, setSelectedUser] = useState<string | null>(null);
  const [form, setForm] = useState<{ plan: string; duration: string; reason: string }>({ plan: "pro", duration: "12", reason: "" });

  const load = useCallback(async () => { setLoading(true); setGrants(await getSubscriptionGrants()); setLoading(false); }, []);
  useEffect(() => { if (isAdmin) void load(); else setLoading(false); }, [isAdmin, load]);

  const searchUsers = async () => {
    if (!searchQuery.trim()) return;
    const { data } = await supabase.from("profiles").select("id, email, full_name, account_type").ilike("email", `%${searchQuery}%`).limit(10);
    setSearchResults((data as Array<{ id: string; email: string; full_name: string | null; account_type: string }>) ?? []);
  };

  const save = async () => {
    if (!selectedUser || !profile?.id) { notify("Select a user first", "error"); return; }
    const isLifetime = form.duration === "lifetime";
    const months = isLifetime ? undefined : Number(form.duration);
    const userResult = searchResults.find((u) => u.id === selectedUser);
    const g = await createSubscriptionGrant({
      user_id: selectedUser, user_email: userResult?.email, plan: form.plan as SubscriptionPlanType,
      duration_months: months, is_lifetime: isLifetime, reason: form.reason || undefined,
      granted_by: profile.id,
    });
    if (g) {
      notify("Subscription granted", "success");
      setCreateOpen(false);
      setSelectedUser(null);
      setSearchQuery("");
      setSearchResults([]);
      setForm({ plan: "pro", duration: "12", reason: "" });
      void load();
    }
  };

  const confirmRevoke = async () => {
    if (!revokeTarget) return;
    await revokeSubscriptionGrant(revokeTarget.id);
    notify("Subscription revoked", "success");
    setRevokeTarget(null);
    void load();
  };

  if (!isAdmin) return <ErrorState message="Access denied" />;

  return (
    <div>
      <PageHeader title="Free Subscriptions" description="Manually grant free subscriptions to any account — 1 month, 3 months, 6 months, 1 year, or lifetime."
        action={<Button size="sm" onClick={() => setCreateOpen(true)}><Plus className="w-4 h-4" /> Grant Subscription</Button>} />

      {loading ? <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton h-20 rounded-xl" />)}</div> :
       grants.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No subscriptions granted" /></div> : (
        <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-200 text-left text-xs text-secondary-400 uppercase">
                  <th className="px-4 py-3 font-semibold">User</th>
                  <th className="px-4 py-3 font-semibold">Plan</th>
                  <th className="px-4 py-3 font-semibold">Duration</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Starts</th>
                  <th className="px-4 py-3 font-semibold">Expires</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {grants.map((g) => (
                  <tr key={g.id} className="border-b border-secondary-50 last:border-0 hover:bg-secondary-50">
                    <td className="px-4 py-3"><span className="font-medium text-secondary-700">{g.user_email ?? g.user_id.slice(0, 8)}</span></td>
                    <td className="px-4 py-3"><Badge tone="primary">{String(g.plan)}</Badge></td>
                    <td className="px-4 py-3 text-secondary-500">{g.is_lifetime ? "Lifetime" : `${g.duration_months} months`}</td>
                    <td className="px-4 py-3"><Badge tone={g.status === "active" ? "success" : g.status === "revoked" ? "error" : "neutral"}>{g.status}</Badge></td>
                    <td className="px-4 py-3 text-secondary-400">{new Date(g.starts_at).toLocaleDateString()}</td>
                    <td className="px-4 py-3 text-secondary-400">{g.expires_at ? new Date(g.expires_at).toLocaleDateString() : "—"}</td>
                    <td className="px-4 py-3">{g.status === "active" && <Button size="sm" variant="ghost" onClick={() => setRevokeTarget(g)}><Ban className="w-3.5 h-3.5 text-error-500" /> Revoke</Button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Modal */}
      <Modal open={createOpen} title="Grant Free Subscription" onClose={() => setCreateOpen(false)} size="md"
        footer={<><Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button><Button onClick={save}><Gift className="w-4 h-4" /> Grant</Button></>}>
        <div className="space-y-4">
          <Field label="Search User by Email">
            <div className="flex gap-2">
              <Input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} placeholder="user@example.com" onKeyDown={(e) => e.key === "Enter" && searchUsers()} />
              <Button size="sm" variant="outline" onClick={searchUsers}><Search className="w-3.5 h-3.5" /> Search</Button>
            </div>
          </Field>
          {searchResults.length > 0 && (
            <div className="space-y-1 max-h-32 overflow-y-auto">
              {searchResults.map((u) => (
                <button key={u.id} onClick={() => setSelectedUser(u.id)} className={`w-full text-left px-3 py-2 rounded-lg text-sm ${selectedUser === u.id ? "bg-primary-600 text-white" : "bg-secondary-50 text-secondary-700 hover:bg-secondary-100"}`}>
                  <span className="font-medium">{u.email}</span> <span className="text-xs opacity-60">{u.account_type}</span>
                </button>
              ))}
            </div>
          )}
          <div className="grid grid-cols-2 gap-4">
            <Field label="Plan"><Select value={form.plan} onChange={(e) => setForm((f) => ({ ...f, plan: e.target.value }))} options={PLANS.map((p) => ({ value: p, label: p }))} /></Field>
            <Field label="Duration"><Select value={form.duration} onChange={(e) => setForm((f) => ({ ...f, duration: e.target.value }))} options={DURATIONS} /></Field>
          </div>
          <Field label="Reason (optional)"><Input value={form.reason} onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))} placeholder="Promotional grant" /></Field>
        </div>
      </Modal>

      <Modal open={!!revokeTarget} title="Revoke Subscription" onClose={() => setRevokeTarget(null)} size="sm"
        footer={<><Button variant="outline" onClick={() => setRevokeTarget(null)}>Cancel</Button><Button variant="danger" onClick={confirmRevoke}>Revoke</Button></>}>
        <p className="text-sm text-secondary-600">Revoke subscription for <span className="font-semibold">{revokeTarget?.user_email}</span>?</p>
      </Modal>
    </div>
  );
}
