import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useLang } from "@/context/LanguageContext";
import { useCountry } from "@/context/CountryContext";
import { ProductCard, FactoryCard, CategoryCard, BrandCard } from "@/components/marketplace/cards";
import type { Product, Profile, Category, Brand } from "@/lib/types";
import { Search, ArrowRight, Sparkles } from "lucide-react";

type ProductRow = Product & {
  factory: { company_name: string; country_id: string | null } | null;
  category: { name: string } | null;
  brand: { name: string } | null;
  unit: { name: string } | null;
};

interface HomePageProps {
  onNavigate: (page: string, params?: Record<string, string>) => void;
}

export default function HomePage({ onNavigate }: HomePageProps) {
  const { t, lang, dir } = useLang();
  const { activeCountry } = useCountry();
  const selectedCountry = activeCountry?.id ?? null;

  const [search, setSearch] = useState("");
  const [featured, setFeatured] = useState<ProductRow[]>([]);
  const [newArrivals, setNewArrivals] = useState<ProductRow[]>([]);
  const [categories, setCategories] = useState<(Category & { _count?: number })[]>([]);
  const [factories, setFactories] = useState<Profile[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [factoryCounts, setFactoryCounts] = useState<Record<string, number>>({});
  const [categoryCounts, setCategoryCounts] = useState<Record<string, number>>({});
  const [brandCounts, setBrandCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        // Featured products (8) — by view_count desc as a proxy for featured
        let featQuery = supabase
          .from("products")
          .select(
            "*, factory:profiles!factory_id(company_name, country_id), category:categories(name), brand:brands(name), unit:product_units(name)"
          )
          .eq("is_active", true)
          .eq("status", "active")
          .order("view_count", { ascending: false })
          .limit(8);
        if (selectedCountry) featQuery = featQuery.eq("factory.country_id", selectedCountry);
        const { data: featData, error: featErr } = await featQuery;

        // New arrivals (8) — most recent
        let newQuery = supabase
          .from("products")
          .select(
            "*, factory:profiles!factory_id(company_name, country_id), category:categories(name), brand:brands(name), unit:product_units(name)"
          )
          .eq("is_active", true)
          .eq("status", "active")
          .order("created_at", { ascending: false })
          .limit(8);
        if (selectedCountry) newQuery = newQuery.eq("factory.country_id", selectedCountry);
        const { data: newData, error: newErr } = await newQuery;

        // Categories with product counts
        let catQuery = supabase
          .from("categories")
          .select("*")
          .eq("is_active", true)
          .order("display_order", { ascending: true });
        if (selectedCountry) catQuery = catQuery.eq("country_id", selectedCountry);
        const { data: catData, error: catErr } = await catQuery;

        // Top factories (6 with most products) — we'll fetch approved factories then count
        let facQuery = supabase
          .from("profiles")
          .select("*")
          .eq("account_type", "factory")
          .eq("approval_status", "approved")
          .order("created_at", { ascending: false })
          .limit(6);
        if (selectedCountry) facQuery = facQuery.eq("country_id", selectedCountry);
        const { data: facData, error: facErr } = await facQuery;

        // Top brands
        let brandQuery = supabase
          .from("brands")
          .select("*")
          .eq("is_active", true)
          .order("display_order", { ascending: true })
          .limit(12);
        const { data: brandData, error: brandErr } = await brandQuery;

        if (featErr) throw featErr;
        if (newErr) throw newErr;
        if (catErr) throw catErr;
        if (facErr) throw facErr;
        if (brandErr) throw brandErr;

        const facIds = (facData as Profile[] | null)?.map((f) => f.id) ?? [];
        const catIds = (catData as Category[] | null)?.map((c) => c.id) ?? [];
        const brandIds = (brandData as Brand[] | null)?.map((b) => b.id) ?? [];

        // Product counts per factory / category / brand — single batch query
        let countsQuery = supabase
          .from("products")
          .select("factory_id, category_id, brand_id")
          .eq("is_active", true)
          .eq("status", "active");
        const { data: countsData } = await countsQuery;
        const rows = (countsData as { factory_id: string | null; category_id: string | null; brand_id: string | null }[] | null) ?? [];
        const fCounts: Record<string, number> = {};
        const cCounts: Record<string, number> = {};
        const bCounts: Record<string, number> = {};
        for (const r of rows) {
          if (r.factory_id) fCounts[r.factory_id] = (fCounts[r.factory_id] ?? 0) + 1;
          if (r.category_id) cCounts[r.category_id] = (cCounts[r.category_id] ?? 0) + 1;
          if (r.brand_id) bCounts[r.brand_id] = (bCounts[r.brand_id] ?? 0) + 1;
        }

        if (!active) return;
        setFeatured((featData as ProductRow[]) ?? []);
        setNewArrivals((newData as ProductRow[]) ?? []);
        setCategories((catData as (Category & { _count?: number })[]) ?? []);
        setFactories((facData as Profile[]) ?? []);
        setBrands((brandData as Brand[]) ?? []);
        setFactoryCounts(fCounts);
        setCategoryCounts(cCounts);
        setBrandCounts(bCounts);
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

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 lg:px-6 py-16">
        <div className="flex flex-col items-center justify-center gap-4 py-20">
          <div className="w-10 h-10 border-2 border-primary-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-secondary-400">{t("common.loading")}</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-7xl mx-auto px-4 lg:px-6 py-16">
        <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
          <p className="text-secondary-600 font-600">{error}</p>
          <button
            onClick={() => window.location.reload()}
            className="px-4 py-2 rounded-lg bg-primary-600 text-white text-sm font-600 hover:bg-primary-700 transition-colors"
          >
            {t("common.retry")}
          </button>
        </div>
      </div>
    );
  }

  const SectionHeader = ({ title, onMore }: { title: string; onMore?: () => void }) => (
    <div className="flex items-center justify-between mb-5">
      <h2 className="font-display font-800 text-xl sm:text-2xl text-secondary-900">{title}</h2>
      {onMore && (
        <button onClick={onMore} className="text-sm font-600 text-primary-600 hover:text-primary-700 flex items-center gap-1">
          {t("market.viewAll")}
          <ArrowRight className={`w-4 h-4 ${dir === "rtl" ? "rotate-180" : ""}`} />
        </button>
      )}
    </div>
  );

  return (
    <div className="bg-secondary-50" dir={dir}>
      {/* ---------- Welcome bar ---------- */}
      <section className="bg-gradient-to-br from-primary-600 to-primary-800">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 py-10 lg:py-12">
          <div className="flex flex-col lg:flex-row lg:items-center gap-6">
            <div className="flex-1">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-white/90 text-xs font-600 mb-3">
                <Sparkles className="w-3.5 h-3.5" />
                {t("market.tagline")}
              </div>
              <h1 className="font-display font-800 text-white text-2xl sm:text-3xl lg:text-4xl leading-tight">
                {t("market.welcomeTitle")}
              </h1>
              <p className="text-white/80 text-sm sm:text-base mt-3 max-w-2xl leading-relaxed">{t("market.welcomeSub")}</p>
            </div>
            <form onSubmit={onSearchSubmit} className="w-full lg:w-auto lg:min-w-[340px]">
              <div className="relative">
                <Search className={`absolute top-1/2 -translate-y-1/2 ${dir === "rtl" ? "right-3" : "left-3"} w-5 h-5 text-secondary-400`} />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t("market.searchPlaceholder")}
                  className={`w-full h-12 bg-white rounded-xl text-sm font-500 text-secondary-900 placeholder:text-secondary-400 ${dir === "rtl" ? "pr-11 pl-4 text-right" : "pl-11 pr-4"} focus:outline-none focus:ring-2 focus:ring-white/40 shadow-lg`}
                />
              </div>
            </form>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 lg:px-6 py-10 lg:py-14 space-y-12 lg:space-y-16">
        {/* ---------- Featured products ---------- */}
        {featured.length > 0 && (
          <section>
            <SectionHeader title={t("market.featuredProducts")} onMore={() => onNavigate("mp-catalog")} />
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {featured.map((p) => (
                <ProductCard key={p.id} product={p} onNavigate={onNavigate} />
              ))}
            </div>
          </section>
        )}

        {/* ---------- New arrivals ---------- */}
        {newArrivals.length > 0 && (
          <section>
            <SectionHeader title={t("market.newArrivals")} onMore={() => onNavigate("mp-catalog")} />
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {newArrivals.map((p) => (
                <ProductCard key={p.id} product={p} onNavigate={onNavigate} />
              ))}
            </div>
          </section>
        )}

        {/* ---------- Categories ---------- */}
        {categories.length > 0 && (
          <section>
            <SectionHeader title={t("market.categories")} onMore={() => onNavigate("mp-categories")} />
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
              {categories.slice(0, 12).map((c) => {
                const name = lang === "ar" && c.name_ar ? c.name_ar : c.name;
                return <CategoryCard key={c.id} id={c.id} name={name} icon={c.icon ?? undefined} count={categoryCounts[c.id] ?? 0} onNavigate={onNavigate} />;
              })}
            </div>
          </section>
        )}

        {/* ---------- Top factories ---------- */}
        {factories.length > 0 && (
          <section>
            <SectionHeader title={t("market.topFactories")} onMore={() => onNavigate("mp-factories")} />
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {factories.map((f) => (
                <FactoryCard key={f.id} factory={f} productCount={factoryCounts[f.id] ?? 0} onNavigate={onNavigate} />
              ))}
            </div>
          </section>
        )}

        {/* ---------- Brands strip ---------- */}
        {brands.length > 0 && (
          <section>
            <SectionHeader title={t("market.topBrands")} onMore={() => onNavigate("mp-brands")} />
            <div className="flex gap-3 overflow-x-auto scrollbar-thin pb-2 -mx-1 px-1">
              {brands.map((b) => {
                const name = lang === "ar" && b.name_ar ? b.name_ar : b.name;
                return (
                  <div key={b.id} className="shrink-0 w-36 sm:w-40">
                    <BrandCard id={b.id} name={name} count={brandCounts[b.id] ?? 0} onNavigate={onNavigate} />
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* ---------- Empty fallback ---------- */}
        {featured.length === 0 && newArrivals.length === 0 && categories.length === 0 && factories.length === 0 && (
          <div className="flex flex-col items-center justify-center gap-3 py-20 text-center">
            <div className="w-14 h-14 rounded-full bg-secondary-100 flex items-center justify-center">
              <Search className="w-7 h-7 text-secondary-400" />
            </div>
            <p className="text-secondary-600 font-600">{t("market.noResults")}</p>
            <button onClick={() => onNavigate("mp-catalog")} className="text-sm font-600 text-primary-600 hover:text-primary-700">
              {t("market.exploreProducts")}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
