import { useEffect, useState, type FormEvent } from "react";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { useCountry } from "@/context/CountryContext";
import { useToast } from "@/components/ui/Toast";
import { supabase } from "@/lib/supabase";
import type { PreferredLanguage, Governorate, City } from "@/lib/types";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import { Input, Field, Select, Toggle } from "@/components/ui/Field";
import { PageHeader } from "@/components/ui/states";
import { User, Building2, MapPin, Calendar, ShieldCheck } from "lucide-react";

export default function ProfilePage() {
  const { profile, refreshProfile } = useAuth();
  const { t, lang, setLang } = useLang();
  const { countries } = useCountry();
  const { notify } = useToast();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [companyType, setCompanyType] = useState("");
  const [businessLicense, setBusinessLicense] = useState("");
  const [taxId, setTaxId] = useState("");
  const [address, setAddress] = useState("");
  const [website, setWebsite] = useState("");
  const [countryId, setCountryId] = useState("");
  const [governorateId, setGovernorateId] = useState("");
  const [cityId, setCityId] = useState("");
  const [preferredLanguage, setPreferredLanguage] = useState<PreferredLanguage>(lang);
  const [governorates, setGovernorates] = useState<Governorate[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.full_name ?? "");
    setPhone(profile.phone ?? "");
    setCompanyName(profile.company_name ?? "");
    setCompanyType(profile.company_type ?? "");
    setBusinessLicense(profile.business_license ?? "");
    setTaxId(profile.tax_id ?? "");
    setAddress(profile.address ?? "");
    setWebsite(profile.website ?? "");
    setCountryId(profile.country_id ?? "");
    setGovernorateId(profile.governorate_id ?? "");
    setCityId(profile.city_id ?? "");
    setPreferredLanguage(profile.preferred_language ?? "en");
  }, [profile]);

  // Load governorates when country changes
  useEffect(() => {
    if (!countryId) {
      setGovernorates([]);
      return;
    }
    supabase
      .from("governorates")
      .select("*")
      .eq("country_id", countryId)
      .eq("is_active", true)
      .order("name")
      .then(({ data }) => setGovernorates((data as Governorate[]) ?? []));
  }, [countryId]);

  // Load cities when governorate changes
  useEffect(() => {
    if (!governorateId) {
      setCities([]);
      return;
    }
    supabase
      .from("cities")
      .select("*")
      .eq("governorate_id", governorateId)
      .eq("is_active", true)
      .order("name")
      .then(({ data }) => setCities((data as City[]) ?? []));
  }, [governorateId]);

  if (!profile) return null;

  const isBusiness = profile.account_type !== "customer";
  const created = new Date(profile.created_at).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });

  const save = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const payload = {
      full_name: fullName,
      phone: phone || null,
      company_name: companyName || null,
      company_type: companyType || null,
      business_license: businessLicense || null,
      tax_id: taxId || null,
      address: address || null,
      website: website || null,
      country_id: countryId || null,
      governorate_id: governorateId || null,
      city_id: cityId || null,
      preferred_language: preferredLanguage,
    };
    const { error } = await supabase.from("profiles").update(payload).eq("id", profile.id);
    setSaving(false);
    if (error) {
      notify(error.message, "error");
    } else {
      notify(t("profile.saved"));
      setLang(preferredLanguage);
      await refreshProfile();
    }
  };

  const approvalTone =
    profile.approval_status === "approved" ? "success" :
    profile.approval_status === "pending" ? "warning" : "error";

  return (
    <div className="max-w-3xl mx-auto">
      <PageHeader title={t("profile.title")} />

      {/* Status banner */}
      <div className="bg-white rounded-xl border border-secondary-200 p-5 mb-5">
        <div className="flex flex-wrap items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary-400 to-primary-600 text-white flex items-center justify-center text-lg font-700">
            {(profile.full_name || profile.email)[0]?.toUpperCase()}
          </div>
          <div className="flex-1 min-w-0">
            <p className="font-700 text-secondary-900 truncate">{profile.full_name || profile.email}</p>
            <p className="text-sm text-secondary-400 truncate">{profile.email}</p>
          </div>
          <div className="flex flex-col items-end gap-1.5">
            <Badge tone="primary" className="capitalize">{t(`auth.type.${profile.account_type}`)}</Badge>
            <Badge tone={approvalTone} dot>{t(`approvals.${profile.approval_status}`)}</Badge>
          </div>
        </div>
      </div>

      <form onSubmit={save} className="space-y-5">
        {/* Personal info */}
        <SectionCard icon={User} title={t("profile.personalInfo")}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={t("common.fullName")} required>
              <Input value={fullName} onChange={(e) => setFullName(e.target.value)} required />
            </Field>
            <Field label={t("common.phone")}>
              <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
            </Field>
            <Field label={t("common.email")}>
              <Input value={profile.email} disabled />
            </Field>
            <Field label={t("profile.joined")}>
              <div className="flex items-center gap-2 h-10 px-3 rounded-lg bg-secondary-50 text-sm text-secondary-500">
                <Calendar className="w-4 h-4" /> {created}
              </div>
            </Field>
          </div>
        </SectionCard>

        {/* Business info */}
        {isBusiness && (
          <SectionCard icon={Building2} title={t("profile.businessInfo")}>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Field label={t("auth.companyName")}>
                <Input value={companyName} onChange={(e) => setCompanyName(e.target.value)} />
              </Field>
              <Field label={t("auth.companyType")}>
                <Input value={companyType} onChange={(e) => setCompanyType(e.target.value)} />
              </Field>
              <Field label={t("auth.businessLicense")}>
                <Input value={businessLicense} onChange={(e) => setBusinessLicense(e.target.value)} />
              </Field>
              <Field label={t("auth.taxId")}>
                <Input value={taxId} onChange={(e) => setTaxId(e.target.value)} />
              </Field>
              <Field label={t("auth.website")}>
                <Input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="https://" />
              </Field>
              <Field label={t("auth.address")}>
                <Input value={address} onChange={(e) => setAddress(e.target.value)} />
              </Field>
            </div>
          </SectionCard>
        )}

        {/* Location */}
        <SectionCard icon={MapPin} title={t("profile.location")}>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label={t("auth.country")}>
              <Select
                value={countryId}
                onChange={(e) => { setCountryId(e.target.value); setGovernorateId(""); setCityId(""); }}
                placeholder="—"
                options={countries.map((c) => ({ value: c.id, label: c.name }))}
              />
            </Field>
            <Field label={t("auth.governorate")}>
              <Select
                value={governorateId}
                onChange={(e) => { setGovernorateId(e.target.value); setCityId(""); }}
                placeholder="—"
                options={governorates.map((g) => ({ value: g.id, label: g.name }))}
                disabled={!countryId}
              />
            </Field>
            <Field label={t("auth.city")}>
              <Select
                value={cityId}
                onChange={(e) => setCityId(e.target.value)}
                placeholder="—"
                options={cities.map((c) => ({ value: c.id, label: c.name }))}
                disabled={!governorateId}
              />
            </Field>
          </div>
        </SectionCard>

        {/* Language */}
        <SectionCard icon={ShieldCheck} title={t("profile.language")}>
          <Field label={t("profile.language")}>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setPreferredLanguage("en")}
                className={`flex-1 h-10 rounded-lg text-sm font-600 transition-colors ${preferredLanguage === "en" ? "bg-primary-600 text-white" : "bg-secondary-100 text-secondary-600 hover:bg-secondary-200"}`}
              >
                {t("auth.english")}
              </button>
              <button
                type="button"
                onClick={() => setPreferredLanguage("ar")}
                className={`flex-1 h-10 rounded-lg text-sm font-600 transition-colors ${preferredLanguage === "ar" ? "bg-primary-600 text-white" : "bg-secondary-100 text-secondary-600 hover:bg-secondary-200"}`}
              >
                {t("auth.arabic")}
              </button>
            </div>
          </Field>
        </SectionCard>

        <div className="flex justify-end">
          <Button type="submit" loading={saving}>
            {t("common.save")}
          </Button>
        </div>
      </form>
    </div>
  );
}

function SectionCard({
  icon: Icon,
  title,
  children,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white rounded-xl border border-secondary-200 p-5">
      <div className="flex items-center gap-2.5 mb-4">
        <div className="w-9 h-9 rounded-lg bg-primary-50 text-primary-600 flex items-center justify-center">
          <Icon className="w-4.5 h-4.5" />
        </div>
        <h2 className="font-700 text-secondary-900">{title}</h2>
      </div>
      {children}
    </div>
  );
}
