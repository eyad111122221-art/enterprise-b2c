import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import type { MerchantSettings, Country, Governorate, City, ApprovalStatus } from "@/lib/types";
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
  ShieldCheck,
  Settings as SettingsIcon,
  ShieldAlert,
  CheckCircle2,
  XCircle,
  ExternalLink,
} from "lucide-react";

interface MerchantProfilePageProps {
  onNavigate?: (section: string) => void;
}

export default function MerchantProfilePage({ onNavigate }: MerchantProfilePageProps) {
  const { profile, merchantEmployee } = useAuth();
  const { t } = useLang();
  const merchantId = profile?.account_type === "merchant" ? profile.id : merchantEmployee?.merchant_id;
  // For employees, load the owner's profile as the merchant profile.
  const effectiveMerchantId = merchantId ?? profile?.id ?? "";

  const [settings, setSettings] = useState<MerchantSettings | null>(null);
  const [ownerProfile, setOwnerProfile] = useState<typeof profile | null>(null);
  const [country, setCountry] = useState<Country | null>(null);
  const [governorate, setGovernorate] = useState<Governorate | null>(null);
  const [city, setCity] = useState<City | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!effectiveMerchantId) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const [settingsRes, ownerRes] = await Promise.all([
          supabase.from("merchant_settings").select("*").eq("merchant_id", effectiveMerchantId).maybeSingle(),
          // For employees, fetch the owner's profile; for owners use the current profile.
          profile?.account_type === "merchant"
            ? Promise.resolve({ data: profile, error: null })
            : supabase.from("profiles").select("*").eq("id", effectiveMerchantId).maybeSingle(),
        ]);
        if (!active) return;
        if (settingsRes.error) throw settingsRes.error;
        if ("error" in ownerRes && ownerRes.error) throw ownerRes.error;
        setSettings((settingsRes.data as MerchantSettings) ?? null);
        setOwnerProfile((ownerRes.data as typeof profile) ?? null);
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [effectiveMerchantId]);

  // Resolve location names
  useEffect(() => {
    let active = true;
    (async () => {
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

  const displayProfile = profile?.account_type === "merchant" ? profile : ownerProfile;

  if (loading) {
    return (
      <div>
        <PageHeader title={t("merchant.profile")} description={t("merchant.profileSub")} />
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
        <PageHeader title={t("merchant.profile")} description={t("merchant.profileSub")} />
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

  const companyName = settings?.company_name_ar || displayProfile?.company_name || displayProfile?.full_name || displayProfile?.email || "—";
  const approvalStatus: ApprovalStatus = displayProfile?.approval_status ?? "pending";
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

  const locationParts = [city?.name, governorate?.name, country?.name].filter(Boolean);
  const addressLine = settings?.address || displayProfile?.address;

  const infoRows: { icon: React.ComponentType<{ className?: string }>; label: string; value: React.ReactNode }[] = [
    { icon: Mail, label: t("common.email"), value: displayProfile?.email ?? "—" },
    { icon: Phone, label: t("common.phone"), value: settings?.phone || displayProfile?.phone || "—" },
    { icon: Globe, label: t("auth.website"), value: settings?.website || displayProfile?.website || "—" },
    { icon: Building2, label: t("auth.companyType"), value: displayProfile?.company_type || "—" },
    { icon: FileText, label: t("auth.businessLicense"), value: displayProfile?.business_license || "—" },
    { icon: FileText, label: t("auth.taxId"), value: settings?.tax_number || displayProfile?.tax_id || "—" },
  ];

  return (
    <div>
      <PageHeader
        title={t("merchant.profile")}
        description={t("merchant.profileSub")}
        action={
          <Button size="sm" variant="outline" onClick={() => onNavigate?.("m-settings")}>
            <SettingsIcon className="w-4 h-4" /> {t("merchant.settings")}
          </Button>
        }
      />

      {/* Hero card */}
      <div className="bg-white rounded-2xl border border-secondary-200 p-5 mb-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-accent-500 to-accent-700 flex items-center justify-center shrink-0 overflow-hidden">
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
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Contact & business info */}
        <div className="bg-white rounded-2xl border border-secondary-200 p-5">
          <h3 className="font-display font-700 text-secondary-900 mb-4 flex items-center gap-2">
            <Building2 className="w-4 h-4 text-accent-600" /> {t("auth.companyName")}
          </h3>
          <dl className="divide-y divide-secondary-100">
            <InfoRow icon={Building2} label={t("auth.companyName")} value={displayProfile?.company_name || companyName} />
            <InfoRow icon={Building2} label={t("common.fullName")} value={displayProfile?.full_name || "—"} />
            {infoRows.map((r) => (
              <InfoRow key={r.label} icon={r.icon} label={r.label} value={r.value} />
            ))}
            {settings?.commercial_reg && (
              <InfoRow icon={FileText} label={t("auth.businessLicense")} value={settings.commercial_reg} />
            )}
          </dl>
        </div>

        {/* Location + verification */}
        <div className="space-y-5">
          {/* Location */}
          <div className="bg-white rounded-2xl border border-secondary-200 p-5">
            <h3 className="font-display font-700 text-secondary-900 mb-4 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-accent-600" /> {t("auth.address")}
            </h3>
            {locationParts.length === 0 && !addressLine ? (
              <p className="text-sm text-secondary-400">—</p>
            ) : (
              <div className="space-y-2 text-sm text-secondary-700">
                {addressLine && <p className="flex items-start gap-2"><MapPin className="w-4 h-4 text-secondary-400 mt-0.5 shrink-0" />{addressLine}</p>}
                {locationParts.length > 0 && (
                  <p className="text-secondary-500">{locationParts.join(", ")}</p>
                )}
              </div>
            )}
          </div>

          {/* Verification status */}
          <div className="bg-white rounded-2xl border border-secondary-200 p-5">
            <h3 className="font-display font-700 text-secondary-900 mb-4 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-accent-600" /> {t("merchant.verificationStatus")}
            </h3>
            <div className="space-y-3">
              <div className="flex items-center gap-3 p-3 rounded-xl bg-secondary-50 border border-secondary-200">
                {approvalStatus === "approved" ? (
                  <CheckCircle2 className="w-5 h-5 text-success-600 shrink-0" />
                ) : (
                  <XCircle className="w-5 h-5 text-warning-600 shrink-0" />
                )}
                <div className="flex-1">
                  <p className="text-sm font-600 text-secondary-800">{t(approvalKey)}</p>
                  <p className="text-xs text-secondary-500">{t("merchant.profileSub")}</p>
                </div>
                <Badge tone={approvalTone} dot>
                  {t(approvalKey)}
                </Badge>
              </div>
              {settings?.website && (
                <a
                  href={settings.website}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-2 text-sm text-primary-600 hover:text-primary-700"
                >
                  <ExternalLink className="w-4 h-4" /> {settings.website}
                </a>
              )}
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
