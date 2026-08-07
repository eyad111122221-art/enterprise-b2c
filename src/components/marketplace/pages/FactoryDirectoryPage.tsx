import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useLang } from "@/context/LanguageContext";
import { useCountry } from "@/context/CountryContext";
import { FactoryCard } from "@/components/marketplace/cards";
import type { Profile, Category } from "@/lib/types";
import { Search, Factory, Filter, X, ChevronDown } from "lucide-react";

interface FactoryDirectoryPageProps {
  onNavigate: (page: string, params?: Record<string, string>) => void;
}

export default function FactoryDirectoryPage({ onNavigate }: FactoryDirectoryPageProps) {
  const { t, dir } = useLang();
  const { activeCountry } = useCountry();
  const selectedCountry = activeCountry?.id ?? null;

  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [categoryId, setCategoryId] = useState<string>("");
  const [categories, setCategories] = useState<Category[]>([]);
  const [factories, setFactories] = useState<Profile[]>([]);
  const [productCounts, setProductCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Load categories once for the filter dropdown
  useEffect(() => {
    let active = true;
    (async () => {
      let q = supabase.from("categories").select("*").eq("is_active", true).order("display_order", { ascending: true });
      if (selectedCountry) q = q.eq("country_id", selectedCountry);
      const { data } = await q;
      if (active) setCategories((data as Category[]) ?? []);
    })();
    return () => {
      active = false;
    };
  }, [selectedCountry]);

  // Debounce search input
  useEffect(() => {
    const h = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(h);
  }, [search]);

  const loadFactories = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let q = supabase
        .from("profiles")
        .select("*")
        .eq("account_type", "factory")
        .eq("approval_status", "approved")
        .order("created_at", { ascending: false });
      if (selectedCountry) q = q.eq("country_id", selectedCountry);
      if (debouncedSearch) q = q.ilike("company_name", `%${debouncedSearch}%`);

      // Category filter: find factory_ids that have products in this category, then filter
      if (categoryId) {
        const { data: fids, error: fidErr } = await supabase
          .from("products")
          .select("factory_id")
          .eq("is_active", true)
          .eq("status", "active")
          .eq("category_id", categoryId);
        if (fidErr) throw fidErr;
        const ids = Array.from(new Set((fids as { factory_id: string }[] | null)?.map((r) => r.factory_id) ?? []));
        if (ids.length === 0) {
          setFactories([]);
          setProductCounts({});
          setLoading(false);
          return;
        }
        q = q.in("id", ids);
      }

      const { data, error: err } = await q;
      if (err) throw err;
      const facList = (data as Profile[]) ?? [];
      setFactories(facList);

      // Product counts per factory (single query, count in frontend)
      const facIds = facList.map((f) => f.id);
      if (facIds.length) {
        let pcq = supabase
          .from("products")
          .select("factory_id")
          .eq("is_active", true)
          .eq("status", "active")
          .in("factory_id", facIds);
        if (categoryId) pcq = pcq.eq("category_id", categoryId);
        const { data: pcData } = await pcq;
        const countsMap: Record<string, number> = {};
        for (const r of (pcData as { factory_id: string }[] | null) ?? []) {
          if (r.factory_id) countsMap[r.factory_id] = (countsMap[r.factory_id] ?? 0) + 1;
        }
        setProductCounts(countsMap);
      } else {
        setProductCounts({});
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : t("error.generic"));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCountry, debouncedSearch, categoryId]);

  useEffect(() => {
    loadFactories();
  }, [loadFactories]);

  const hasFilters = debouncedSearch || categoryId;

  const clearFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setCategoryId("");
  };

  return (
    <div className="bg-secondary-50 min-h-full" dir={dir}>
      {/* ---------- Header ---------- */}
      <div className="bg-white border-b border-secondary-200">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 py-8 lg:py-10">
          <h1 className="font-display font-800 text-2xl sm:text-3xl text-secondary-900">{t("market.factories")}</h1>
          <p className="text-sm text-secondary-500 mt-2 max-w-2xl leading-relaxed">{t("market.heroSub")}</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 lg:px-6 py-8">
        {/* ---------- Filters ---------- */}
        <div className="bg-white rounded-2xl border border-secondary-200 p-4 mb-6 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className={`absolute top-1/2 -translate-y-1/2 ${dir === "rtl" ? "right-3" : "left-3"} w-4 h-4 text-secondary-400`} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("market.searchPlaceholder")}
              className={`w-full h-11 bg-secondary-50 border border-secondary-200 rounded-xl text-sm ${dir === "rtl" ? "pr-10 pl-4 text-right" : "pl-10 pr-4"} focus:outline-none focus:border-primary-400 focus:bg-white transition-colors`}
            />
          </div>
          <div className="relative sm:w-56">
            <Filter className={`absolute top-1/2 -translate-y-1/2 ${dir === "rtl" ? "right-3" : "left-3"} w-4 h-4 text-secondary-400 pointer-events-none`} />
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className={`w-full h-11 appearance-none bg-secondary-50 border border-secondary-200 rounded-xl text-sm ${dir === "rtl" ? "pr-10 pl-8 text-right" : "pl-10 pr-8"} focus:outline-none focus:border-primary-400 focus:bg-white transition-colors text-secondary-700`}
            >
              <option value="">{t("market.allCategories")}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <ChevronDown className={`absolute top-1/2 -translate-y-1/2 ${dir === "rtl" ? "left-3" : "right-3"} w-4 h-4 text-secondary-400 pointer-events-none`} />
          </div>
          {hasFilters && (
            <button
              onClick={clearFilters}
              className="h-11 px-4 rounded-xl border border-secondary-200 text-secondary-600 text-sm font-600 hover:bg-secondary-50 transition-colors flex items-center justify-center gap-1.5"
            >
              <X className="w-4 h-4" />
              {t("market.clearFilters")}
            </button>
          )}
        </div>

        {/* ---------- Results count ---------- */}
        <div className="flex items-center justify-between mb-4">
          <p className="text-sm text-secondary-500">
            {loading ? (
              "…"
            ) : (
              <>
                <span className="font-700 text-secondary-900">{factories.length}</span> {t("market.factories")}
              </>
            )}
          </p>
        </div>

        {/* ---------- States ---------- */}
        {loading ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-white rounded-xl border border-secondary-200 p-5 animate-pulse">
                <div className="flex items-start gap-4">
                  <div className="w-14 h-14 rounded-xl bg-secondary-100" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 bg-secondary-100 rounded w-3/4" />
                    <div className="h-3 bg-secondary-100 rounded w-1/2" />
                    <div className="h-3 bg-secondary-100 rounded w-1/3" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
            <div className="w-14 h-14 rounded-full bg-error-50 flex items-center justify-center">
              <Factory className="w-7 h-7 text-error-500" />
            </div>
            <p className="text-secondary-600 font-600">{error}</p>
            <button
              onClick={loadFactories}
              className="px-4 py-2 rounded-lg bg-primary-600 text-white text-sm font-600 hover:bg-primary-700 transition-colors"
            >
              {t("common.retry")}
            </button>
          </div>
        ) : factories.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
            <div className="w-14 h-14 rounded-full bg-secondary-100 flex items-center justify-center">
              <Factory className="w-7 h-7 text-secondary-400" />
            </div>
            <p className="text-secondary-600 font-600">{t("market.noResults")}</p>
            {hasFilters && (
              <button
                onClick={clearFilters}
                className="text-sm font-600 text-primary-600 hover:text-primary-700"
              >
                {t("market.clearFilters")}
              </button>
            )}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {factories.map((f) => (
              <FactoryCard key={f.id} factory={f} productCount={productCounts[f.id] ?? 0} onNavigate={onNavigate} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
