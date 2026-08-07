import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { supabase } from "@/lib/supabase";
import type { DropshipperSettings, Country, Governorate, City } from "@/lib/types";
import { PageHeader } from "@/components/ui/states";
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
  ShieldCheck,
  ShieldAlert,
  Settings as SettingsIcon,
  Store,
} from "lucide-react";

interface DropshipperProfilePageProps {
  onNavigate?: (section: string) => void;
}

export default function DropshipperProfilePage({ onNavigate }: DropshipperProfilePageProps) {
  const { profile, dropshipperEmployee } = useAuth();
  const { t, lang } = useLang();

  const dropshipperId =
    profile?.account_type === "dropshipper" ? profile.id : dropshipperEmployee?.dropshipper_id;
  const effectiveId = dropshipperId ?? profile?.id ?? "";

  const [settings, setSettings] = useState<DropshipperSettings | null>(null);
  const [country, setCountry] = useState<Country | null>(null);
  const [governorate, setGovernorate] = useState<Governorate | null>(null);
  const [city, setCity] = useState<City | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!effectiveId) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const { data, error: err } = await supabase
          .from("dropshipper_settings")
          .select("*")
          .eq("dropshipper_id", effectiveId)
          .maybeSingle();
        if (!active) return;
        if (err) throw err;
        setSettings((data as DropshipperSettings) ?? null);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [effectiveId]);

  // Resolve location names
  useEffect(() => {
    let active = true;
    (async () => {
      const countryId = settings?.country_id ?? profile?.country_id;
      const govId = settings?.governorate_id ?? profile?.governorate_id;
      const cityId = settings?.city_id ?? profile?.city_id;
      if (!countryId) return;
      const { data: c } = await supabase
        .from("countries")
        .select("*")
        .eq("id", countryId)
        .maybeSingle();
      if (!active) return;
      setCountry((c as Country) ?? null);
      if (govId) {
        const { data: g } = await supabase
          .from("governorates")
          .select("*")
          .eq("id", govId)
          .maybeSingle();
        if (active) setGovernorate((g as Governorate) ?? null);
      }
      if (cityId) {
        const { data: ci } = await supabase
          .from("cities")
          .select("*")
          .eq("id", cityId)
          .maybeSingle();
        if (active) setCity((ci as City) ?? null);
      }
    })();
    return () => {
      active = false;
    };
  }, [settings, profile]);

  const goToSettings = () => {
    if (onNavigate) {
      onNavigate("d-settings");
    } else {
      const evt = new CustomEvent("dropshipper:nav", { detail: "d-settings" });
      window.dispatchEvent(evt);
    }
  };

  if (loading) {
    return (
      <div>
        <PageHeader title={t("dropshipper.profile")} description={t("dropshipper.profileSub")} />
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
        <PageHeader title={t("dropshipper.profile")} description={t("dropshipper.profileSub")} />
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

  const companyName =
    (lang === "ar" ? settings?.company_name_ar : null) ||
    profile?.company_name ||
    profile?.full_name ||
    profile?.email ||
    "—";
  const approvalStatus = profile?.approval_status ?? "pending";
  const approvalTone =
    approvalStatus === "approved"
      ? "success"
      : approvalStatus === "pending"
        ? "warning"
        : approvalStatus === "suspended"
          ? "neutral"
          : "error";
  const approvalKey =
    approvalStatus === "approved"
      ? "approvals.approved"
      : approvalStatus === "pending"
        ? "approvals.pending"
        : approvalStatus === "suspended"
          ? "approvals.suspended"
          : "approvals.rejected";

  const locationParts = [city?.name, governorate?.name, country?.name].filter(Boolean);
  const addressLine = settings?.address || profile?.address;

  const infoRows: {
    icon: React.ComponentType<{ className?: string }>;
    label: string;
    value: React.ReactNode;
  }[] = [
    { icon: Mail, label: t("common.email"), value: profile?.email ?? "—" },
    { icon: Phone, label: t("common.phone"), value: settings?.phone || profile?.phone || "—" },
    { icon: Globe, label: t("auth.website"), value: settings?.website || profile?.website || "—" },
    {
      icon: FileText,
      label: t("auth.taxId"),
      value: settings?.tax_number || profile?.tax_id || "—",
    },
    {
      icon: FileText,
      label: t("auth.businessLicense"),
      value: settings?.commercial_reg || profile?.business_license || "—",
    },
  ];

  return (
    <div>
      <PageHeader
        title={t("dropshipper.profile")}
        description={t("dropshipper.profileSub")}
        action={
          <Button size="sm" variant="outline" onClick={goToSettings}>
            <SettingsIcon className="w-4 h-4" /> {t("dropshipper.settings")}
          </Button>
        }
      />

      {/* Hero card */}
      <div className="bg-white rounded-2xl border border-secondary-200 p-5 mb-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-success-600 to-success-900 flex items-center justify-center shrink-0 overflow-hidden">
            {settings?.logo_url ? (
              <img src={settings.logo_url} alt={companyName} className="w-full h-full object-cover" />
            ) : (
              <Store className="w-8 h-8 text-white" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="font-display text-lg font-800 text-secondary-900 truncate">
              {companyName}
            </h2>
            {settings?.description && (
              <p className="text-sm text-secondary-500 mt-0.5 line-clamp-2">
                {settings.description}
              </p>
            )}
            {lang === "ar" && settings?.company_name_ar && (
              <p className="text-sm text-secondary-600 mt-0.5">{settings.company_name_ar}</p>
            )}
            <div className="flex flex-wrap items-center gap-2 mt-3">
              <Badge tone={approvalTone} dot>
                {t(approvalKey)}
              </Badge>
              <Badge tone={approvalStatus === "approved" ? "success" : "warning"} dot>
                {t("dropshipper.verificationStatus")}
              </Badge>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Business info */}
        <div className="bg-white rounded-2xl border border-secondary-200 p-5">
          <h3 className="font-display font-700 text-secondary-900 mb-4 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-success-600" /> {t("profile.businessInfo")}
          </h3>
          <dl className="divide-y divide-secondary-100">
            <InfoRow
              icon={Building2}
              label={t("auth.companyName")}
              value={profile?.company_name || companyName}
            />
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
              <MapPin className="w-4 h-4 text-success-600" /> {t("profile.location")}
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
              <ShieldCheck className="w-4 h-4 text-success-600" /> {t("dropshipper.verificationStatus")}
            </h3>
            <div className="flex items-center gap-3 p-3 rounded-xl bg-secondary-50 border border-secondary-200">
              {approvalStatus === "approved" ? (
                <CheckCircle2 className="w-5 h-5 text-success-600 shrink-0" />
              ) : (
                <ShieldAlert className="w-5 h-5 text-warning-600 shrink-0" />
              )}
              <div>
                <p className="text-sm font-600 text-secondary-800">{t(approvalKey)}</p>
                <p className="text-xs text-secondary-500">
                  {t("profile.joined")}: {new Date(profile?.created_at ?? Date.now()).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US")}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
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
