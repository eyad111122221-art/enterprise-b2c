import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useLang } from "@/context/LanguageContext";
import { ProductCard } from "@/components/marketplace/cards";
import type { Product, Profile, Country, Governorate, City } from "@/lib/types";
import {
  ArrowLeft,
  ArrowRight,
  MapPin,
  Globe,
  Phone,
  Building2,
  FileText,
  BadgeCheck,
  Package,
  ChevronRight,
  Home,
  Factory,
  AlertCircle,
  Loader2,
} from "lucide-react";

type FactoryProduct = Omit<Product, "category" | "brand" | "unit" | "currency"> & {
  factory: { company_name: string } | null;
  category: { name: string } | null;
  brand: { name: string } | null;
  unit: { name: string } | null;
};

interface Props {
  factoryId: string;
  onNavigate: (page: string, params?: Record<string, string>) => void;
}

export default function FactoryProfilePage({ factoryId, onNavigate }: Props) {
  const { t, lang, dir } = useLang();
  const BackIcon = dir === "rtl" ? ArrowRight : ArrowLeft;

  const [factory, setFactory] = useState<Profile | null>(null);
  const [products, setProducts] = useState<FactoryProduct[]>([]);
  const [location, setLocation] = useState<{
    country?: Country | null;
    governorate?: Governorate | null;
    city?: City | null;
  }>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);

    (async () => {
      const { data: fac, error: facErr } = await supabase
        .from("profiles")
        .select("*")
        .eq("id", factoryId)
        .eq("account_type", "factory")
        .eq("approval_status", "approved")
        .maybeSingle();

      if (!active) return;

      if (facErr || !fac) {
        setError(true);
        setLoading(false);
        return;
      }

      setFactory(fac as Profile);

      // Resolve location names in parallel with products
      const [locRes, prodRes] = await Promise.all([
        (async () => {
          const ids: string[] = [];
          if (fac.country_id) ids.push(fac.country_id);
          if (fac.governorate_id) ids.push(fac.governorate_id);
          if (fac.city_id) ids.push(fac.city_id);
          if (ids.length === 0) return {};

          const [countries, governorates, cities] = await Promise.all([
            fac.country_id
              ? supabase.from("countries").select("*").eq("id", fac.country_id).maybeSingle()
              : Promise.resolve({ data: null }),
            fac.governorate_id
              ? supabase.from("governorates").select("*").eq("id", fac.governorate_id).maybeSingle()
              : Promise.resolve({ data: null }),
            fac.city_id
              ? supabase.from("cities").select("*").eq("id", fac.city_id).maybeSingle()
              : Promise.resolve({ data: null }),
          ]);

          return {
            country: (countries.data as Country | null) ?? null,
            governorate: (governorates.data as Governorate | null) ?? null,
            city: (cities.data as City | null) ?? null,
          };
        })(),
        supabase
          .from("products")
          .select(
            "*, factory:profiles!factory_id(company_name), category:categories(name), brand:brands(name), unit:product_units(name)"
          )
          .eq("factory_id", factoryId)
          .eq("is_active", true)
          .eq("status", "active"),
      ]);

      if (!active) return;

      setLocation(locRes);
      setProducts((prodRes.data as FactoryProduct[]) ?? []);
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [factoryId]);

  // ---- Loading state ----
  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 px-4">
        <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
        <p className="text-secondary-500 text-sm">{t("market.loading")}</p>
      </div>
    );
  }

  // ---- Error / not found state ----
  if (error || !factory) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4 px-4 text-center">
        <div className="w-16 h-16 rounded-full bg-error-50 flex items-center justify-center">
          <AlertCircle className="w-8 h-8 text-error-500" />
        </div>
        <p className="text-secondary-700 font-600">{t("market.productNotFound")}</p>
        <button
          onClick={() => onNavigate("mp-factories")}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary-600 text-white text-sm font-600 hover:bg-primary-700 transition-colors"
        >
          <BackIcon className="w-4 h-4" />
          {t("market.backToFactories")}
        </button>
      </div>
    );
  }

  const companyName = factory.company_name ?? factory.full_name ?? "—";
  const locationParts = [
    location.city?.name,
    location.governorate?.name,
    location.country?.name,
  ].filter(Boolean);
  const locationStr = locationParts.join(", ") || factory.address || "—";

  const fmt = (v: number) => new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US").format(v);

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-6 py-6">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-xs text-secondary-400 mb-5 flex-wrap">
        <button
          onClick={() => onNavigate("mp-home")}
          className="flex items-center gap-1 hover:text-primary-600 transition-colors"
        >
          <Home className="w-3.5 h-3.5" />
          {t("market.home")}
        </button>
        <ChevronRight className={`w-3.5 h-3.5 ${dir === "rtl" ? "rotate-180" : ""}`} />
        <button
          onClick={() => onNavigate("mp-factories")}
          className="flex items-center gap-1 hover:text-primary-600 transition-colors"
        >
          <Factory className="w-3.5 h-3.5" />
          {t("market.factories")}
        </button>
        <ChevronRight className={`w-3.5 h-3.5 ${dir === "rtl" ? "rotate-180" : ""}`} />
        <span className="text-secondary-700 font-600 truncate max-w-[200px]">{companyName}</span>
      </nav>

      {/* Back link */}
      <button
        onClick={() => onNavigate("mp-factories")}
        className="inline-flex items-center gap-2 text-sm text-secondary-500 hover:text-primary-600 transition-colors mb-6"
      >
        <BackIcon className="w-4 h-4" />
        {t("market.backToFactories")}
      </button>

      {/* Hero section */}
      <div className="bg-gradient-to-br from-primary-500 via-primary-600 to-primary-800 rounded-2xl p-6 lg:p-8 text-white shadow-lg mb-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
          {/* Logo placeholder */}
          <div className="w-20 h-20 lg:w-24 lg:h-24 rounded-2xl bg-white/20 backdrop-blur-sm flex items-center justify-center shrink-0 ring-2 ring-white/30">
            <span className="text-3xl lg:text-4xl font-800 text-white">
              {companyName.charAt(0).toUpperCase()}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-display font-800 text-2xl lg:text-3xl">{companyName}</h1>
              {factory.approval_status === "approved" && (
                <span className="inline-flex items-center gap-1 text-xs font-600 bg-white/20 backdrop-blur-sm px-2.5 py-1 rounded-full">
                  <BadgeCheck className="w-4 h-4" />
                  {t("market.verifiedFactory")}
                </span>
              )}
            </div>
            <div className="flex items-center gap-4 mt-2 flex-wrap text-white/90 text-sm">
              {factory.company_type && (
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="w-4 h-4" />
                  {factory.company_type}
                </span>
              )}
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4" />
                {locationStr}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Package className="w-4 h-4" />
                {fmt(products.length)} {t("market.productsCount")}
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* About / info sidebar */}
        <aside className="lg:col-span-1">
          <div className="bg-white rounded-2xl border border-secondary-200 p-5 lg:sticky lg:top-24">
            <h2 className="font-700 text-secondary-900 text-base mb-4 flex items-center gap-2">
              <Building2 className="w-5 h-5 text-primary-500" />
              {t("market.aboutFactory")}
            </h2>
            <dl className="space-y-3.5">
              {factory.address && (
                <InfoRow icon={<MapPin className="w-4 h-4" />} label={t("market.location")} value={factory.address} dir={dir} />
              )}
              {factory.website && (
                <InfoRow
                  icon={<Globe className="w-4 h-4" />}
                  label={t("market.visitWebsite")}
                  value={factory.website}
                  href={factory.website}
                  dir={dir}
                />
              )}
              {factory.phone && (
                <InfoRow icon={<Phone className="w-4 h-4" />} label={t("common.phone")} value={factory.phone} dir={dir} />
              )}
              {factory.business_license && (
                <InfoRow
                  icon={<FileText className="w-4 h-4" />}
                  label={t("market.businessLicense")}
                  value={factory.business_license}
                  dir={dir}
                />
              )}
              {factory.tax_id && (
                <InfoRow
                  icon={<FileText className="w-4 h-4" />}
                  label={t("market.taxId")}
                  value={factory.tax_id}
                  dir={dir}
                />
              )}
              {factory.company_type && (
                <InfoRow
                  icon={<Building2 className="w-4 h-4" />}
                  label={t("market.companyType")}
                  value={factory.company_type}
                  dir={dir}
                />
              )}
            </dl>
          </div>
        </aside>

        {/* Products section */}
        <section className="lg:col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-700 text-secondary-900 text-lg flex items-center gap-2">
              <Package className="w-5 h-5 text-primary-500" />
              {t("market.factoryProducts")}
              <span className="text-sm font-500 text-secondary-400">({fmt(products.length)})</span>
            </h2>
          </div>

          {products.length === 0 ? (
            <div className="bg-white rounded-2xl border border-secondary-200 p-12 text-center">
              <div className="w-14 h-14 rounded-full bg-secondary-100 flex items-center justify-center mx-auto mb-3">
                <Package className="w-7 h-7 text-secondary-400" />
              </div>
              <p className="text-secondary-500 text-sm">{t("market.noFactoryProducts")}</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 lg:gap-4">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} onNavigate={onNavigate} />
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

function InfoRow({
  icon,
  label,
  value,
  href,
  dir,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  href?: string;
  dir: "ltr" | "rtl";
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="text-secondary-400 mt-0.5 shrink-0">{icon}</span>
      <div className="min-w-0 flex-1">
        <dt className="text-xs text-secondary-400 font-500">{label}</dt>
        {href ? (
          <dd className="text-sm text-secondary-700 font-600 mt-0.5">
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary-600 hover:text-primary-700 hover:underline break-all"
              dir={dir === "rtl" ? "rtl" : "ltr"}
            >
              {value}
            </a>
          </dd>
        ) : (
          <dd className="text-sm text-secondary-700 font-600 mt-0.5 break-words">{value}</dd>
        )}
      </div>
    </div>
  );
}
