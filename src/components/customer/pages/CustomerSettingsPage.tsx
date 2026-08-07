import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import type {
  CustomerSettings as SettingsType,
  Currency,
  CustomerAddress,
  PreferredLanguage,
} from "@/lib/types";
import Button from "@/components/ui/Button";
import { Field, Select, Toggle } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, TableSkeleton } from "@/components/ui/states";
import { Save, Bell, SlidersHorizontal, Globe } from "lucide-react";

export default function CustomerSettingsPage() {
  const { profile } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();

  const [settings, setSettings] = useState<SettingsType | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [form, setForm] = useState<Partial<SettingsType>>({});

  const load = useCallback(async () => {
    if (!profile?.id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const [sRes, curRes, addrRes] = await Promise.all([
      supabase
        .from("customer_settings")
        .select("*")
        .eq("customer_id", profile.id)
        .maybeSingle(),
      supabase.from("currencies").select("*").order("code"),
      supabase
        .from("customer_addresses")
        .select("*")
        .eq("customer_id", profile.id)
        .order("is_default", { ascending: false }),
    ]);
    let s = sRes.data as SettingsType | null;
    if (!s) {
      const { data: created } = await supabase
        .from("customer_settings")
        .insert({ customer_id: profile.id })
        .select("*")
        .maybeSingle();
      s = created as SettingsType | null;
    }
    setSettings(s);
    setForm(s ?? {});
    setCurrencies((curRes.data as Currency[]) ?? []);
    setAddresses((addrRes.data as CustomerAddress[]) ?? []);
    setLoading(false);
  }, [profile?.id]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async () => {
    if (!settings) return;
    setSaving(true);
    const { error } = await supabase
      .from("customer_settings")
      .update({
        default_currency_id: form.default_currency_id ?? null,
        default_address_id: form.default_address_id ?? null,
        notification_email: form.notification_email ?? true,
        notification_sms: form.notification_sms ?? true,
        notification_push: form.notification_push ?? true,
        language_preference: form.language_preference ?? null,
      })
      .eq("id", settings.id);
    if (error) notify(error.message, "error");
    else {
      notify(t("customer.settingsSaved"), "success");
      await load();
    }
    setSaving(false);
  };

  const addressLabel = (a: CustomerAddress) => {
    const parts = [a.label, a.recipient_name, a.address_line1, a.city?.name].filter(Boolean);
    return parts.join(" · ");
  };

  if (loading) {
    return (
      <div>
        <PageHeader title={t("customer.settings")} description={t("customer.settingsSub")} />
        <div className="p-4">
          <TableSkeleton cols={2} rows={4} />
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title={t("customer.settings")} description={t("customer.settingsSub")} />

      <div className="space-y-5 max-w-3xl">
        {/* Preferences */}
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <div className="flex items-center gap-2 mb-4">
            <SlidersHorizontal className="w-4 h-4 text-secondary-400" />
            <h3 className="font-700 text-secondary-900">{t("customer.settings")}</h3>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label={t("customer.defaultCurrency")}>
              <Select
                value={form.default_currency_id ?? ""}
                onChange={(e) =>
                  setForm({ ...form, default_currency_id: e.target.value || null })
                }
                placeholder="—"
                options={currencies.map((c) => ({
                  value: c.id,
                  label: `${c.code} — ${c.name}`,
                }))}
              />
            </Field>
            <Field label={t("customer.defaultAddress")}>
              <Select
                value={form.default_address_id ?? ""}
                onChange={(e) =>
                  setForm({ ...form, default_address_id: e.target.value || null })
                }
                placeholder="—"
                options={[
                  { value: "", label: "—" },
                  ...addresses.map((a) => ({
                    value: a.id,
                    label: addressLabel(a),
                  })),
                ]}
              />
            </Field>
          </div>

          {/* Language preference radios */}
          <div className="mt-4">
            <div className="flex items-center gap-2 mb-2">
              <Globe className="w-4 h-4 text-secondary-400" />
              <p className="text-xs font-600 text-secondary-700 uppercase tracking-wide">
                {t("customer.languagePref")}
              </p>
            </div>
            <div className="flex gap-3">
              {(["en", "ar"] as PreferredLanguage[]).map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setForm({ ...form, language_preference: l })}
                  className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg border text-sm font-600 transition-colors ${
                    (form.language_preference ?? "en") === l
                      ? "bg-primary-50 text-primary-700 border-primary-300"
                      : "bg-white text-secondary-600 border-secondary-200 hover:bg-secondary-50"
                  }`}
                >
                  <span
                    className={`w-4 h-4 rounded-full border-2 flex items-center justify-center ${
                      (form.language_preference ?? "en") === l
                        ? "border-primary-600"
                        : "border-secondary-300"
                    }`}
                  >
                    {(form.language_preference ?? "en") === l && (
                      <span className="w-2 h-2 rounded-full bg-primary-600" />
                    )}
                  </span>
                  {l === "en" ? t("customer.english") : t("customer.arabic")}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Notifications */}
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <div className="flex items-center gap-2 mb-4">
            <Bell className="w-4 h-4 text-secondary-400" />
            <h3 className="font-700 text-secondary-900">
              {t("customer.notifications")}
            </h3>
          </div>
          <div className="space-y-3">
            <div className="flex items-center justify-between bg-secondary-50 rounded-lg px-4 py-3">
              <div>
                <p className="text-sm font-600 text-secondary-700">{t("customer.notifEmail")}</p>
                <p className="text-xs text-secondary-400">{t("customer.notifEmail")}</p>
              </div>
              <Toggle
                checked={form.notification_email ?? true}
                onChange={(v) => setForm({ ...form, notification_email: v })}
              />
            </div>
            <div className="flex items-center justify-between bg-secondary-50 rounded-lg px-4 py-3">
              <div>
                <p className="text-sm font-600 text-secondary-700">{t("customer.notifSms")}</p>
                <p className="text-xs text-secondary-400">{t("customer.notifSms")}</p>
              </div>
              <Toggle
                checked={form.notification_sms ?? true}
                onChange={(v) => setForm({ ...form, notification_sms: v })}
              />
            </div>
            <div className="flex items-center justify-between bg-secondary-50 rounded-lg px-4 py-3">
              <div>
                <p className="text-sm font-600 text-secondary-700">{t("customer.notifPush")}</p>
                <p className="text-xs text-secondary-400">{t("customer.notifPush")}</p>
              </div>
              <Toggle
                checked={form.notification_push ?? true}
                onChange={(v) => setForm({ ...form, notification_push: v })}
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <Button onClick={save} loading={saving}>
            <Save className="w-4 h-4" /> {t("common.save")}
          </Button>
        </div>
      </div>
    </div>
  );
}
