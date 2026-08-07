import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { supabase } from "@/lib/supabase";
import type { FactorySettings, FactoryDocument, Country, Governorate, City } from "@/lib/types";
import { PageHeader, EmptyState } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import {
  Building2,
  Mail,
  Phone,
  Globe,
  MapPin,
  FileText,
  CheckCircle2,
  XCircle,
  ShieldCheck,
  ShieldAlert,
  Settings as SettingsIcon,
  ExternalLink,
} from "lucide-react";

const DOC_TYPE_LABEL: Record<string, string> = {
  license: "License",
  tax_certificate: "Tax certificate",
  commercial_reg: "Commercial reg.",
  other: "Other",
};

export default function FactoryProfilePage() {
  const { profile, factoryEmployee } = useAuth();
  const { t } = useLang();

  const factoryId = profile?.account_type === "factory" ? profile.id : factoryEmployee?.factory_id;
  // For employees, load the owner's profile as the factory profile.
  const effectiveFactoryId = factoryId ?? profile?.id ?? "";

  const [settings, setSettings] = useState<FactorySettings | null>(null);
  const [documents, setDocuments] = useState<FactoryDocument[]>([]);
  const [country, setCountry] = useState<Country | null>(null);
  const [governorate, setGovernorate] = useState<Governorate | null>(null);
  const [city, setCity] = useState<City | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!effectiveFactoryId) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const [settingsRes, docsRes] = await Promise.all([
          supabase.from("factory_settings").select("*").eq("factory_id", effectiveFactoryId).maybeSingle(),
          supabase.from("factory_documents").select("*").eq("factory_id", effectiveFactoryId).order("created_at", { ascending: false }),
        ]);
        if (!active) return;
        if (settingsRes.error) throw settingsRes.error;
        if (docsRes.error) throw docsRes.error;
        setSettings((settingsRes.data as FactorySettings) ?? null);
        setDocuments((docsRes.data as FactoryDocument[]) ?? []);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [effectiveFactoryId]);

  // Resolve location names for whichever profile holds the address
  useEffect(() => {
    let active = true;
    (async () => {
      // Prefer settings location, fall back to profile location
      const countryId = settings?.country_id ?? profile?.country_id;
      const govId = settings?.governorate_id ?? profile?.governorate_id;
      const cityId = settings?.city_id ?? profile?.city_id;
      if (!countryId) return;
      const { data: c } = await supabase.from("countries").select("*").eq("id", countryId).maybeSingle();
      if (!active) return;
      setCountry((c as Country) ?? null);
      if (govId) {
        const { data: g } = await supabase.from("governorates").select("*").eq("id", govId).maybeSingle();
        if (active) setGovernorate((g as Governorate) ?? null);
      }
      if (cityId) {
        const { data: ci } = await supabase.from("cities").select("*").eq("id", cityId).maybeSingle();
        if (active) setCity((ci as City) ?? null);
      }
    })();
    return () => {
      active = false;
    };
  }, [settings, profile]);

  if (loading) {
    return (
      <div>
        <PageHeader title={t("factory.profile")} description={t("factory.profileSub")} />
        <div className="space-y-4">
          <div className="skeleton h-40 rounded-2xl" />
          <div className="skeleton h-64 rounded-2xl" />
          <div className="skeleton h-48 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title={t("factory.profile")} description={t("factory.profileSub")} />
        <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
          <div className="w-14 h-14 rounded-2xl bg-error-50 flex items-center justify-center mb-4">
            <ShieldAlert className="w-7 h-7 text-error-500" />
          </div>
          <p className="font-600 text-error-700">{t("error.generic")}</p>
          <p className="text-sm text-secondary-500 mt-1 max-w-md">{error}</p>
        </div>
      </div>
    );
  }

  const companyName = settings?.company_name_ar || profile?.company_name || profile?.full_name || profile?.email || "—";
  const approvalStatus = profile?.approval_status ?? "pending";
  const approvalTone =
    approvalStatus === "approved" ? "success" : approvalStatus === "pending" ? "warning" : approvalStatus === "suspended" ? "neutral" : "error";
  const approvalKey =
    approvalStatus === "approved"
      ? "approvals.approved"
      : approvalStatus === "pending"
        ? "approvals.pending"
        : approvalStatus === "suspended"
          ? "approvals.suspended"
          : "approvals.rejected";

  const anyVerified = documents.some((d) => d.verified);
  const locationParts = [city?.name, governorate?.name, country?.name].filter(Boolean);
  const addressLine = settings?.address || profile?.address;

  const infoRows: { icon: React.ComponentType<{ className?: string }>; label: string; value: React.ReactNode }[] = [
    { icon: Mail, label: t("common.email"), value: profile?.email ?? "—" },
    { icon: Phone, label: t("common.phone"), value: settings?.phone || profile?.phone || "—" },
    { icon: Globe, label: t("auth.website"), value: settings?.website || profile?.website || "—" },
    { icon: Building2, label: t("auth.companyType"), value: profile?.company_type || "—" },
    { icon: FileText, label: t("auth.businessLicense"), value: profile?.business_license || "—" },
    { icon: FileText, label: t("auth.taxId"), value: settings?.tax_number || profile?.tax_id || "—" },
  ];

  return (
    <div>
      <PageHeader
        title={t("factory.profile")}
        description={t("factory.profileSub")}
        action={
          <Button size="sm" variant="outline" onClick={() => onNavigateToSettings()}>
            <SettingsIcon className="w-4 h-4" /> {t("factory.settings")}
          </Button>
        }
      />

      {/* Hero card */}
      <div className="bg-white rounded-2xl border border-secondary-200 p-5 mb-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-secondary-700 to-secondary-900 flex items-center justify-center shrink-0 overflow-hidden">
            {settings?.logo_url ? (
              <img src={settings.logo_url} alt={companyName} className="w-full h-full object-cover" />
            ) : (
              <Building2 className="w-8 h-8 text-white" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="font-display text-lg font-800 text-secondary-900 truncate">{companyName}</h2>
            {settings?.description && <p className="text-sm text-secondary-500 mt-0.5 line-clamp-2">{settings.description}</p>}
            <div className="flex flex-wrap items-center gap-2 mt-3">
              <Badge tone={approvalTone} dot>
                {t(approvalKey)}
              </Badge>
              <Badge tone={anyVerified ? "success" : "warning"} dot>
                {anyVerified ? t("approvals.verified") : t("approvals.unverified")}
              </Badge>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Contact & business info */}
        <div className="bg-white rounded-2xl border border-secondary-200 p-5">
          <h3 className="font-display font-700 text-secondary-900 mb-4 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-primary-600" /> {t("profile.businessInfo")}
          </h3>
          <dl className="divide-y divide-secondary-100">
            <InfoRow icon={Building2} label={t("auth.companyName")} value={profile?.company_name || companyName} />
            {infoRows.map((r) => (
              <InfoRow key={r.label} icon={r.icon} label={r.label} value={r.value} />
            ))}
          </dl>
        </div>

        {/* Location + verification */}
        <div className="space-y-5">
          {/* Location */}
          <div className="bg-white rounded-2xl border border-secondary-200 p-5">
            <h3 className="font-display font-700 text-secondary-900 mb-4 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-primary-600" /> {t("profile.location")}
            </h3>
            {locationParts.length === 0 && !addressLine ? (
              <p className="text-sm text-secondary-400">—</p>
            ) : (
              <div className="space-y-2 text-sm text-secondary-700">
                {addressLine && <p>{addressLine}</p>}
                {locationParts.length > 0 && (
                  <p className="text-secondary-500">{locationParts.join(", ")}</p>
                )}
              </div>
            )}
          </div>

          {/* Verification status */}
          <div className="bg-white rounded-2xl border border-secondary-200 p-5">
            <h3 className="font-display font-700 text-secondary-900 mb-4 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-primary-600" /> {t("factory.verificationStatus")}
            </h3>
            <div className="flex items-center gap-3 p-3 rounded-xl bg-secondary-50 border border-secondary-200">
              {anyVerified ? (
                <CheckCircle2 className="w-5 h-5 text-success-600 shrink-0" />
              ) : (
                <XCircle className="w-5 h-5 text-warning-600 shrink-0" />
              )}
              <div>
                <p className="text-sm font-600 text-secondary-800">
                  {anyVerified ? t("approvals.verified") : t("approvals.unverified")}
                </p>
                <p className="text-xs text-secondary-500">
                  {documents.length} {t("factory.documents")}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Documents */}
      <div className="bg-white rounded-2xl border border-secondary-200 p-5 mt-5">
        <h3 className="font-display font-700 text-secondary-900 mb-4 flex items-center gap-2">
          <FileText className="w-4 h-4 text-primary-600" /> {t("factory.documents")}
        </h3>
        {documents.length === 0 ? (
          <EmptyState title={t("approvals.noDocuments")} />
        ) : (
          <div className="divide-y divide-secondary-100">
            {documents.map((doc) => (
              <div key={doc.id} className="flex items-center gap-3 py-3">
                <div className="w-9 h-9 rounded-lg bg-secondary-100 flex items-center justify-center shrink-0">
                  <FileText className="w-4 h-4 text-secondary-500" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-600 text-secondary-900 truncate">{doc.file_name}</p>
                  <p className="text-xs text-secondary-400">{DOC_TYPE_LABEL[doc.document_type] ?? doc.document_type}</p>
                </div>
                <Badge tone={doc.verified ? "success" : "neutral"} dot>
                  {doc.verified ? t("approvals.verified") : t("approvals.unverified")}
                </Badge>
                {doc.file_url && (
                  <a
                    href={doc.file_url}
                    target="_blank"
                    rel="noreferrer"
                    className="p-1.5 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50"
                    title={doc.file_name}
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );

  function onNavigateToSettings() {
    // Dispatch a custom event the shell/router listens for; fall back to hash navigation.
    const evt = new CustomEvent("factory:nav", { detail: "f-settings" });
    window.dispatchEvent(evt);
  }
}

function InfoRow({
  icon: Icon,
  label,
  value,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-3 py-2.5">
      <Icon className="w-4 h-4 text-secondary-400 shrink-0" />
      <div className="flex-1 min-w-0 flex items-center justify-between gap-3">
        <dt className="text-xs font-600 text-secondary-500 uppercase tracking-wide">{label}</dt>
        <dd className="text-sm font-600 text-secondary-900 truncate text-end">{value || "—"}</dd>
      </div>
    </div>
  );
}
