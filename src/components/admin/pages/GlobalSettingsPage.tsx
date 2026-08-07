import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { useToast } from "@/components/ui/Toast";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input, Select, Textarea, Toggle } from "@/components/ui/Field";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import type { GlobalSetting, SettingCategory } from "@/lib/types";
import { Plus, Pencil, Trash2, Settings2 } from "lucide-react";

const CATEGORIES: SettingCategory[] = [
  "general",
  "security",
  "performance",
  "email",
  "features",
  "integrations",
];

const categoryKey = (c: SettingCategory) => `infra.settingCategory${c.charAt(0).toUpperCase()}${c.slice(1)}`;

/** Render a setting value (which is `unknown` in the type) as a stable string. */
function renderValue(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value;
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
}

/** Parse a text input back into a value: JSON object/array -> object, else string. */
function parseValue(text: string): unknown {
  const trimmed = text.trim();
  if (!trimmed) return "";
  if (trimmed === "true") return true;
  if (trimmed === "false") return false;
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) return Number(trimmed);
  if ((trimmed.startsWith("{") && trimmed.endsWith("}")) || (trimmed.startsWith("[") && trimmed.endsWith("]"))) {
    try {
      return JSON.parse(trimmed);
    } catch {
      return text;
    }
  }
  return text;
}

interface FormState {
  key: string;
  value: string;
  category: SettingCategory;
  description: string;
  is_public: boolean;
}

const emptyForm: FormState = {
  key: "",
  value: "",
  category: "general",
  description: "",
  is_public: false,
};

export default function GlobalSettingsPage() {
  const { t } = useLang();
  const { profile } = useAuth();
  const { notify } = useToast();

  const [settings, setSettings] = useState<GlobalSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<GlobalSetting | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<GlobalSetting | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isAdmin = profile?.role === "admin" || profile?.role === "super_admin";

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from("global_settings")
      .select("*")
      .order("category", { ascending: true })
      .order("key", { ascending: true });
    if (err) {
      setError(err.message);
    } else {
      setSettings((data as GlobalSetting[]) ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  const grouped = useMemo(() => {
    const map = new Map<SettingCategory, GlobalSetting[]>();
    for (const s of settings) {
      const list = map.get(s.category) ?? [];
      list.push(s);
      map.set(s.category, list);
    }
    return CATEGORIES.map((c) => ({ category: c, items: map.get(c) ?? [] })).filter((g) => g.items.length > 0);
  }, [settings]);

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (s: GlobalSetting) => {
    setEditing(s);
    setForm({
      key: s.key,
      value: renderValue(s.value),
      category: s.category,
      description: s.description ?? "",
      is_public: s.is_public,
    });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.key.trim()) {
      notify(t("infra.settingKey"), "error");
      return;
    }
    setSaving(true);
    const payload = {
      key: form.key.trim(),
      value: parseValue(form.value),
      category: form.category,
      description: form.description.trim() || null,
      is_public: form.is_public,
      updated_by: profile?.id ?? null,
    };
    let res;
    if (editing) {
      res = await supabase.from("global_settings").update(payload).eq("id", editing.id).select().maybeSingle();
    } else {
      res = await supabase.from("global_settings").insert(payload).select().maybeSingle();
    }
    setSaving(false);
    if (res.error) {
      notify(res.error.message, "error");
      return;
    }
    notify(t("infra.settingSaved"), "success");
    setModalOpen(false);
    void load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const { error: err } = await supabase.from("global_settings").delete().eq("id", deleteTarget.id);
    setDeleting(false);
    if (err) {
      notify(err.message, "error");
      return;
    }
    notify(t("infra.settingDeleted"), "success");
    setDeleteTarget(null);
    void load();
  };

  if (!isAdmin) return <ErrorState message={t("common.accessDenied")} />;
  if (error) return <ErrorState message={error} />;

  return (
    <div>
      <PageHeader
        title={t("infra.globalSettings")}
        action={
          <Button onClick={openAdd} size="sm">
            <Plus className="w-4 h-4" /> {t("infra.addSetting")}
          </Button>
        }
      />

      {loading ? (
        <div className="bg-white rounded-xl border border-secondary-200 p-4">
          <TableSkeleton rows={6} cols={3} />
        </div>
      ) : settings.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200">
          <EmptyState title={t("infra.noSettings")} />
        </div>
      ) : (
        <div className="space-y-6">
          {grouped.map(({ category, items }) => (
            <div key={category} className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
              <div className="px-5 py-3 border-b border-secondary-100 bg-secondary-50/60 flex items-center gap-2">
                <Settings2 className="w-4 h-4 text-secondary-500" />
                <h3 className="font-600 text-secondary-800">{t(categoryKey(category))}</h3>
                <Badge tone="neutral">{items.length}</Badge>
              </div>
              <div className="divide-y divide-secondary-100">
                {items.map((s) => (
                  <div key={s.id} className="px-5 py-4 flex items-start justify-between gap-4 hover:bg-secondary-50/40">
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-sm font-600 text-secondary-800">{s.key}</span>
                        {s.is_public && <Badge tone="success" dot>{t("infra.settingPublic")}</Badge>}
                      </div>
                      <p className="text-sm text-secondary-700 mt-1 break-all">{renderValue(s.value)}</p>
                      {s.description && <p className="text-xs text-secondary-400 mt-1">{s.description}</p>}
                    </div>
                    <div className="shrink-0 flex items-center gap-1">
                      <Button variant="ghost" size="sm" onClick={() => openEdit(s)}>
                        <Pencil className="w-3.5 h-3.5" />
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(s)}>
                        <Trash2 className="w-3.5 h-3.5 text-error-500" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add / Edit modal */}
      <Modal
        open={modalOpen}
        title={editing ? t("infra.editSetting") : t("infra.addSetting")}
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
          <Field label={t("infra.settingKey")} required>
            <Input
              value={form.key}
              onChange={(e) => setForm((f) => ({ ...f, key: e.target.value }))}
              disabled={!!editing}
              placeholder="platform.name"
            />
          </Field>
          <Field label={t("infra.settingCategory")}>
            <Select
              value={form.category}
              onChange={(e) => setForm((f) => ({ ...f, category: e.target.value as SettingCategory }))}
              options={CATEGORIES.map((c) => ({ value: c, label: t(categoryKey(c)) }))}
            />
          </Field>
          <Field label={t("infra.settingValue")} hint="JSON / text">
            <Textarea
              value={form.value}
              onChange={(e) => setForm((f) => ({ ...f, value: e.target.value }))}
              rows={3}
              placeholder="value"
            />
          </Field>
          <Field label={t("infra.settingDescription")}>
            <Input
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </Field>
          <div className="flex items-center gap-2">
            <Toggle checked={form.is_public} onChange={(c) => setForm((f) => ({ ...f, is_public: c }))} />
            <span className="text-sm text-secondary-700">{t("infra.settingPublic")}</span>
          </div>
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
