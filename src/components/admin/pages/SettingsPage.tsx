import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useLang } from "@/context/LanguageContext";
import { useToast } from "@/components/ui/Toast";
import type { SystemSetting, SystemSettingCategory } from "@/lib/types";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import { Input, Field, Textarea, Toggle } from "@/components/ui/Field";
import { PageHeader, EmptyState, TableSkeleton } from "@/components/ui/states";
import {
  Settings as SettingsIcon,
  Mail,
  HardDrive,
  Shield,
  Globe,
  Wrench,
  Save,
} from "lucide-react";

const CATEGORIES: { key: SystemSettingCategory; icon: React.ComponentType<{ className?: string }>; labelKey: string }[] = [
  { key: "general", icon: SettingsIcon, labelKey: "settings.general" },
  { key: "email", icon: Mail, labelKey: "settings.email" },
  { key: "storage", icon: HardDrive, labelKey: "settings.storage" },
  { key: "security", icon: Shield, labelKey: "settings.security" },
  { key: "localization", icon: Globe, labelKey: "settings.localization" },
  { key: "system", icon: Wrench, labelKey: "settings.system" },
];

export default function SettingsPage() {
  const { t } = useLang();
  const { notify } = useToast();
  const [activeCat, setActiveCat] = useState<SystemSettingCategory>("general");
  const [settings, setSettings] = useState<SystemSetting[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [values, setValues] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("system_settings")
      .select("*")
      .order("key");
    if (error) notify(error.message, "error");
    const all = (data as SystemSetting[]) ?? [];
    setSettings(all);
    const map: Record<string, string> = {};
    all.forEach((s) => { map[s.key] = s.value; });
    setValues(map);
    setLoading(false);
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    setSaving(true);
    const catSettings = settings.filter((s) => s.category === activeCat);
    const updates = catSettings.map((s) => {
      const newVal = values[s.key] ?? "";
      if (newVal === s.value) return Promise.resolve();
      return supabase
        .from("system_settings")
        .update({ value: newVal })
        .eq("id", s.id);
    });
    await Promise.all(updates);
    setSaving(false);
    notify(t("settings.saved"));
    await supabase.rpc("log_audit", {
      p_action: "settings.update",
      p_entity_type: "system_settings",
      p_details: { category: activeCat },
    });
    await load();
  };

  const filtered = settings.filter((s) => s.category === activeCat);
  const activeCatMeta = CATEGORIES.find((c) => c.key === activeCat);

  const renderField = (s: SystemSetting) => {
    const val = values[s.key] ?? "";
    if (s.value_type === "boolean") {
      return (
        <div className="flex items-center justify-between bg-secondary-50 rounded-lg px-4 py-3">
          <div>
            <p className="text-sm font-600 text-secondary-700">{s.key.replace(/_/g, " ")}</p>
            {s.description && <p className="text-xs text-secondary-400 mt-0.5">{s.description}</p>}
          </div>
          <Toggle
            checked={val === "true"}
            onChange={(v) => setValues({ ...values, [s.key]: String(v) })}
          />
        </div>
      );
    }
    if (s.value_type === "json") {
      return (
        <Field key={s.key} label={s.key.replace(/_/g, " ")} hint={s.description ?? undefined}>
          <Textarea
            value={val}
            onChange={(e) => setValues({ ...values, [s.key]: e.target.value })}
            rows={4}
          />
        </Field>
      );
    }
    return (
      <Field key={s.key} label={s.key.replace(/_/g, " ")} hint={s.description ?? undefined}>
        <Input
          type={s.value_type === "number" ? "number" : "text"}
          value={val}
          onChange={(e) => setValues({ ...values, [s.key]: e.target.value })}
        />
      </Field>
    );
  };

  return (
    <div>
      <PageHeader title={t("settings.title")} description={t("settings.sub")} />

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4">
        {/* Category sidebar */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-xl border border-secondary-200 p-3 space-y-1">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              return (
                <button
                  key={cat.key}
                  onClick={() => setActiveCat(cat.key)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-600 transition-all ${
                    activeCat === cat.key
                      ? "bg-primary-50 text-primary-700"
                      : "text-secondary-600 hover:bg-secondary-50 hover:text-secondary-900"
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${activeCat === cat.key ? "text-primary-600" : "text-secondary-400"}`} />
                  <span>{t(cat.labelKey)}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Settings form */}
        <div className="lg:col-span-3">
          <div className="bg-white rounded-xl border border-secondary-200 p-5">
            {loading ? (
              <TableSkeleton cols={2} rows={4} />
            ) : filtered.length === 0 ? (
              <EmptyState title="No settings in this category" />
            ) : (
              <>
                <div className="flex items-center gap-2.5 mb-5 pb-4 border-b border-secondary-100">
                  {activeCatMeta && (
                    <>
                      <div className="w-10 h-10 rounded-lg bg-primary-50 text-primary-600 flex items-center justify-center">
                        <activeCatMeta.icon className="w-5 h-5" />
                      </div>
                      <div>
                        <h2 className="font-700 text-secondary-900">{t(activeCatMeta.labelKey)}</h2>
                        <p className="text-xs text-secondary-400">{filtered.length} settings</p>
                      </div>
                    </>
                  )}
                </div>

                <div className="space-y-4">
                  {filtered.map(renderField)}
                </div>

                <div className="mt-6 pt-4 border-t border-secondary-100 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs text-secondary-400">
                    <Badge tone="neutral">{t("settings.private")}</Badge>
                    <span>Only visible to Super Admins</span>
                  </div>
                  <Button onClick={save} loading={saving}>
                    <Save className="w-4 h-4" /> {t("common.save")}
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
