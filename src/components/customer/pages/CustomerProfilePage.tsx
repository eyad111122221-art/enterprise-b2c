import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { supabase } from "@/lib/supabase";
import { formatDate } from "@/lib/formatUtils";
import type { Country, Governorate, City } from "@/lib/types";
import { PageHeader, ErrorState } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import {
  Mail,
  Phone,
  MapPin,
  Calendar,
  Settings as SettingsIcon,
  ShieldCheck,
} from "lucide-react";

interface CustomerProfilePageProps {
  onNavigate?: (section: string) => void;
}

export default function CustomerProfilePage({ onNavigate }: CustomerProfilePageProps) {
  const { profile } = useAuth();
  const { t, lang } = useLang();

  const [country, setCountry] = useState<Country | null>(null);
  const [governorate, setGovernorate] = useState<Governorate | null>(null);
  const [city, setCity] = useState<City | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!profile) {
        setLoading(false);
        return;
      }
      setLoading(true);
      setError(null);
      try {
        const countryId = profile.country_id;
        const govId = profile.governorate_id;
        const cityId = profile.city_id;
        if (!countryId) {
          setLoading(false);
          return;
        }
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
      } catch (e) {
        if (active) setError(e instanceof Error ? e.message : String(e));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [profile]);

  if (loading) {
    return (
      <div>
        <PageHeader title={t("customer.profile")} description={t("customer.profileSub")} />
        <div className="space-y-4">
          <div className="skeleton h-40 rounded-2xl" />
          <div className="skeleton h-64 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title={t("customer.profile")} description={t("customer.profileSub")} />
        <ErrorState message={error} />
      </div>
    );
  }

  const fullName = profile?.full_name ?? "—";
  const email = profile?.email ?? "—";
  const phone = profile?.phone || "—";
  const address = profile?.address || "—";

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

  const initials =
    (profile?.full_name || profile?.email || "C")
      .split(/\s|@/)
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0]?.toUpperCase())
      .join("") || "C";

  const locationParts = [city?.name, governorate?.name, country?.name].filter(Boolean);

  const infoRows: {
    icon: React.ComponentType<{ className?: string }>;
    label: string;
    value: React.ReactNode;
  }[] = [
    { icon: Mail, label: t("common.email"), value: email },
    { icon: Phone, label: t("common.phone"), value: phone },
    {
      icon: MapPin,
      label: t("profile.location"),
      value:
        locationParts.length > 0 || address !== "—"
          ? [address !== "—" ? address : null, ...locationParts]
              .filter(Boolean)
              .join(", ")
          : "—",
    },
  ];

  return (
    <div>
      <PageHeader
        title={t("customer.profile")}
        description={t("customer.profileSub")}
        action={
          <Button
            size="sm"
            variant="outline"
            onClick={() => onNavigate?.("cu-settings")}
          >
            <SettingsIcon className="w-4 h-4" /> {t("customer.settings")}
          </Button>
        }
      />

      {/* Hero card with avatar placeholder + approval status */}
      <div className="bg-white rounded-2xl border border-secondary-200 p-5 mb-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-accent-400 to-accent-600 flex items-center justify-center shrink-0 text-white font-display text-2xl font-800 select-none">
            {initials}
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="font-display text-lg font-800 text-secondary-900 truncate">
              {fullName}
            </h2>
            <p className="text-sm text-secondary-500 mt-0.5 truncate">{email}</p>
            <div className="flex flex-wrap items-center gap-2 mt-3">
              <Badge tone={approvalTone} dot>
                {t(approvalKey)}
              </Badge>
              {profile?.is_active && (
                <Badge tone="success" dot>
                  {t("approvals.approved")}
                </Badge>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Personal information */}
        <div className="bg-white rounded-2xl border border-secondary-200 p-5">
          <h3 className="font-display font-700 text-secondary-900 mb-4 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-primary-600" /> {t("profile.personalInfo")}
          </h3>
          <dl className="divide-y divide-secondary-100">
            <InfoRow
              icon={Calendar}
              label={t("customer.memberSince")}
              value={profile?.created_at ? formatDate(profile.created_at, lang) : "—"}
            />
            {infoRows.map((r) => (
              <InfoRow key={r.label} icon={r.icon} label={r.label} value={r.value} />
            ))}
          </dl>
        </div>

        {/* Account status */}
        <div className="bg-white rounded-2xl border border-secondary-200 p-5">
          <h3 className="font-display font-700 text-secondary-900 mb-4 flex items-center gap-2">
            <SettingsIcon className="w-4 h-4 text-primary-600" /> {t("customer.settings")}
          </h3>
          <div className="space-y-3">
            <div className="flex items-center justify-between p-3 rounded-xl bg-secondary-50 border border-secondary-200">
              <span className="text-sm font-600 text-secondary-700">
                {t("customer.languagePref")}
              </span>
              <Badge tone="primary">
                {profile?.preferred_language === "ar"
                  ? t("customer.arabic")
                  : t("customer.english")}
              </Badge>
            </div>
            <div className="flex items-center justify-between p-3 rounded-xl bg-secondary-50 border border-secondary-200">
              <span className="text-sm font-600 text-secondary-700">
                {t("customer.profile")}
              </span>
              <Badge tone={approvalTone} dot>
                {t(approvalKey)}
              </Badge>
            </div>
            <Button
              variant="outline"
              size="md"
              className="w-full"
              onClick={() => onNavigate?.("cu-settings")}
            >
              <SettingsIcon className="w-4 h-4" />
              {t("customer.settings")}
            </Button>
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
        <dt className="text-xs font-600 text-secondary-500 uppercase tracking-wide">
          {label}
        </dt>
        <dd className="text-sm font-600 text-secondary-900 truncate text-end">
          {value || "—"}
        </dd>
      </div>
    </div>
  );
}
