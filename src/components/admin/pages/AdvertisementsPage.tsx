import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, ErrorState, EmptyState } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input, Textarea, Select } from "@/components/ui/Field";
import { Megaphone, Plus, Trash2, BarChart3, Play, Pause, Eye, MousePointerClick } from "lucide-react";
import type { AdvertisementRow, AdStatus, AdType, AdPosition, AdTargetAudience } from "@/lib/types";
import { getAdvertisements, createAdvertisement, updateAdvertisement, deleteAdvertisement } from "@/lib/services/superAdminService";

const AD_TYPES: AdType[] = ["banner", "carousel", "popup", "sidebar", "video"];
const POSITIONS: AdPosition[] = ["homepage", "category", "search", "checkout", "dashboard", "sidebar", "popup", "banner"];
const AUDIENCES: AdTargetAudience[] = ["everyone", "customer", "merchant", "factory", "dropshipper"];
const STATUS_TONE: Record<AdStatus, "neutral" | "success" | "warning" | "error"> = { draft: "neutral", active: "success", paused: "warning", expired: "error" };

export default function AdvertisementsPage() {
  const { profile } = useAuth();
  const { notify } = useToast();
  const isAdmin = profile?.role === "admin" || profile?.role === "super_admin";

  const [ads, setAds] = useState<AdvertisementRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<AdvertisementRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdvertisementRow | null>(null);
  const [form, setForm] = useState({
    name: "", ad_type: "banner" as AdType, position: "homepage" as AdPosition,
    target_audience: "everyone" as AdTargetAudience, image_url: "", video_url: "",
    link_url: "", html_content: "", start_date: "", end_date: "", status: "draft" as AdStatus,
  });

  const load = useCallback(async () => { setLoading(true); setAds(await getAdvertisements()); setLoading(false); }, []);
  useEffect(() => { if (isAdmin) void load(); else setLoading(false); }, [isAdmin, load]);

  const save = async () => {
    if (!form.name.trim()) { notify("Name is required", "error"); return; }
    const a = await createAdvertisement({
      name: form.name.trim(), ad_type: form.ad_type, position: form.position,
      target_audience: form.target_audience, image_url: form.image_url || null,
      video_url: form.video_url || null, link_url: form.link_url || null,
      html_content: form.html_content || null,
      start_date: form.start_date || null, end_date: form.end_date || null,
      status: form.status, created_by: profile?.id,
    });
    if (a) { notify("Ad created", "success"); setCreateOpen(false); resetForm(); void load(); }
  };

  const saveEdit = async () => {
    if (!editTarget) return;
    await updateAdvertisement(editTarget.id, {
      name: form.name.trim(), ad_type: form.ad_type, position: form.position,
      target_audience: form.target_audience, image_url: form.image_url || null,
      video_url: form.video_url || null, link_url: form.link_url || null,
      html_content: form.html_content || null,
      start_date: form.start_date || null, end_date: form.end_date || null,
      status: form.status,
    });
    notify("Ad updated", "success"); setEditTarget(null); void load();
  };

  const toggleStatus = async (a: AdvertisementRow) => {
    const newStatus: AdStatus = a.status === "active" ? "paused" : "active";
    await updateAdvertisement(a.id, { status: newStatus });
    void load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await deleteAdvertisement(deleteTarget.id);
    notify("Ad deleted", "success"); setDeleteTarget(null); void load();
  };

  const resetForm = () => setForm({ name: "", ad_type: "banner", position: "homepage", target_audience: "everyone", image_url: "", video_url: "", link_url: "", html_content: "", start_date: "", end_date: "", status: "draft" });

  if (!isAdmin) return <ErrorState message="Access denied" />;

  return (
    <div>
      <PageHeader title="Advertisement Manager" description="Create, schedule, and track ads with audience targeting, position control, and performance metrics."
        action={<Button size="sm" onClick={() => { resetForm(); setCreateOpen(true); }}><Plus className="w-4 h-4" /> New Ad</Button>} />

      {loading ? <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton h-28 rounded-xl" />)}</div> :
       ads.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No advertisements" /></div> : (
        <div className="space-y-3">
          {ads.map((a) => {
            const ctr = a.impressions_count > 0 ? (a.clicks_count / a.impressions_count) * 100 : 0;
            return (
              <div key={a.id} className="bg-white rounded-xl border border-secondary-200 p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    <div className="w-10 h-10 rounded-lg bg-accent-50 flex items-center justify-center shrink-0"><Megaphone className="w-5 h-5 text-accent-600" /></div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-semibold text-secondary-900 truncate">{a.name}</span>
                        <Badge tone={STATUS_TONE[a.status]}>{a.status}</Badge>
                        <Badge tone="neutral">{a.ad_type}</Badge>
                        <Badge tone="primary">{a.position}</Badge>
                        <Badge tone="neutral">{a.target_audience}</Badge>
                      </div>
                      {a.start_date && a.end_date && <p className="text-xs text-secondary-400 mt-1">{new Date(a.start_date).toLocaleDateString()} → {new Date(a.end_date).toLocaleDateString()}</p>}
                      <div className="grid grid-cols-4 gap-3 mt-3">
                        <div className="flex items-center gap-1.5"><Eye className="w-3.5 h-3.5 text-secondary-400" /><span className="text-sm font-medium text-secondary-700">{a.impressions_count.toLocaleString()}</span><span className="text-xs text-secondary-400">views</span></div>
                        <div className="flex items-center gap-1.5"><MousePointerClick className="w-3.5 h-3.5 text-secondary-400" /><span className="text-sm font-medium text-secondary-700">{a.clicks_count.toLocaleString()}</span><span className="text-xs text-secondary-400">clicks</span></div>
                        <div className="flex items-center gap-1.5"><BarChart3 className="w-3.5 h-3.5 text-secondary-400" /><span className="text-sm font-medium text-secondary-700">{ctr.toFixed(2)}%</span><span className="text-xs text-secondary-400">CTR</span></div>
                        <div className="flex items-center gap-1.5"><span className="text-sm font-medium text-secondary-700">EGP {Number(a.revenue).toLocaleString()}</span><span className="text-xs text-secondary-400">revenue</span></div>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button size="sm" variant="outline" onClick={() => toggleStatus(a)}>{a.status === "active" ? <><Pause className="w-3.5 h-3.5" /> Pause</> : <><Play className="w-3.5 h-3.5" /> Activate</>}</Button>
                    <Button size="sm" variant="ghost" onClick={() => { setEditTarget(a); setForm({ name: a.name, ad_type: a.ad_type, position: a.position, target_audience: a.target_audience, image_url: a.image_url ?? "", video_url: a.video_url ?? "", link_url: a.link_url ?? "", html_content: a.html_content ?? "", start_date: a.start_date ? a.start_date.slice(0, 10) : "", end_date: a.end_date ? a.end_date.slice(0, 10) : "", status: a.status }); }}>Edit</Button>
                    <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(a)}><Trash2 className="w-3.5 h-3.5 text-error-500" /></Button>
                  </div>
                </div>
                {a.image_url && <img src={a.image_url} alt={a.name} className="mt-3 h-20 rounded-lg object-cover" />}
              </div>
            );
          })}
        </div>
      )}

      {/* Create/Edit Modal */}
      <Modal open={createOpen || !!editTarget} title={editTarget ? "Edit Ad" : "New Advertisement"} onClose={() => { setCreateOpen(false); setEditTarget(null); }} size="lg"
        footer={<><Button variant="outline" onClick={() => { setCreateOpen(false); setEditTarget(null); }}>Cancel</Button><Button onClick={editTarget ? saveEdit : save}>{editTarget ? "Save" : "Create"}</Button></>}>
        <div className="space-y-4">
          <Field label="Ad Name" required><Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Ad Type"><Select value={form.ad_type} onChange={(e) => setForm((f) => ({ ...f, ad_type: e.target.value as AdType }))} options={AD_TYPES.map((t) => ({ value: t, label: t }))} /></Field>
            <Field label="Position"><Select value={form.position} onChange={(e) => setForm((f) => ({ ...f, position: e.target.value as AdPosition }))} options={POSITIONS.map((p) => ({ value: p, label: p }))} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Target Audience"><Select value={form.target_audience} onChange={(e) => setForm((f) => ({ ...f, target_audience: e.target.value as AdTargetAudience }))} options={AUDIENCES.map((a) => ({ value: a, label: a }))} /></Field>
            <Field label="Status"><Select value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as AdStatus }))} options={[{ value: "draft", label: "Draft" }, { value: "active", label: "Active" }, { value: "paused", label: "Paused" }, { value: "expired", label: "Expired" }]} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Start Date"><Input type="date" value={form.start_date} onChange={(e) => setForm((f) => ({ ...f, start_date: e.target.value }))} /></Field>
            <Field label="End Date"><Input type="date" value={form.end_date} onChange={(e) => setForm((f) => ({ ...f, end_date: e.target.value }))} /></Field>
          </div>
          <Field label="Image URL"><Input value={form.image_url} onChange={(e) => setForm((f) => ({ ...f, image_url: e.target.value }))} placeholder="https://..." /></Field>
          <Field label="Video URL"><Input value={form.video_url} onChange={(e) => setForm((f) => ({ ...f, video_url: e.target.value }))} placeholder="https://..." /></Field>
          <Field label="Link URL"><Input value={form.link_url} onChange={(e) => setForm((f) => ({ ...f, link_url: e.target.value }))} placeholder="https://..." /></Field>
          <Field label="HTML Content"><Textarea rows={4} value={form.html_content} onChange={(e) => setForm((f) => ({ ...f, html_content: e.target.value }))} /></Field>
        </div>
      </Modal>

      <Modal open={!!deleteTarget} title="Delete Ad" onClose={() => setDeleteTarget(null)} size="sm"
        footer={<><Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button><Button variant="danger" onClick={confirmDelete}>Delete</Button></>}>
        <p className="text-sm text-secondary-600">Delete ad <span className="font-semibold">{deleteTarget?.name}</span>?</p>
      </Modal>
    </div>
  );
}
