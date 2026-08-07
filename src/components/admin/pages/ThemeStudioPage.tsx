import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, ErrorState, EmptyState } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input, Textarea, Select } from "@/components/ui/Field";
import { Palette, Plus, Trash2, Copy, RotateCcw, Eye, Send, Archive, Check } from "lucide-react";
import type { ThemeVersionRow, ThemeVersionStatus } from "@/lib/types";
import {
  getThemeVersions, createThemeVersion, updateThemeVersion,
  publishTheme, rollbackTheme, duplicateTheme, deleteThemeVersion,
} from "@/lib/services/superAdminService";

const STATUS_TONE: Record<ThemeVersionStatus, "neutral" | "success" | "warning" | "primary"> = {
  draft: "warning", live: "success", preview: "primary", archived: "neutral",
};

const DEFAULT_CONFIG = {
  colors: { primary: "#0d8780", secondary: "#0f172a", accent: "#f59e0b", background: "#f8fafc", text: "#0f172a" },
  fonts: { heading: "Plus Jakarta Sans", body: "Inter", mono: "JetBrains Mono" },
  radius: { xl: "0.875rem", "2xl": "1.25rem" },
  mode: "light",
  direction: "ltr",
  animations: "enabled",
};

export default function ThemeStudioPage() {
  const { profile } = useAuth();
  const { notify } = useToast();
  const isAdmin = profile?.role === "admin" || profile?.role === "super_admin";

  const [versions, setVersions] = useState<ThemeVersionRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [form, setForm] = useState({ label: "", config: JSON.stringify(DEFAULT_CONFIG, null, 2) });
  const [saving, setSaving] = useState(false);
  const [publishTarget, setPublishTarget] = useState<ThemeVersionRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ThemeVersionRow | null>(null);
  const [editingConfig, setEditingConfig] = useState<ThemeVersionRow | null>(null);
  const [previewTarget, setPreviewTarget] = useState<ThemeVersionRow | null>(null);
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "tablet" | "mobile">("desktop");

  const load = useCallback(async () => {
    setLoading(true);
    setVersions(await getThemeVersions());
    setLoading(false);
  }, []);

  useEffect(() => { if (isAdmin) void load(); else setLoading(false); }, [isAdmin, load]);

  const save = async () => {
    if (!form.label.trim()) { notify("Label is required", "error"); return; }
    let config: Record<string, unknown>;
    try { config = JSON.parse(form.config); } catch { notify("Invalid JSON config", "error"); return; }
    setSaving(true);
    const v = await createThemeVersion(form.label.trim(), config);
    setSaving(false);
    if (v) {
      notify("Theme draft created", "success");
      setCreateOpen(false);
      setForm({ label: "", config: JSON.stringify(DEFAULT_CONFIG, null, 2) });
      void load();
    } else { notify("Failed to create theme", "error"); }
  };

  const confirmPublish = async () => {
    if (!publishTarget) return;
    const result = await publishTheme(publishTarget.id);
    if (result.success) {
      notify("Theme published successfully. Previous theme archived as backup.", "success");
      setPublishTarget(null);
      void load();
    } else {
      notify(`Publish failed: ${result.error}. Rolling back.`, "error");
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await deleteThemeVersion(deleteTarget.id);
    notify("Theme version deleted", "success");
    setDeleteTarget(null);
    void load();
  };

  const handleDuplicate = async (v: ThemeVersionRow) => {
    const dup = await duplicateTheme(v.id, `${v.version_label} (Copy)`);
    if (dup) { notify("Theme duplicated", "success"); void load(); }
  };

  const handleRollback = async (v: ThemeVersionRow) => {
    const result = await rollbackTheme(v.id);
    if (result.success) { notify("Theme rolled back", "success"); void load(); }
    else { notify("Rollback failed", "error"); }
  };

  const saveConfig = async () => {
    if (!editingConfig) return;
    let config: Record<string, unknown>;
    try { config = JSON.parse(form.config); } catch { notify("Invalid JSON", "error"); return; }
    await updateThemeVersion(editingConfig.id, { config });
    notify("Theme config updated", "success");
    setEditingConfig(null);
    void load();
  };

  if (!isAdmin) return <ErrorState message="Access denied" />;

  const liveTheme = versions.find((v) => v.status === "live");

  return (
    <div>
      <PageHeader title="Theme Studio" description="Draft, preview, and publish theme changes. Full version history with rollback support."
        action={<Button size="sm" onClick={() => { setForm({ label: "", config: JSON.stringify(DEFAULT_CONFIG, null, 2) }); setCreateOpen(true); }}><Plus className="w-4 h-4" /> New Draft</Button>} />

      {/* Live Theme Banner */}
      {liveTheme && (
        <div className="bg-gradient-to-r from-primary-50 to-accent-50 rounded-xl border border-primary-200 p-4 mb-5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary-600 flex items-center justify-center"><Palette className="w-5 h-5 text-white" /></div>
            <div>
              <p className="font-semibold text-secondary-900">Live Theme: {liveTheme.version_label}</p>
              <p className="text-xs text-secondary-400">Published: {liveTheme.published_at ? new Date(liveTheme.published_at).toLocaleString() : "N/A"}</p>
            </div>
          </div>
          <Badge tone="success">Live</Badge>
        </div>
      )}

      {loading ? <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton h-24 rounded-xl" />)}</div> :
       versions.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No theme versions" /></div> : (
        <div className="space-y-3">
          {versions.map((v) => (
            <div key={v.id} className="bg-white rounded-xl border border-secondary-200 p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-lg bg-primary-50 flex items-center justify-center shrink-0"><Palette className="w-5 h-5 text-primary-600" /></div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-secondary-900">{v.version_label}</span>
                      <Badge tone={STATUS_TONE[v.status]}>{v.status}</Badge>
                    </div>
                    <p className="text-xs text-secondary-400 mt-1">Created: {new Date(v.created_at).toLocaleString()}</p>
                    <div className="flex items-center gap-1 mt-2">
                      {Object.entries((v.config as Record<string, unknown>)?.colors as Record<string, string> ?? {}).slice(0, 5).map(([k, c]) => (
                        <div key={k} className="w-6 h-6 rounded-full border-2 border-white shadow-sm" style={{ background: c }} title={k} />
                      ))}
                    </div>
                  </div>
                </div>
                <div className="shrink-0 flex items-center gap-1 flex-wrap">
                  <Button size="sm" variant="outline" onClick={() => { setPreviewTarget(v); setPreviewDevice("desktop"); }}><Eye className="w-3.5 h-3.5" /> Preview</Button>
                  {v.status === "draft" && <Button size="sm" variant="outline" onClick={() => { setEditingConfig(v); setForm({ label: v.version_label, config: JSON.stringify(v.config, null, 2) }); }}><Palette className="w-3.5 h-3.5" /> Edit</Button>}
                  {v.status === "draft" && <Button size="sm" onClick={() => setPublishTarget(v)}><Send className="w-3.5 h-3.5" /> Publish</Button>}
                  {v.status !== "live" && v.status !== "draft" && <Button size="sm" variant="outline" onClick={() => handleRollback(v)}><RotateCcw className="w-3.5 h-3.5" /> Restore</Button>}
                  <Button size="sm" variant="ghost" onClick={() => handleDuplicate(v)}><Copy className="w-3.5 h-3.5" /></Button>
                  {v.status !== "live" && <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(v)}><Trash2 className="w-3.5 h-3.5 text-error-500" /></Button>}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Modal */}
      <Modal open={createOpen} title="New Theme Draft" onClose={() => setCreateOpen(false)} size="lg"
        footer={<><Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button><Button onClick={save} loading={saving}>Create Draft</Button></>}>
        <div className="space-y-4">
          <Field label="Version Label" required><Input value={form.label} onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))} placeholder="Summer 2026 Theme" /></Field>
          <Field label="Theme Configuration (JSON)" required><Textarea rows={12} value={form.config} onChange={(e) => setForm((f) => ({ ...f, config: e.target.value }))} className="font-mono text-xs" /></Field>
        </div>
      </Modal>

      {/* Edit Config Modal */}
      <Modal open={!!editingConfig} title={`Edit: ${editingConfig?.version_label}`} onClose={() => setEditingConfig(null)} size="lg"
        footer={<><Button variant="outline" onClick={() => setEditingConfig(null)}>Cancel</Button><Button onClick={saveConfig}>Save</Button></>}>
        <div className="space-y-4">
          <Field label="Theme Configuration (JSON)" required><Textarea rows={12} value={form.config} onChange={(e) => setForm((f) => ({ ...f, config: e.target.value }))} className="font-mono text-xs" /></Field>
        </div>
      </Modal>

      {/* Publish Confirmation */}
      <Modal open={!!publishTarget} title="Publish Theme" onClose={() => setPublishTarget(null)} size="sm"
        footer={<><Button variant="outline" onClick={() => setPublishTarget(null)}>Cancel</Button><Button onClick={confirmPublish}>Publish</Button></>}>
        <div className="space-y-3">
          <div className="flex items-center gap-2 text-sm text-secondary-600">
            <Archive className="w-4 h-4 text-primary-500" />
            <span>The current live theme will be automatically backed up.</span>
          </div>
          <div className="flex items-center gap-2 text-sm text-secondary-600">
            <Check className="w-4 h-4 text-success-500" />
            <span>If publishing fails, the system will automatically rollback.</span>
          </div>
          <p className="text-sm text-secondary-600">Publish theme <span className="font-semibold">{publishTarget?.version_label}</span>?</p>
        </div>
      </Modal>

      {/* Preview Modal */}
      <Modal open={!!previewTarget} title={`Preview: ${previewTarget?.version_label}`} onClose={() => setPreviewTarget(null)} size="xl"
        footer={<Button onClick={() => setPreviewTarget(null)}>Close Preview</Button>}>
        <div className="space-y-4">
          <div className="flex gap-2">
            {(["desktop", "tablet", "mobile"] as const).map((d) => (
              <button key={d} onClick={() => setPreviewDevice(d)} className={`px-3 py-1.5 rounded-lg text-sm font-medium capitalize ${previewDevice === d ? "bg-primary-600 text-white" : "bg-secondary-100 text-secondary-600"}`}>{d}</button>
            ))}
          </div>
          <div className="flex justify-center bg-secondary-50 rounded-xl p-4">
            <div className={`bg-white rounded-xl shadow-elev overflow-hidden transition-all ${previewDevice === "desktop" ? "w-full" : previewDevice === "tablet" ? "w-[768px] max-w-full" : "w-[375px] max-w-full"}`}>
              <div className="h-12 bg-primary-600 flex items-center px-4"><span className="text-white font-semibold text-sm">Easy Shopping EG</span></div>
              <div className="p-4 space-y-3">
                <div className="h-32 rounded-xl" style={{ background: `linear-gradient(135deg, ${String(((previewTarget?.config as Record<string, unknown>)?.colors as Record<string, string> | undefined)?.primary ?? "#0d8780")}, ${String(((previewTarget?.config as Record<string, unknown>)?.colors as Record<string, string> | undefined)?.accent ?? "#f59e0b")})` }} />
                <div className="grid grid-cols-3 gap-2">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="h-20 rounded-lg bg-secondary-100" />)}</div>
                <div className="h-10 rounded-lg bg-primary-100" />
                <div className="h-10 rounded-lg bg-accent-100" />
              </div>
            </div>
          </div>
        </div>
      </Modal>

      {/* Delete Modal */}
      <Modal open={!!deleteTarget} title="Delete Theme Version" onClose={() => setDeleteTarget(null)} size="sm"
        footer={<><Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button><Button variant="danger" onClick={confirmDelete}>Delete</Button></>}>
        <p className="text-sm text-secondary-600">Delete theme version <span className="font-semibold">{deleteTarget?.version_label}</span>?</p>
      </Modal>
    </div>
  );
}
