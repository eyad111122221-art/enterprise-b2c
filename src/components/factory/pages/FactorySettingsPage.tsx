import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { supabase } from "@/lib/supabase";
import type { FactorySettings, Country, Governorate, City } from "@/lib/types";
import { PageHeader } from "@/components/ui/states";
import Button from "@/components/ui/Button";
import { Input, Field, Select, Textarea, Toggle } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { Save, Building2, FileText, MapPin, SlidersHorizontal } from "lucide-react";

type SettingsForm = Omit<FactorySettings, "id" | "factory_id" | "created_at" | "updated_at" | "default_currency_id" | "default_currency">;

const emptyForm: SettingsForm = {
  company_name_ar: "",
  logo_url: "",
  description: "",
  tax_number: "",
  commercial_reg: "",
  address: "",
  city_id: "",
  governorate_id: "",
  country_id: "",
  phone: "",
  website: "",
  notification_email: "",
  min_order_value: 0,
  auto_accept_orders: false,
};

export default function FactorySettingsPage() {
  const { profile, factoryEmployee } = useAuth();
  const { t } = useLang();
  const { notify } = useToast();

  const factoryId = profile?.account_type === "factory" ? profile.id : factoryEmployee?.factory_id;

  const [settings, setSettings] = useState<FactorySettings | null>(null);
  const [form, setForm] = useState<SettingsForm>(emptyForm);
  const [countries, setCountries] = useState<Country[]>([]);
  const [governorates, setGovernorates] = useState<Governorate[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Load settings (create row if missing) + countries
  useEffect(() => {
    let active = true;
    (async () => {
      if (!factoryId) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const [settingsRes, countriesRes] = await Promise.all([
          supabase.from("factory_settings").select("*").eq("factory_id", factoryId).maybeSingle(),
          supabase.from("countries").select("*").eq("is_active", true).order("display_order", { ascending: true }),
        ]);
        if (!active) return;
        if (settingsRes.error) throw settingsRes.error;
        if (countriesRes.error) throw countriesRes.error;

        setCountries((countriesRes.data as Country[]) ?? []);

        if (settingsRes.data) {
          const s = settingsRes.data as FactorySettings;
          setSettings(s);
          setForm({
            company_name_ar: s.company_name_ar ?? "",
            logo_url: s.logo_url ?? "",
            description: s.description ?? "",
            tax_number: s.tax_number ?? "",
            commercial_reg: s.commercial_reg ?? "",
            address: s.address ?? "",
            city_id: s.city_id ?? "",
            governorate_id: s.governorate_id ?? "",
            country_id: s.country_id ?? "",
            phone: s.phone ?? "",
            website: s.website ?? "",
            notification_email: s.notification_email ?? "",
            min_order_value: s.min_order_value ?? 0,
            auto_accept_orders: s.auto_accept_orders ?? false,
          });
        } else {
          // First load: INSERT a stub row so subsequent saves are UPDATEs
          const { data: ins, error: insErr } = await supabase
            .from("factory_settings")
            .insert({ factory_id: factoryId, min_order_value: 0, auto_accept_orders: false })
            .select("*")
            .single();
          if (insErr) throw insErr;
          const created = ins as FactorySettings;
          setSettings(created);
          setForm(emptyForm);
        }
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [factoryId]);

  // Load governorates when country changes
  useEffect(() => {
    if (!form.country_id) {
      setGovernorates([]);
      return;
    }
    let active = true;
    (async () => {
      const { data } = await supabase
        .from("governorates")
        .select("*")
        .eq("country_id", form.country_id)
        .eq("is_active", true)
        .order("display_order", { ascending: true });
      if (active) setGovernorates((data as Governorate[]) ?? []);
    })();
    return () => {
      active = false;
    };
  }, [form.country_id]);

  // Load cities when governorate changes
  useEffect(() => {
    if (!form.governorate_id) {
      setCities([]);
      return;
    }
    let active = true;
    (async () => {
      const { data } = await supabase
        .from("cities")
        .select("*")
        .eq("governorate_id", form.governorate_id)
        .eq("is_active", true)
        .order("display_order", { ascending: true });
      if (active) setCities((data as City[]) ?? []);
    })();
    return () => {
      active = false;
    };
  }, [form.governorate_id]);

  function update<K extends keyof SettingsForm>(key: K, value: SettingsForm[K]) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleSave() {
    if (!factoryId || !settings) return;
    setSaving(true);
    try {
      const { error } = await supabase
        .from("factory_settings")
        .update({
          company_name_ar: form.company_name_ar || null,
          logo_url: form.logo_url || null,
          description: form.description || null,
          tax_number: form.tax_number || null,
          commercial_reg: form.commercial_reg || null,
          address: form.address || null,
          city_id: form.city_id || null,
          governorate_id: form.governorate_id || null,
          country_id: form.country_id || null,
          phone: form.phone || null,
          website: form.website || null,
          notification_email: form.notification_email || null,
          min_order_value: Number(form.min_order_value) || 0,
          auto_accept_orders: form.auto_accept_orders,
          updated_at: new Date().toISOString(),
        })
        .eq("id", settings.id);
      if (error) throw error;
      notify(t("factory.settingsSaved"), "success");
    } catch (e) {
      notify(e instanceof Error ? e.message : t("error.generic"), "error");
    } finally {
      setSaving(false);
    }
  }

  const countryOptions = countries.map((c) => ({ value: c.id, label: c.name }));
  const governorateOptions = governorates.map((g) => ({ value: g.id, label: g.name }));
  const cityOptions = cities.map((c) => ({ value: c.id, label: c.name }));

  if (loading) {
    return (
      <div>
        <PageHeader title={t("factory.settings")} description={t("factory.settingsSub")} />
        <div className="space-y-4">
          <div className="skeleton h-64 rounded-2xl" />
          <div className="skeleton h-64 rounded-2xl" />
          <div className="skeleton h-64 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title={t("factory.settings")} description={t("factory.settingsSub")} />
        <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
          <div className="w-14 h-14 rounded-2xl bg-error-50 flex items-center justify-center mb-4">
            <Building2 className="w-7 h-7 text-error-500" />
          </div>
          <p className="font-600 text-error-700">{t("error.generic")}</p>
          <p className="text-sm text-secondary-500 mt-1 max-w-md">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={t("factory.settings")}
        description={t("factory.settingsSub")}
        action={
          <Button onClick={handleSave} loading={saving} size="sm">
            <Save className="w-4 h-4" /> {t("common.save")}
          </Button>
        }
      />

      <div className="space-y-5">
        {/* Company Info */}
        <Section icon={Building2} title={t("auth.companyName")}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={t("factory.companyNameAr")}>
              <Input value={form.company_name_ar ?? ""} onChange={(e) => update("company_name_ar", e.target.value)} />
            </Field>
            <Field label={t("factory.logo")}>
              <Input value={form.logo_url ?? ""} onChange={(e) => update("logo_url", e.target.value)} placeholder="https://…" />
            </Field>
            <div className="sm:col-span-2">
              <Field label={t("factory.description")}>
                <Textarea rows={3} value={form.description ?? ""} onChange={(e) => update("description", e.target.value)} />
              </Field>
            </div>
            <Field label={t("common.phone")}>
              <Input value={form.phone ?? ""} onChange={(e) => update("phone", e.target.value)} />
            </Field>
            <Field label={t("auth.website")}>
              <Input value={form.website ?? ""} onChange={(e) => update("website", e.target.value)} placeholder="https://…" />
            </Field>
            <div className="sm:col-span-2">
              <Field label={t("factory.notificationEmail")}>
                <Input type="email" value={form.notification_email ?? ""} onChange={(e) => update("notification_email", e.target.value)} />
              </Field>
            </div>
          </div>
        </Section>

        {/* Legal */}
        <Section icon={FileText} title={t("factory.taxNumber")}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={t("factory.taxNumber")}>
              <Input value={form.tax_number ?? ""} onChange={(e) => update("tax_number", e.target.value)} />
            </Field>
            <Field label={t("factory.commercialReg")}>
              <Input value={form.commercial_reg ?? ""} onChange={(e) => update("commercial_reg", e.target.value)} />
            </Field>
          </div>
        </Section>

        {/* Location */}
        <Section icon={MapPin} title={t("profile.location")}>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label={t("auth.country")}>
              <Select
                value={form.country_id ?? ""}
                options={countryOptions}
                placeholder="—"
                onChange={(e) => {
                  update("country_id", e.target.value);
                  update("governorate_id", "");
                  update("city_id", "");
                }}
              />
            </Field>
            <Field label={t("auth.governorate")}>
              <Select
                value={form.governorate_id ?? ""}
                options={governorateOptions}
                placeholder="—"
                disabled={!form.country_id}
                onChange={(e) => {
                  update("governorate_id", e.target.value);
                  update("city_id", "");
                }}
              />
            </Field>
            <Field label={t("auth.city")}>
              <Select
                value={form.city_id ?? ""}
                options={cityOptions}
                placeholder="—"
                disabled={!form.governorate_id}
                onChange={(e) => update("city_id", e.target.value)}
              />
            </Field>
          </div>
        </Section>

        {/* Preferences */}
        <Section icon={SlidersHorizontal} title={t("factory.autoAccept")}>
          <div className="space-y-4">
            <Field label={t("factory.minOrderValue")}>
              <Input
                type="number"
                min={0}
                step="0.01"
                value={String(form.min_order_value ?? 0)}
                onChange={(e) => update("min_order_value", Number(e.target.value))}
              />
            </Field>
            <div className="flex items-start justify-between gap-4 p-4 rounded-xl bg-secondary-50 border border-secondary-200">
              <div>
                <p className="text-sm font-600 text-secondary-800">{t("factory.autoAccept")}</p>
                <p className="text-xs text-secondary-500 mt-0.5">{t("factory.autoAcceptDesc")}</p>
              </div>
              <Toggle checked={form.auto_accept_orders} onChange={(c) => update("auto_accept_orders", c)} />
            </div>
          </div>
        </Section>

        {/* Sticky save bar */}
        <div className="flex justify-end pt-2">
          <Button onClick={handleSave} loading={saving} size="md">
            <Save className="w-4 h-4" /> {t("common.save")}
          </Button>
        </div>
      </div>
    </div>
  );
}

function Section({
  icon: Icon,
  title,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white rounded-2xl border border-secondary-200 overflow-hidden">
      <div className="flex items-center gap-2.5 px-5 py-3.5 border-b border-secondary-100 bg-secondary-50/50">
        <Icon className="w-4 h-4 text-primary-600" />
        <h2 className="font-display font-700 text-secondary-900 text-sm">{title}</h2>
      </div>
      <div className="p-5">{children}</div>
    </div>
  );
}
