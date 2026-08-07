import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { useToast } from "@/components/ui/Toast";
import type { DropshipperSettings as SettingsType, Country, Governorate, City, Currency } from "@/lib/types";
import Button from "@/components/ui/Button";
import { Input, Field, Select, Textarea, Toggle } from "@/components/ui/Field";
import { PageHeader, TableSkeleton } from "@/components/ui/states";
import { Save } from "lucide-react";

export default function DropshipperSettingsPage() {
  const { profile, dropshipperEmployee } = useAuth();
  const { t } = useLang();
  const { notify } = useToast();
  const dropshipperId = profile?.account_type === "dropshipper" ? profile.id : dropshipperEmployee?.dropshipper_id;

  const [settings, setSettings] = useState<SettingsType | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [countries, setCountries] = useState<Country[]>([]);
  const [governorates, setGovernorates] = useState<Governorate[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [form, setForm] = useState<Partial<SettingsType>>({});

  const load = useCallback(async () => {
    if (!dropshipperId) return;
    setLoading(true);
    const [sRes, cRes, curRes] = await Promise.all([
      supabase.from("dropshipper_settings").select("*").eq("dropshipper_id", dropshipperId).maybeSingle(),
      supabase.from("countries").select("*").eq("is_active", true).order("name"),
      supabase.from("currencies").select("*").order("code"),
    ]);
    let s = sRes.data as SettingsType | null;
    if (!s) { const { data: created } = await supabase.from("dropshipper_settings").insert({ dropshipper_id: dropshipperId }).select("*").maybeSingle(); s = created as SettingsType | null; }
    setSettings(s); setForm(s ?? {});
    setCountries((cRes.data as Country[]) ?? []);
    setCurrencies((curRes.data as Currency[]) ?? []);
    if (s?.country_id) { const { data: govs } = await supabase.from("governorates").select("*").eq("country_id", s.country_id).order("name"); setGovernorates((govs as Governorate[]) ?? []);
      if (s?.governorate_id) { const { data: cits } = await supabase.from("cities").select("*").eq("governorate_id", s.governorate_id).order("name"); setCities((cits as City[]) ?? []); }
    }
    setLoading(false);
  }, [dropshipperId]);

  useEffect(() => { load(); }, [load]);

  const onCountryChange = async (countryId: string) => {
    setForm({ ...form, country_id: countryId, governorate_id: null, city_id: null });
    if (countryId) { const { data } = await supabase.from("governorates").select("*").eq("country_id", countryId).order("name"); setGovernorates((data as Governorate[]) ?? []); setCities([]); }
    else { setGovernorates([]); setCities([]); }
  };
  const onGovernorateChange = async (govId: string) => {
    setForm({ ...form, governorate_id: govId, city_id: null });
    if (govId) { const { data } = await supabase.from("cities").select("*").eq("governorate_id", govId).order("name"); setCities((data as City[]) ?? []); }
    else setCities([]);
  };

  const save = async () => {
    if (!settings) return;
    setSaving(true);
    const { error } = await supabase.from("dropshipper_settings").update({
      company_name_ar: form.company_name_ar, logo_url: form.logo_url, description: form.description,
      default_currency_id: form.default_currency_id, tax_number: form.tax_number, commercial_reg: form.commercial_reg,
      address: form.address, city_id: form.city_id, governorate_id: form.governorate_id, country_id: form.country_id,
      phone: form.phone, website: form.website, notification_email: form.notification_email,
      default_markup_percent: form.default_markup_percent, auto_import: form.auto_import,
    }).eq("id", settings.id);
    if (error) notify(error.message, "error"); else { notify(t("dropshipper.settingsSaved")); await load(); }
    setSaving(false);
  };

  if (loading) return <div><PageHeader title={t("dropshipper.settings")} description={t("dropshipper.settingsSub")} /><div className="p-4"><TableSkeleton cols={2} rows={4} /></div></div>;

  return (
    <div>
      <PageHeader title={t("dropshipper.settings")} description={t("dropshipper.settingsSub")} />

      <div className="space-y-5 max-w-3xl">
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <h3 className="font-700 text-secondary-900 mb-4">{t("dropshipper.profile")}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label={t("dropshipper.companyNameAr")}><Input value={form.company_name_ar ?? ""} onChange={(e) => setForm({ ...form, company_name_ar: e.target.value })} /></Field>
            <Field label={t("dropshipper.logo")}><Input value={form.logo_url ?? ""} onChange={(e) => setForm({ ...form, logo_url: e.target.value })} placeholder="https://..." /></Field>
            <Field label={t("dropshipper.description")}><Textarea value={form.description ?? ""} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} /></Field>
            <Field label={t("common.phone")}><Input value={form.phone ?? ""} onChange={(e) => setForm({ ...form, phone: e.target.value })} /></Field>
            <Field label={t("auth.website")}><Input value={form.website ?? ""} onChange={(e) => setForm({ ...form, website: e.target.value })} /></Field>
            <Field label={t("dropshipper.notificationEmail")}><Input type="email" value={form.notification_email ?? ""} onChange={(e) => setForm({ ...form, notification_email: e.target.value })} /></Field>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <h3 className="font-700 text-secondary-900 mb-4">{t("dropshipper.taxNumber")}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label={t("dropshipper.taxNumber")}><Input value={form.tax_number ?? ""} onChange={(e) => setForm({ ...form, tax_number: e.target.value })} /></Field>
            <Field label={t("dropshipper.commercialReg")}><Input value={form.commercial_reg ?? ""} onChange={(e) => setForm({ ...form, commercial_reg: e.target.value })} /></Field>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <h3 className="font-700 text-secondary-900 mb-4">{t("auth.country")}</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Field label={t("auth.country")}><Select value={form.country_id ?? ""} onChange={(e) => onCountryChange(e.target.value)} options={[{ value: "", label: "—" }, ...countries.map((c) => ({ value: c.id, label: c.name }))]} /></Field>
            <Field label={t("auth.governorate")}><Select value={form.governorate_id ?? ""} onChange={(e) => onGovernorateChange(e.target.value)} options={[{ value: "", label: "—" }, ...governorates.map((g) => ({ value: g.id, label: g.name }))]} disabled={!form.country_id} /></Field>
            <Field label={t("auth.city")}><Select value={form.city_id ?? ""} onChange={(e) => setForm({ ...form, city_id: e.target.value })} options={[{ value: "", label: "—" }, ...cities.map((c) => ({ value: c.id, label: c.name }))]} disabled={!form.governorate_id} /></Field>
          </div>
          <div className="mt-4"><Field label={t("auth.address")}><Input value={form.address ?? ""} onChange={(e) => setForm({ ...form, address: e.target.value })} /></Field></div>
        </div>

        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <h3 className="font-700 text-secondary-900 mb-4">{t("dropshipper.settings")}</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Field label={t("dropshipper.defaultMarkup")}><Input type="number" value={form.default_markup_percent ?? 20} onChange={(e) => setForm({ ...form, default_markup_percent: parseFloat(e.target.value) || 0 })} /></Field>
            <Field label={t("dropshipper.catalog")}><Select value={form.default_currency_id ?? ""} onChange={(e) => setForm({ ...form, default_currency_id: e.target.value })} options={[{ value: "", label: "—" }, ...currencies.map((c) => ({ value: c.id, label: `${c.code} — ${c.name}` }))]} /></Field>
          </div>
          <div className="mt-4 flex items-center justify-between bg-secondary-50 rounded-lg px-4 py-3">
            <div><p className="text-sm font-600 text-secondary-700">{t("dropshipper.autoImport")}</p><p className="text-xs text-secondary-400">{t("dropshipper.autoImportDesc")}</p></div>
            <Toggle checked={form.auto_import ?? false} onChange={(v) => setForm({ ...form, auto_import: v })} />
          </div>
        </div>

        <div className="flex justify-end"><Button onClick={save} loading={saving}><Save className="w-4 h-4" /> {t("common.save")}</Button></div>
      </div>
    </div>
  );
}
