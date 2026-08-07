import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, ErrorState } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { Settings, Save, Globe, Search, Mail, CreditCard, Truck, Percent, DollarSign, Languages, Wrench, Bell, Share2, FileText, Lock, HardDrive, Cpu, Zap } from "lucide-react";
import type { WebsiteSettingRow } from "@/lib/types";
import { getAllSettings, upsertSetting } from "@/lib/services/superAdminService";

const CATEGORIES = [
  { key: "general", label: "General", icon: Settings },
  { key: "seo", label: "SEO", icon: Search },
  { key: "smtp", label: "SMTP", icon: Mail },
  { key: "analytics", label: "Analytics", icon: Zap },
  { key: "payments", label: "Payments", icon: CreditCard },
  { key: "shipping", label: "Shipping", icon: Truck },
  { key: "taxes", label: "Taxes", icon: Percent },
  { key: "currencies", label: "Currencies", icon: DollarSign },
  { key: "languages", label: "Languages", icon: Languages },
  { key: "maintenance", label: "Maintenance", icon: Wrench },
  { key: "emails", label: "Emails", icon: Mail },
  { key: "sms", label: "SMS", icon: Bell },
  { key: "push", label: "Push Notifications", icon: Bell },
  { key: "social", label: "Social Media", icon: Share2 },
  { key: "legal", label: "Legal Pages", icon: FileText },
  { key: "security", label: "Security", icon: Lock },
  { key: "storage", label: "Storage", icon: HardDrive },
  { key: "api", label: "API Settings", icon: Cpu },
  { key: "ai", label: "AI Settings", icon: Cpu },
];

export default function WebsiteSettingsPage() {
  const { profile } = useAuth();
  const { notify } = useToast();
  const isAdmin = profile?.role === "admin" || profile?.role === "super_admin";

  const [settings, setSettings] = useState<WebsiteSettingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState("general");
  const [editValues, setEditValues] = useState<Record<string, Record<string, string>>>({});
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setSettings(await getAllSettings());
    setLoading(false);
  }, []);

  useEffect(() => { if (isAdmin) void load(); else setLoading(false); }, [isAdmin, load]);

  const getSettingForCategory = (cat: string): WebsiteSettingRow | undefined => {
    return settings.find((s) => s.category === cat) ?? settings.find((s) => s.key === cat);
  };

  const getEditValues = (cat: string): Record<string, string> => {
    if (editValues[cat]) return editValues[cat];
    const s = getSettingForCategory(cat);
    if (!s) return {};
    const val = s.value as Record<string, unknown>;
    const result: Record<string, string> = {};
    Object.entries(val).forEach(([k, v]) => { result[k] = typeof v === "object" ? JSON.stringify(v) : String(v); });
    return result;
  };

  const updateField = (cat: string, key: string, value: string) => {
    setEditValues((prev) => ({ ...prev, [cat]: { ...(prev[cat] ?? getEditValues(cat)), [key]: value } }));
  };

  const save = async () => {
    setSaving(true);
    const vals = editValues[activeCategory] ?? getEditValues(activeCategory);
    const existing = getSettingForCategory(activeCategory);
    const configObj: Record<string, unknown> = {};
    Object.entries(vals).forEach(([k, v]) => {
      try { configObj[k] = JSON.parse(v); } catch { configObj[k] = v; }
    });
    await upsertSetting(existing?.key ?? activeCategory, configObj, activeCategory, existing?.is_public ?? false);
    setSaving(false);
    notify("Settings saved", "success");
    void load();
  };

  if (!isAdmin) return <ErrorState message="Access denied" />;

  const currentSetting = getSettingForCategory(activeCategory);
  const currentValues = editValues[activeCategory] ?? getEditValues(activeCategory);
  const currentKeys = Object.keys(currentValues);

  return (
    <div>
      <PageHeader title="Website Settings" description="Complete platform configuration — general, SEO, SMTP, payments, shipping, taxes, languages, maintenance, security, and more."
        action={<Button size="sm" onClick={save} loading={saving}><Save className="w-4 h-4" /> Save Changes</Button>} />

      <div className="flex flex-col lg:flex-row gap-5">
        {/* Categories sidebar */}
        <div className="lg:w-64 shrink-0">
          <div className="bg-white rounded-xl border border-secondary-200 p-2 lg:max-h-[600px] overflow-y-auto">
            {CATEGORIES.map((cat) => {
              const Icon = cat.icon;
              const hasSetting = getSettingForCategory(cat.key);
              return (
                <button key={cat.key} onClick={() => setActiveCategory(cat.key)}
                  className={`w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium ${activeCategory === cat.key ? "bg-primary-600 text-white" : "text-secondary-600 hover:bg-secondary-50"}`}>
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="flex-1 text-left truncate">{cat.label}</span>
                  {hasSetting && <span className={`w-1.5 h-1.5 rounded-full ${activeCategory === cat.key ? "bg-white" : "bg-success-400"}`} />}
                </button>
              );
            })}
          </div>
        </div>

        {/* Settings form */}
        <div className="flex-1 min-w-0">
          <div className="bg-white rounded-xl border border-secondary-200 p-6">
            <div className="flex items-center justify-between mb-5">
              <h3 className="font-semibold text-secondary-900">{CATEGORIES.find((c) => c.key === activeCategory)?.label}</h3>
              {currentSetting && <Badge tone="neutral">{currentSetting.key}</Badge>}
            </div>
            {loading ? <div className="space-y-3">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="skeleton h-12 rounded-lg" />)}</div> :
             currentKeys.length === 0 ? (
              <div className="space-y-4">
                <p className="text-sm text-secondary-400">No settings configured for this category yet.</p>
                <Field label="Initial Configuration (JSON)"><Textarea rows={6} value={editValues[activeCategory]?.config ?? ""} onChange={(e) => updateField(activeCategory, "config", e.target.value)} placeholder='{"key": "value"}' className="font-mono text-xs" /></Field>
              </div>
            ) : (
              <div className="space-y-4">
                {currentKeys.map((key) => (
                  <Field key={key} label={key.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}>
                    {currentValues[key].length > 80 ? (
                      <Textarea rows={3} value={currentValues[key]} onChange={(e) => updateField(activeCategory, key, e.target.value)} />
                    ) : (
                      <Input value={currentValues[key]} onChange={(e) => updateField(activeCategory, key, e.target.value)} />
                    )}
                  </Field>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
