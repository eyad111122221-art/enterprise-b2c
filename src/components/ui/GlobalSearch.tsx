import { useState, useEffect, useRef, useCallback } from "react";
import { useLang } from "@/context/LanguageContext";
import { globalSearch, type SearchResult } from "@/lib/globalSearch";
import { Search, Package, User, ShoppingCart, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";

const TYPE_ICONS: Record<SearchResult["type"], LucideIcon> = {
  order: ShoppingCart,
  product: Package,
  user: User,
};

const TYPE_COLORS: Record<SearchResult["type"], string> = {
  order: "bg-primary-50 text-primary-600",
  product: "bg-accent-50 text-accent-600",
  user: "bg-success-50 text-success-600",
};

export default function GlobalSearch() {
  const { t, dir } = useLang();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SearchResult[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const seqRef = useRef(0);

  const doSearch = useCallback(async (q: string) => {
    if (!q.trim()) { setResults([]); return; }
    const seq = ++seqRef.current;
    setLoading(true);
    try {
      const res = await globalSearch(q);
      if (seq === seqRef.current) {
        setResults(res);
      }
    } catch {
      if (seq === seqRef.current) setResults([]);
    } finally {
      if (seq === seqRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => doSearch(query), 300);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [query, doSearch]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="relative flex-1 max-w-md" ref={containerRef}>
      <div className="relative">
        <Search className={`absolute top-1/2 -translate-y-1/2 ${dir === "rtl" ? "right-3" : "left-3"} w-4 h-4 text-secondary-400 pointer-events-none`} />
        <input
          type="text"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder={t("infra.searchPlaceholder")}
          aria-label={t("infra.search")}
          className={`w-full h-9 ${dir === "rtl" ? "ps-9 pe-8" : "ps-9 pe-8"} text-sm bg-secondary-50 border border-secondary-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-400 focus:border-transparent transition-all`}
        />
        {query && (
          <button
            onClick={() => { setQuery(""); setResults([]); }}
            className={`absolute top-1/2 -translate-y-1/2 ${dir === "rtl" ? "left-2" : "right-2"} p-0.5 text-secondary-400 hover:text-secondary-600`}
            aria-label="Clear search"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {open && (query.trim() !== "" || loading) && (
        <div className="absolute top-full mt-2 w-full bg-white rounded-xl shadow-lg border border-secondary-200 z-50 animate-fade-in overflow-hidden">
          {loading ? (
            <div className="flex justify-center py-6">
              <div className="w-5 h-5 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
            </div>
          ) : results.length === 0 ? (
            <p className="text-sm text-secondary-400 text-center py-6">{t("infra.noSearchResults")}</p>
          ) : (
            <div className="max-h-80 overflow-y-auto scrollbar-thin">
              {results.map((r) => {
                const Icon = TYPE_ICONS[r.type];
                const colorClass = TYPE_COLORS[r.type];
                return (
                  <a
                    key={`${r.type}-${r.id}`}
                    href={r.link}
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-3 px-4 py-2.5 hover:bg-secondary-50 transition-colors border-b border-secondary-50 last:border-0"
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${colorClass}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-secondary-900 truncate">{r.title}</p>
                      <p className="text-xs text-secondary-500 truncate">{r.subtitle}</p>
                    </div>
                  </a>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
