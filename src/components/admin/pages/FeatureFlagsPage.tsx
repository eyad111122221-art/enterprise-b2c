import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { useToast } from "@/components/ui/Toast";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input, Textarea, Toggle } from "@/components/ui/Field";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import type { FeatureFlag } from "@/lib/types";
import { Plus, Pencil, Trash2, Flag } from "lucide-react";

interface FormState {
  key: string;
  label: string;
  description: string;
  is_enabled: boolean;
  rollout_percentage: number;
  target_roles: string;
}

const emptyForm: FormState = {
  key: "",
  label: "",
  description: "",
  is_enabled: false,
  rollout_percentage: 100,
  target_roles: "",
};

export default function FeatureFlagsPage() {
  const { t } = useLang();
  const { profile } = useAuth();
  const { notify } = useToast();

  const [flags, setFlags] = useState<FeatureFlag[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FeatureFlag | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<FeatureFlag | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isAdmin = profile?.role === "admin" || profile?.role === "super_admin";

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from("feature_flags")
      .select("*")
      .order("key", { ascending: true });
    if (err) {
      setError(err.message);
    } else {
      setFlags((data as FeatureFlag[]) ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  const toggle = async (flag: FeatureFlag) => {
    const next = !flag.is_enabled;
    setFlags((prev) => prev.map((f) => (f.id === flag.id ? { ...f, is_enabled: next } : f)));
    const { error: err } = await supabase
      .from("feature_flags")
      .update({ is_enabled: next, updated_by: profile?.id ?? null })
      .eq("id", flag.id);
    if (err) {
      notify(err.message, "error");
      void load();
      return;
    }
    notify(t("infra.flagToggled"), "success");
  };

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (f: FeatureFlag) => {
    setEditing(f);
    setForm({
      key: f.key,
      label: f.label,
      description: f.description ?? "",
      is_enabled: f.is_enabled,
      rollout_percentage: f.rollout_percentage,
      target_roles: f.target_roles.join(", "),
    });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.key.trim() || !form.label.trim()) {
      notify(t("infra.flagKey"), "error");
      return;
    }
    setSaving(true);
    const roles = form.target_roles
      .split(",")
      .map((r) => r.trim())
      .filter(Boolean);
    const payload = {
      key: form.key.trim(),
      label: form.label.trim(),
      description: form.description.trim() || null,
      is_enabled: form.is_enabled,
      rollout_percentage: Math.max(0, Math.min(100, Number(form.rollout_percentage) || 0)),
      target_roles: roles,
      updated_by: profile?.id ?? null,
    };
    let res;
    if (editing) {
      res = await supabase.from("feature_flags").update(payload).eq("id", editing.id).select().maybeSingle();
    } else {
      res = await supabase.from("feature_flags").insert(payload).select().maybeSingle();
    }
    setSaving(false);
    if (res.error) {
      notify(res.error.message, "error");
      return;
    }
    notify(t("infra.flagSaved"), "success");
    setModalOpen(false);
    void load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const { error: err } = await supabase.from("feature_flags").delete().eq("id", deleteTarget.id);
    setDeleting(false);
    if (err) {
      notify(err.message, "error");
      return;
    }
    notify(t("infra.flagDeleted"), "success");
    setDeleteTarget(null);
    void load();
  };

  if (!isAdmin) return <ErrorState message={t("common.accessDenied")} />;
  if (error) return <ErrorState message={error} />;

  return (
    <div>
      <PageHeader
        title={t("infra.featureFlags")}
        action={
          <Button onClick={openAdd} size="sm">
            <Plus className="w-4 h-4" /> {t("infra.addFlag")}
          </Button>
        }
      />

      {loading ? (
        <div className="bg-white rounded-xl border border-secondary-200 p-4">
          <TableSkeleton rows={5} cols={4} />
        </div>
      ) : flags.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200">
          <EmptyState title={t("infra.noFlags")} />
        </div>
      ) : (
        <div className="space-y-3">
          {flags.map((f) => (
            <div key={f.id} className="bg-white rounded-xl border border-secondary-200 p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Flag className="w-4 h-4 text-secondary-400" />
                    <span className="font-mono text-sm font-600 text-secondary-800">{f.key}</span>
                    <Badge tone={f.is_enabled ? "success" : "neutral"} dot>
                      {f.is_enabled ? t("infra.flagEnabled") : t("infra.flagDisabled")}
                    </Badge>
                  </div>
                  <p className="font-600 text-secondary-700 mt-1">{f.label}</p>
                  {f.description && <p className="text-sm text-secondary-400 mt-0.5">{f.description}</p>}
                </div>
                <div className="shrink-0 flex items-center gap-1">
                  <Button variant="ghost" size="sm" onClick={() => openEdit(f)}>
                    <Pencil className="w-3.5 h-3.5" />
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(f)}>
                    <Trash2 className="w-3.5 h-3.5 text-error-500" />
                  </Button>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
                {/* Large switch */}
                <button
                  type="button"
                  role="switch"
                  aria-checked={f.is_enabled}
                  onClick={() => toggle(f)}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 ${
                    f.is_enabled ? "bg-success-600" : "bg-secondary-300"
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                      f.is_enabled ? "translate-x-6" : "translate-x-1"
                    }`}
                  />
                </button>

                <div className="flex-1 min-w-[180px]">
                  <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide mb-1">
                    {t("infra.flagRollout")} ({f.rollout_percentage}%)
                  </p>
                  <div className="h-2 rounded-full bg-secondary-100 overflow-hidden">
                    <div
                      className="h-full bg-primary-500 rounded-full"
                      style={{ width: `${f.rollout_percentage}%` }}
                    />
                  </div>
                </div>

                {f.target_roles.length > 0 && (
                  <div className="flex flex-col gap-1">
                    <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide">
                      {t("infra.flagTargetRoles")}
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {f.target_roles.map((r) => (
                        <Badge key={r} tone="accent">{r}</Badge>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit modal */}
      <Modal
        open={modalOpen}
        title={editing ? t("infra.editFlag") : t("infra.addFlag")}
        onClose={() => setModalOpen(false)}
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>{t("common.cancel")}</Button>
            <Button onClick={save} loading={saving}>{t("common.save")}</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label={t("infra.flagKey")} required>
            <Input
              value={form.key}
              onChange={(e) => setForm((f) => ({ ...f, key: e.target.value }))}
              disabled={!!editing}
              placeholder="new_checkout_flow"
            />
          </Field>
          <Field label={t("infra.flagLabel")} required>
            <Input
              value={form.label}
              onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))}
            />
          </Field>
          <Field label={t("infra.settingDescription")}>
            <Textarea
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </Field>
          <div className="flex items-center gap-2">
            <Toggle checked={form.is_enabled} onChange={(c) => setForm((f) => ({ ...f, is_enabled: c }))} />
            <span className="text-sm text-secondary-700">{t("infra.flagEnabled")}</span>
          </div>
          <Field label={t("infra.flagRollout")} hint="0 - 100">
            <Input
              type="number"
              min={0}
              max={100}
              value={form.rollout_percentage}
              onChange={(e) => setForm((f) => ({ ...f, rollout_percentage: Number(e.target.value) }))}
            />
          </Field>
          <Field label={t("infra.flagTargetRoles")} hint="admin, merchant, factory">
            <Input
              value={form.target_roles}
              onChange={(e) => setForm((f) => ({ ...f, target_roles: e.target.value }))}
              placeholder="admin, merchant"
            />
          </Field>
        </div>
      </Modal>

      {/* Delete confirm */}
      <Modal
        open={!!deleteTarget}
        title={t("common.delete")}
        onClose={() => setDeleteTarget(null)}
        size="sm"
        footer={
          <>
            <Button variant="outline" onClick={() => setDeleteTarget(null)}>{t("common.cancel")}</Button>
            <Button variant="danger" onClick={confirmDelete} loading={deleting}>{t("common.delete")}</Button>
          </>
        }
      >
        <p className="text-sm text-secondary-600">
          {t("common.delete")}: <span className="font-mono font-600 text-secondary-800">{deleteTarget?.key}</span>?
        </p>
      </Modal>
    </div>
  );
}
