import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useLang } from "@/context/LanguageContext";
import { useCountry } from "@/context/CountryContext";
import { ProductCard, FactoryCard, CategoryCard } from "@/components/marketplace/cards";
import type { Product, Profile, Category } from "@/lib/types";
import {
  Search,
  Factory,
  Package,
  GitCompare,
  ArrowRight,
  Users,
  Boxes,
  Grid3x3,
  Sparkles,
  TrendingUp,
} from "lucide-react";

type ProductRow = Product & {
  factory: { company_name: string; country_id: string | null } | null;
  category: { name: string } | null;
  brand: { name: string } | null;
  unit: { name: string } | null;
};

interface LandingPageProps {
  onNavigate: (page: string, params?: Record<string, string>) => void;
}

export default function LandingPage({ onNavigate }: LandingPageProps) {
  const { t, lang, dir } = useLang();
  const { activeCountry } = useCountry();
  const selectedCountry = activeCountry?.id ?? null;

  const [search, setSearch] = useState("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [factories, setFactories] = useState<Profile[]>([]);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [factoryCounts, setFactoryCounts] = useState<Record<string, number>>({});
  const [stats, setStats] = useState({ factories: 0, products: 0, categories: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);

      try {
        // Featured categories (limit 6)
        let catQuery = supabase
          .from("categories")
          .select("*")
          .eq("is_active", true)
          .order("display_order", { ascending: true })
          .limit(6);
        if (selectedCountry) catQuery = catQuery.eq("country_id", selectedCountry);
        const { data: catData, error: catErr } = await catQuery;

        // Approved factories (limit 6)
        let facQuery = supabase
          .from("profiles")
          .select("*")
          .eq("account_type", "factory")
          .eq("approval_status", "approved")
          .order("created_at", { ascending: false })
          .limit(6);
        if (selectedCountry) facQuery = facQuery.eq("country_id", selectedCountry);
        const { data: facData, error: facErr } = await facQuery;

        // Active products with joins (limit 8)
        let prodQuery = supabase
          .from("products")
          .select(
            "*, factory:profiles!factory_id(company_name, country_id), category:categories(name), brand:brands(name), unit:product_units(name)"
          )
          .eq("is_active", true)
          .eq("status", "active")
          .order("created_at", { ascending: false })
          .limit(8);
        if (selectedCountry) {
          prodQuery = prodQuery.eq("factory.country_id", selectedCountry);
        }
        const { data: prodData, error: prodErr } = await prodQuery;

        // Real stats counts
        const { count: factoryCount } = await supabase
          .from("profiles")
          .select("*", { count: "exact", head: true })
          .eq("account_type", "factory")
          .eq("approval_status", "approved");

        const { count: productCount } = await supabase
          .from("products")
          .select("*", { count: "exact", head: true })
          .eq("is_active", true)
          .eq("status", "active");

        const { count: categoryCount } = await supabase
          .from("categories")
          .select("*", { count: "exact", head: true })
          .eq("is_active", true);

        // Product counts per factory (single query, count in frontend)
        const facIds = (facData as Profile[] | null)?.map((f) => f.id) ?? [];
        let countsMap: Record<string, number> = {};
        if (facIds.length) {
          const { data: pcData } = await supabase
            .from("products")
            .select("factory_id")
            .eq("is_active", true)
            .eq("status", "active")
            .in("factory_id", facIds);
          countsMap = (pcData as { factory_id: string }[] | null)?.reduce<Record<string, number>>(
            (acc, r) => {
              if (r.factory_id) acc[r.factory_id] = (acc[r.factory_id] ?? 0) + 1;
              return acc;
            },
            {}
          ) ?? {};
        }

        if (catErr) throw catErr;
        if (facErr) throw facErr;
        if (prodErr) throw prodErr;

        if (!active) return;
        setCategories((catData as Category[]) ?? []);
        setFactories((facData as Profile[]) ?? []);
        setProducts((prodData as ProductRow[]) ?? []);
        setFactoryCounts(countsMap);
        setStats({
          factories: factoryCount ?? 0,
          products: productCount ?? 0,
          categories: categoryCount ?? 0,
        });
      } catch (e) {
        if (!active) return;
        setError(e instanceof Error ? e.message : t("error.generic"));
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCountry]);

  const onSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onNavigate("mp-catalog", search ? { q: search } : undefined);
  };

  const num = (n: number) => new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US").format(n);

  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4">
        <div className="w-10 h-10 border-2 border-primary-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-secondary-400">{t("common.loading")}</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4 px-4 text-center">
        <div className="w-14 h-14 rounded-full bg-error-50 flex items-center justify-center">
          <Package className="w-7 h-7 text-error-500" />
        </div>
        <p className="text-secondary-600 font-600">{error}</p>
        <button
          onClick={() => window.location.reload()}
          className="px-4 py-2 rounded-lg bg-primary-600 text-white text-sm font-600 hover:bg-primary-700 transition-colors"
        >
          {t("common.retry")}
        </button>
      </div>
    );
  }

  return (
    <div className="bg-secondary-50" dir={dir}>
      {/* ---------- Hero ---------- */}
      <section className="relative overflow-hidden bg-gradient-to-br from-primary-600 via-primary-700 to-primary-900">
        <div className="absolute inset-0 opacity-10" style={{ backgroundImage: "radial-gradient(circle at 20% 20%, white 1px, transparent 1px)", backgroundSize: "32px 32px" }} />
        <div className="relative max-w-7xl mx-auto px-4 lg:px-6 py-16 lg:py-24">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 backdrop-blur-sm text-white/90 text-xs font-600 mb-5">
              <Sparkles className="w-3.5 h-3.5" />
              {t("market.tagline")}
            </span>
            <h1 className="font-display font-800 text-white text-3xl sm:text-4xl lg:text-5xl leading-tight">
              {t("market.heroTitle")}
            </h1>
            <p className="text-white/80 text-base sm:text-lg mt-4 leading-relaxed">
              {t("market.heroSub")}
            </p>

            {/* Search bar */}
            <form onSubmit={onSearchSubmit} className="mt-7 flex gap-2 max-w-2xl">
              <div className="relative flex-1">
                <Search className={`absolute top-1/2 -translate-y-1/2 ${dir === "rtl" ? "right-3" : "left-3"} w-5 h-5 text-secondary-400`} />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t("market.searchPlaceholder")}
                  className={`w-full h-12 bg-white rounded-xl text-sm font-500 text-secondary-900 placeholder:text-secondary-400 ${dir === "rtl" ? "pr-11 pl-4 text-right" : "pl-11 pr-4"} focus:outline-none focus:ring-2 focus:ring-white/40 shadow-lg`}
                />
              </div>
              <button
                type="submit"
                className="h-12 px-5 rounded-xl bg-white text-primary-700 text-sm font-700 hover:bg-primary-50 transition-colors flex items-center gap-2 shadow-lg"
              >
                {t("market.search")}
                <ArrowRight className={`w-4 h-4 ${dir === "rtl" ? "rotate-180" : ""}`} />
              </button>
            </form>

            {/* CTA buttons */}
            <div className="mt-6 flex flex-wrap gap-3">
              <button
                onClick={() => onNavigate("mp-factories")}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white text-primary-700 text-sm font-700 hover:bg-primary-50 transition-colors shadow-sm"
              >
                <Factory className="w-4 h-4" />
                {t("market.browseFactories")}
              </button>
              <button
                onClick={() => onNavigate("mp-catalog")}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-500/30 backdrop-blur-sm text-white border border-white/30 text-sm font-700 hover:bg-primary-500/50 transition-colors"
              >
                <Package className="w-4 h-4" />
                {t("market.exploreProducts")}
              </button>
              <button
                onClick={() => onNavigate("mp-signin")}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-accent-500 text-white text-sm font-700 hover:bg-accent-600 transition-colors shadow-sm"
              >
                <Factory className="w-4 h-4" />
                {t("market.joinAsFactory")}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Stats bar ---------- */}
      <section className="bg-white border-b border-secondary-200">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 py-6 grid grid-cols-3 gap-4">
          {[
            { icon: Users, label: t("market.factories"), value: stats.factories },
            { icon: Boxes, label: t("market.products"), value: stats.products },
            { icon: Grid3x3, label: t("market.categories"), value: stats.categories },
          ].map((s, i) => {
            const Icon = s.icon;
            return (
              <div key={i} className="flex items-center gap-3 sm:gap-4">
                <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5 sm:w-6 sm:h-6" />
                </div>
                <div className="min-w-0">
                  <p className="font-800 text-xl sm:text-2xl text-secondary-900 leading-tight">{num(s.value)}</p>
                  <p className="text-xs sm:text-sm text-secondary-400 truncate">{s.label}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* ---------- How It Works ---------- */}
      <section className="max-w-7xl mx-auto px-4 lg:px-6 py-14 lg:py-20">
        <div className="text-center mb-10">
          <h2 className="font-display font-800 text-2xl sm:text-3xl text-secondary-900">{t("market.howItWorks")}</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            { icon: Search, title: t("market.step1Title"), desc: t("market.step1Desc") },
            { icon: GitCompare, title: t("market.step2Title"), desc: t("market.step2Desc") },
            { icon: Factory, title: t("market.step3Title"), desc: t("market.step3Desc") },
          ].map((step, i) => {
            const Icon = step.icon;
            return (
              <div key={i} className="relative bg-white rounded-2xl border border-secondary-200 p-6 text-center hover:shadow-elev transition-all duration-300">
                <div className="absolute -top-3 -end-3 w-7 h-7 rounded-full bg-primary-600 text-white text-xs font-700 flex items-center justify-center shadow">
                  {i + 1}
                </div>
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary-400 to-primary-600 text-white flex items-center justify-center mx-auto mb-4">
                  <Icon className="w-7 h-7" />
                </div>
                <h3 className="font-700 text-secondary-900 text-lg mb-2">{step.title}</h3>
                <p className="text-sm text-secondary-500 leading-relaxed">{step.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* ---------- Featured Categories ---------- */}
      {categories.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 lg:px-6 pb-14 lg:pb-20">
          <div className="flex items-center justify-between mb-6">
            <h2 className="font-display font-800 text-2xl sm:text-3xl text-secondary-900">{t("market.featuredCategories")}</h2>
            <button onClick={() => onNavigate("mp-categories")} className="text-sm font-600 text-primary-600 hover:text-primary-700 flex items-center gap-1">
              {t("market.viewAll")}
              <ArrowRight className={`w-4 h-4 ${dir === "rtl" ? "rotate-180" : ""}`} />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
            {categories.map((c) => {
              const name = lang === "ar" && c.name_ar ? c.name_ar : c.name;
              return <CategoryCard key={c.id} id={c.id} name={name} icon={c.icon ?? undefined} onNavigate={onNavigate} />;
            })}
          </div>
        </section>
      )}

      {/* ---------- Top Factories ---------- */}
      {factories.length > 0 && (
        <section className="bg-white border-y border-secondary-200">
          <div className="max-w-7xl mx-auto px-4 lg:px-6 py-14 lg:py-20">
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-display font-800 text-2xl sm:text-3xl text-secondary-900">{t("market.topFactories")}</h2>
              <button onClick={() => onNavigate("mp-factories")} className="text-sm font-600 text-primary-600 hover:text-primary-700 flex items-center gap-1">
                {t("market.viewAll")}
                <ArrowRight className={`w-4 h-4 ${dir === "rtl" ? "rotate-180" : ""}`} />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {factories.map((f) => (
                <FactoryCard key={f.id} factory={f} productCount={factoryCounts[f.id] ?? 0} onNavigate={onNavigate} />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ---------- Featured Products ---------- */}
      {products.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 lg:px-6 py-14 lg:py-20">
          <div className="flex items-center justify-between mb-6">
            <h2 className="font-display font-800 text-2xl sm:text-3xl text-secondary-900">{t("market.featuredProducts")}</h2>
            <button onClick={() => onNavigate("mp-catalog")} className="text-sm font-600 text-primary-600 hover:text-primary-700 flex items-center gap-1">
              {t("market.viewAll")}
              <ArrowRight className={`w-4 h-4 ${dir === "rtl" ? "rotate-180" : ""}`} />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} onNavigate={onNavigate} />
            ))}
          </div>
        </section>
      )}

      {/* ---------- CTA ---------- */}
      <section className="bg-gradient-to-br from-accent-500 to-accent-700">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 py-14 lg:py-20 text-center">
          <TrendingUp className="w-12 h-12 text-white/90 mx-auto mb-4" />
          <h2 className="font-display font-800 text-white text-2xl sm:text-3xl lg:text-4xl">{t("market.joinAsFactory")}</h2>
          <p className="text-white/80 mt-3 max-w-2xl mx-auto text-sm sm:text-base leading-relaxed">{t("market.heroSub")}</p>
          <div className="mt-7 flex flex-wrap gap-3 justify-center">
            <button
              onClick={() => onNavigate("mp-signin")}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white text-accent-700 text-sm font-700 hover:bg-accent-50 transition-colors shadow-lg"
            >
              <Factory className="w-4 h-4" />
              {t("market.joinAsFactory")}
            </button>
            <button
              onClick={() => onNavigate("mp-signin")}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white/15 backdrop-blur-sm text-white border border-white/30 text-sm font-700 hover:bg-white/25 transition-colors"
            >
              <Users className="w-4 h-4" />
              {t("market.joinAsMerchant")}
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
