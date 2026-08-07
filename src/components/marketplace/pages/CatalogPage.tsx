import { useEffect, useState, useCallback, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { useLang } from "@/context/LanguageContext";
import { useCountry } from "@/context/CountryContext";
import { ProductCard } from "@/components/marketplace/cards";
import type { Product, Category, Brand, Profile } from "@/lib/types";
import {
  Search,
  Filter,
  X,
  ChevronDown,
  SlidersHorizontal,
  Package,
  Loader2,
} from "lucide-react";

type ProductRow = Product & {
  factory: { company_name: string; country_id: string | null } | null;
  category: { name: string } | null;
  brand: { name: string } | null;
  unit: { name: string } | null;
};

type SortKey = "newest" | "price_asc" | "price_desc" | "name_asc" | "popular";

const PAGE_SIZE = 20;

interface CatalogPageProps {
  onNavigate: (page: string, params?: Record<string, string>) => void;
  initialParams?: Record<string, string>;
}

export default function CatalogPage({ onNavigate, initialParams }: CatalogPageProps) {
  const { t, dir } = useLang();
  const { activeCountry } = useCountry();
  const selectedCountry = activeCountry?.id ?? null;

  const [search, setSearch] = useState(initialParams?.q ?? "");
  const [debouncedSearch, setDebouncedSearch] = useState(initialParams?.q ?? "");
  const [categoryId, setCategoryId] = useState(initialParams?.category ?? "");
  const [brandId, setBrandId] = useState(initialParams?.brand ?? "");
  const [factoryId, setFactoryId] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [sort, setSort] = useState<SortKey>("newest");

  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [factories, setFactories] = useState<Profile[]>([]);

  const [products, setProducts] = useState<ProductRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  // Debounce search
  useEffect(() => {
    const h = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(h);
  }, [search]);

  // Load filter option lists once
  useEffect(() => {
    let active = true;
    (async () => {
      const [
        { data: catData },
        { data: brandData },
        { data: facData },
      ] = await Promise.all([
        supabase.from("categories").select("*").eq("is_active", true).order("display_order", { ascending: true }),
        supabase.from("brands").select("*").eq("is_active", true).order("display_order", { ascending: true }),
        supabase
          .from("profiles")
          .select("*")
          .eq("account_type", "factory")
          .eq("approval_status", "approved")
          .order("company_name", { ascending: true }),
      ]);
      if (!active) return;
      setCategories((catData as Category[]) ?? []);
      setBrands((brandData as Brand[]) ?? []);
      setFactories((facData as Profile[]) ?? []);
    })();
    return () => {
      active = false;
    };
  }, []);

  // Resolve country-filtered factory ids (when selectedCountry is set)
  const countryFactoryIds = useMemo(() => {
    if (!selectedCountry) return null;
    return factories.filter((f) => f.country_id === selectedCountry).map((f) => f.id);
  }, [factories, selectedCountry]);

  const buildQuery = useCallback(
    (pageNum: number) => {
      let q = supabase
        .from("products")
        .select(
          "*, factory:profiles!factory_id(company_name, country_id), category:categories(name), brand:brands(name), unit:product_units(name)"
        )
        .eq("is_active", true)
        .eq("status", "active");

      if (debouncedSearch) q = q.or(`name.ilike.%${debouncedSearch}%,name_ar.ilike.%${debouncedSearch}%`);
      if (categoryId) q = q.eq("category_id", categoryId);
      if (brandId) q = q.eq("brand_id", brandId);
      if (factoryId) q = q.eq("factory_id", factoryId);
      if (minPrice) q = q.gte("base_price", Number(minPrice));
      if (maxPrice) q = q.lte("base_price", Number(maxPrice));

      // Country filter: restrict to factories in selected country
      if (countryFactoryIds) {
        if (countryFactoryIds.length === 0) {
          // No factories in country — return nothing
          q = q.eq("factory_id", "_________none_________");
        } else {
          q = q.in("factory_id", countryFactoryIds);
        }
      }

      // Sorting
      switch (sort) {
        case "price_asc":
          q = q.order("base_price", { ascending: true });
          break;
        case "price_desc":
          q = q.order("base_price", { ascending: false });
          break;
        case "name_asc":
          q = q.order("name", { ascending: true });
          break;
        case "popular":
          q = q.order("view_count", { ascending: false });
          break;
        case "newest":
        default:
          q = q.order("created_at", { ascending: false });
          break;
      }

      q = q.range(pageNum * PAGE_SIZE, pageNum * PAGE_SIZE + PAGE_SIZE - 1);
      return q;
    },
    [debouncedSearch, categoryId, brandId, factoryId, minPrice, maxPrice, sort, countryFactoryIds]
  );

  const loadFirst = useCallback(async () => {
    setLoading(true);
    setError(null);
    setPage(0);
    try {
      const { data, error: err, count } = await buildQuery(0);
      if (err) throw err;
      const rows = (data as ProductRow[]) ?? [];
      setProducts(rows);
      setTotalCount(count ?? rows.length);
      setHasMore(rows.length === PAGE_SIZE);
    } catch (e) {
      setError(e instanceof Error ? e.message : t("error.generic"));
      setProducts([]);
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [buildQuery]);

  useEffect(() => {
    loadFirst();
  }, [loadFirst]);

  const loadMore = async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const next = page + 1;
      const { data, error: err } = await buildQuery(next);
      if (err) throw err;
      const rows = (data as ProductRow[]) ?? [];
      setProducts((prev) => [...prev, ...rows]);
      setPage(next);
      setHasMore(rows.length === PAGE_SIZE);
    } catch {
      /* noop — keep current list */
    } finally {
      setLoadingMore(false);
    }
  };

  const hasActiveFilters = debouncedSearch || categoryId || brandId || factoryId || minPrice || maxPrice || sort !== "newest";

  const clearFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setCategoryId("");
    setBrandId("");
    setFactoryId("");
    setMinPrice("");
    setMaxPrice("");
    setSort("newest");
  };

  const FiltersPanel = (
    <div className="space-y-5">
      {/* Category */}
      <div>
        <label className="block text-xs font-700 text-secondary-500 uppercase tracking-wide mb-2">{t("market.category")}</label>
        <div className="relative">
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            className={`w-full h-10 appearance-none bg-secondary-50 border border-secondary-200 rounded-lg text-sm ${dir === "rtl" ? "pr-3 pl-8 text-right" : "pl-3 pr-8"} focus:outline-none focus:border-primary-400 focus:bg-white text-secondary-700`}
          >
            <option value="">{t("market.allCategories")}</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <ChevronDown className={`absolute top-1/2 -translate-y-1/2 ${dir === "rtl" ? "left-2.5" : "right-2.5"} w-4 h-4 text-secondary-400 pointer-events-none`} />
        </div>
      </div>

      {/* Brand */}
      <div>
        <label className="block text-xs font-700 text-secondary-500 uppercase tracking-wide mb-2">{t("market.brand")}</label>
        <div className="relative">
          <select
            value={brandId}
            onChange={(e) => setBrandId(e.target.value)}
            className={`w-full h-10 appearance-none bg-secondary-50 border border-secondary-200 rounded-lg text-sm ${dir === "rtl" ? "pr-3 pl-8 text-right" : "pl-3 pr-8"} focus:outline-none focus:border-primary-400 focus:bg-white text-secondary-700`}
          >
            <option value="">{t("market.allBrands")}</option>
            {brands.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
          <ChevronDown className={`absolute top-1/2 -translate-y-1/2 ${dir === "rtl" ? "left-2.5" : "right-2.5"} w-4 h-4 text-secondary-400 pointer-events-none`} />
        </div>
      </div>

      {/* Factory */}
      <div>
        <label className="block text-xs font-700 text-secondary-500 uppercase tracking-wide mb-2">{t("market.factory")}</label>
        <div className="relative">
          <select
            value={factoryId}
            onChange={(e) => setFactoryId(e.target.value)}
            className={`w-full h-10 appearance-none bg-secondary-50 border border-secondary-200 rounded-lg text-sm ${dir === "rtl" ? "pr-3 pl-8 text-right" : "pl-3 pr-8"} focus:outline-none focus:border-primary-400 focus:bg-white text-secondary-700`}
          >
            <option value="">{t("market.allFactories")}</option>
            {factories.map((f) => (
              <option key={f.id} value={f.id}>{f.company_name ?? f.full_name ?? "—"}</option>
            ))}
          </select>
          <ChevronDown className={`absolute top-1/2 -translate-y-1/2 ${dir === "rtl" ? "left-2.5" : "right-2.5"} w-4 h-4 text-secondary-400 pointer-events-none`} />
        </div>
      </div>

      {/* Price range */}
      <div>
        <label className="block text-xs font-700 text-secondary-500 uppercase tracking-wide mb-2">{t("market.priceRange")}</label>
        <div className="flex items-center gap-2">
          <input
            type="number"
            min="0"
            value={minPrice}
            onChange={(e) => setMinPrice(e.target.value)}
            placeholder={t("market.min")}
            className="w-full h-10 bg-secondary-50 border border-secondary-200 rounded-lg text-sm px-3 focus:outline-none focus:border-primary-400 focus:bg-white text-secondary-700"
          />
          <span className="text-secondary-400 text-sm">—</span>
          <input
            type="number"
            min="0"
            value={maxPrice}
            onChange={(e) => setMaxPrice(e.target.value)}
            placeholder={t("market.max")}
            className="w-full h-10 bg-secondary-50 border border-secondary-200 rounded-lg text-sm px-3 focus:outline-none focus:border-primary-400 focus:bg-white text-secondary-700"
          />
        </div>
      </div>

      {hasActiveFilters && (
        <button
          onClick={clearFilters}
          className="w-full h-10 rounded-lg border border-secondary-200 text-secondary-600 text-sm font-600 hover:bg-secondary-50 transition-colors flex items-center justify-center gap-1.5"
        >
          <X className="w-4 h-4" />
          {t("market.clearFilters")}
        </button>
      )}
    </div>
  );

  return (
    <div className="bg-secondary-50 min-h-full" dir={dir}>
      {/* ---------- Header ---------- */}
      <div className="bg-white border-b border-secondary-200">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 py-8 lg:py-10">
          <h1 className="font-display font-800 text-2xl sm:text-3xl text-secondary-900">{t("market.catalog")}</h1>
          <p className="text-sm text-secondary-500 mt-2 max-w-2xl leading-relaxed">{t("market.heroSub")}</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 lg:px-6 py-8">
        {/* ---------- Search + sort bar ---------- */}
        <div className="flex flex-col sm:flex-row gap-3 mb-5">
          <div className="relative flex-1">
            <Search className={`absolute top-1/2 -translate-y-1/2 ${dir === "rtl" ? "right-3" : "left-3"} w-4 h-4 text-secondary-400`} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("market.searchPlaceholder")}
              className={`w-full h-11 bg-white border border-secondary-200 rounded-xl text-sm ${dir === "rtl" ? "pr-10 pl-4 text-right" : "pl-10 pr-4"} focus:outline-none focus:border-primary-400 transition-colors`}
            />
          </div>
          <div className="relative sm:w-56">
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortKey)}
              className={`w-full h-11 appearance-none bg-white border border-secondary-200 rounded-xl text-sm ${dir === "rtl" ? "pr-4 pl-8 text-right" : "pl-4 pr-8"} focus:outline-none focus:border-primary-400 text-secondary-700`}
            >
              <option value="newest">{t("market.sortNewest")}</option>
              <option value="price_asc">{t("market.sortPriceLow")}</option>
              <option value="price_desc">{t("market.sortPriceHigh")}</option>
              <option value="name_asc">{t("market.sortName")}</option>
              <option value="popular">{t("market.sortPopular")}</option>
            </select>
            <ChevronDown className={`absolute top-1/2 -translate-y-1/2 ${dir === "rtl" ? "left-2.5" : "right-2.5"} w-4 h-4 text-secondary-400 pointer-events-none`} />
          </div>
          <button
            onClick={() => setMobileFiltersOpen(true)}
            className="lg:hidden h-11 px-4 rounded-xl border border-secondary-200 bg-white text-secondary-700 text-sm font-600 flex items-center justify-center gap-2"
          >
            <SlidersHorizontal className="w-4 h-4" />
            {t("market.filters")}
          </button>
        </div>

        <div className="flex gap-6">
          {/* ---------- Sidebar filters (desktop) ---------- */}
          <aside className="hidden lg:block w-64 shrink-0">
            <div className="sticky top-24 bg-white rounded-2xl border border-secondary-200 p-5">
              <div className="flex items-center gap-2 mb-4">
                <Filter className="w-4 h-4 text-primary-600" />
                <h3 className="font-700 text-secondary-900 text-sm">{t("market.filters")}</h3>
              </div>
              {FiltersPanel}
            </div>
          </aside>

          {/* ---------- Results ---------- */}
          <div className="flex-1 min-w-0">
            {/* Results count */}
            <div className="flex items-center justify-between mb-4">
              <p className="text-sm text-secondary-500">
                {loading ? (
                  "…"
                ) : (
                  <>
                    <span className="font-700 text-secondary-900">{totalCount}</span> {t("market.products")}
                  </>
                )}
              </p>
            </div>

            {/* States */}
            {loading ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="bg-white rounded-xl border border-secondary-200 overflow-hidden animate-pulse">
                    <div className="aspect-square bg-secondary-100" />
                    <div className="p-3 space-y-2">
                      <div className="h-3 bg-secondary-100 rounded w-1/2" />
                      <div className="h-4 bg-secondary-100 rounded w-3/4" />
                      <div className="h-4 bg-secondary-100 rounded w-1/3" />
                    </div>
                  </div>
                ))}
              </div>
            ) : error ? (
              <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
                <div className="w-14 h-14 rounded-full bg-error-50 flex items-center justify-center">
                  <Package className="w-7 h-7 text-error-500" />
                </div>
                <p className="text-secondary-600 font-600">{error}</p>
                <button
                  onClick={loadFirst}
                  className="px-4 py-2 rounded-lg bg-primary-600 text-white text-sm font-600 hover:bg-primary-700 transition-colors"
                >
                  {t("common.retry")}
                </button>
              </div>
            ) : products.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
                <div className="w-14 h-14 rounded-full bg-secondary-100 flex items-center justify-center">
                  <Package className="w-7 h-7 text-secondary-400" />
                </div>
                <p className="text-secondary-600 font-600">{t("market.noResults")}</p>
                {hasActiveFilters && (
                  <button onClick={clearFilters} className="text-sm font-600 text-primary-600 hover:text-primary-700">
                    {t("market.clearFilters")}
                  </button>
                )}
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4">
                  {products.map((p) => (
                    <ProductCard key={p.id} product={p} onNavigate={onNavigate} />
                  ))}
                </div>
                {hasMore && (
                  <div className="flex justify-center mt-8">
                    <button
                      onClick={loadMore}
                      disabled={loadingMore}
                      className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white border border-secondary-200 text-secondary-700 text-sm font-600 hover:border-primary-300 hover:text-primary-600 transition-colors disabled:opacity-60"
                    >
                      {loadingMore && <Loader2 className="w-4 h-4 animate-spin" />}
                      {t("market.loadMore")}
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      {/* ---------- Mobile filters drawer ---------- */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" onClick={() => setMobileFiltersOpen(false)}>
          <div className="absolute inset-0 bg-secondary-950/40 backdrop-blur-sm" />
          <div
            className={`absolute top-0 ${dir === "rtl" ? "right-0" : "left-0"} h-full w-80 max-w-[85vw] bg-white shadow-xl flex flex-col`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between p-4 border-b border-secondary-100">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-primary-600" />
                <h3 className="font-700 text-secondary-900 text-sm">{t("market.filters")}</h3>
              </div>
              <button onClick={() => setMobileFiltersOpen(false)} className="p-1.5 rounded-lg text-secondary-400 hover:bg-secondary-100">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4">{FiltersPanel}</div>
            <div className="p-4 border-t border-secondary-100">
              <button
                onClick={() => setMobileFiltersOpen(false)}
                className="w-full h-11 rounded-xl bg-primary-600 text-white text-sm font-700 hover:bg-primary-700 transition-colors"
              >
                {t("market.viewResults")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
