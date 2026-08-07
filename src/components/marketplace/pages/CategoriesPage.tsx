import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useLang } from "@/context/LanguageContext";
import { CategoryCard } from "@/components/marketplace/cards";
import type { Category } from "@/lib/types";
import { Search, Grid3x3, AlertCircle, Loader2, X } from "lucide-react";

interface Props {
  onNavigate: (page: string, params?: Record<string, string>) => void;
}

export default function CategoriesPage({ onNavigate }: Props) {
  const { t, lang, dir } = useLang();

  const [categories, setCategories] = useState<Category[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);

    (async () => {
      const [catRes, prodRes] = await Promise.all([
        supabase.from("categories").select("*").eq("is_active", true).order("name"),
        supabase
          .from("products")
          .select("category_id")
          .eq("is_active", true)
          .eq("status", "active"),
      ]);

      if (!active) return;

      if (catRes.error) {
        setError(true);
        setLoading(false);
        return;
      }

      const cats = (catRes.data as Category[]) ?? [];
      setCategories(cats);

      // Count products per category_id in the frontend
      const tally: Record<string, number> = {};
      for (const row of (prodRes.data ?? []) as { category_id: string | null }[]) {
        if (row.category_id) {
          tally[row.category_id] = (tally[row.category_id] ?? 0) + 1;
        }
      }
      setCounts(tally);
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, []);

  const localizeName = (c: Category) =>
    lang === "ar" && c.name_ar ? c.name_ar : c.name;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return categories;
    return categories.filter((c) =>
      localizeName(c).toLowerCase().includes(q) || c.name.toLowerCase().includes(q)
    );
  }, [categories, query, lang]);

  // ---- Loading ----
  if (loading) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-3 px-4">
        <Loader2 className="w-8 h-8 text-primary-500 animate-spin" />
        <p className="text-secondary-500 text-sm">{t("market.loading")}</p>
      </div>
    );
  }

  // ---- Error ----
  if (error) {
    return (
      <div className="min-h-[60vh] flex flex-col items-center justify-center gap-4 px-4 text-center">
        <div className="w-16 h-16 rounded-full bg-error-50 flex items-center justify-center">
          <AlertCircle className="w-8 h-8 text-error-500" />
        </div>
        <p className="text-secondary-700 font-600">{t("market.error")}</p>
        <button
          onClick={() => window.location.reload()}
          className="px-4 py-2 rounded-xl bg-primary-600 text-white text-sm font-600 hover:bg-primary-700 transition-colors"
        >
          {t("market.retry")}
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-6 py-6">
      {/* Page header */}
      <div className="mb-6">
        <div className="flex items-center gap-3 mb-2">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center shrink-0">
            <Grid3x3 className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="font-display font-800 text-xl lg:text-2xl text-secondary-900">
              {t("market.categoriesTitle")}
            </h1>
            <p className="text-sm text-secondary-500 mt-0.5">{t("market.categoriesSub")}</p>
          </div>
        </div>
      </div>

      {/* Search bar */}
      <div className="relative mb-6 max-w-md">
        <Search
          className={`absolute top-1/2 -translate-y-1/2 ${dir === "rtl" ? "right-3" : "left-3"} w-4 h-4 text-secondary-400`}
        />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t("common.search")}
          className={`w-full h-11 bg-white border border-secondary-200 rounded-xl text-sm ${dir === "rtl" ? "pr-10 pl-9 text-right" : "pl-10 pr-9"} focus:outline-none focus:border-primary-400 focus:ring-2 focus:ring-primary-100 transition-all`}
        />
        {query && (
          <button
            onClick={() => setQuery("")}
            className={`absolute top-1/2 -translate-y-1/2 ${dir === "rtl" ? "left-3" : "right-3"} text-secondary-400 hover:text-secondary-600`}
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Grid / empty state */}
      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-secondary-200 p-12 text-center">
          <div className="w-14 h-14 rounded-full bg-secondary-100 flex items-center justify-center mx-auto mb-3">
            <Grid3x3 className="w-7 h-7 text-secondary-400" />
          </div>
          <p className="text-secondary-500 text-sm">
            {query ? t("market.noResults") : t("market.noCategories")}
          </p>
        </div>
      ) : (
        <>
          <p className="text-xs text-secondary-400 mb-4">
            {new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US").format(filtered.length)}{" "}
            {t("market.resultsCount")}
          </p>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 lg:gap-4">
            {filtered.map((cat) => (
              <CategoryCard
                key={cat.id}
                id={cat.id}
                name={localizeName(cat)}
                count={counts[cat.id]}
                icon={cat.icon ?? undefined}
                onNavigate={onNavigate}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
