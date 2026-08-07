import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { useCountry } from "@/context/CountryContext";
import type { Country } from "@/lib/types";
import LanguageToggle from "@/components/ui/LanguageToggle";
import { useWishlist, useCompare } from "./hooks";
import {
  ShoppingBag,
  Search,
  Factory,
  Package,
  Grid3x3,
  Tag,
  Heart,
  GitCompare,
  Menu,
  X,
  ChevronDown,
  Globe,
  LogIn,
} from "lucide-react";

export interface MarketplaceNav {
  id: string;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV: MarketplaceNav[] = [
  { id: "mp-home", labelKey: "market.home", icon: ShoppingBag },
  { id: "mp-factories", labelKey: "market.factories", icon: Factory },
  { id: "mp-catalog", labelKey: "market.catalog", icon: Package },
  { id: "mp-categories", labelKey: "market.categories", icon: Grid3x3 },
  { id: "mp-brands", labelKey: "market.brands", icon: Tag },
];

interface MarketplaceShellProps {
  active: string;
  onNavigate: (page: string, params?: Record<string, string>) => void;
  searchQuery?: string;
  onSearch?: (q: string) => void;
  children: React.ReactNode;
}

export default function MarketplaceShell({ active, onNavigate, searchQuery, onSearch, children }: MarketplaceShellProps) {
  const { session } = useAuth();
  const { t, dir } = useLang();
  const { activeCountry, setActiveCountryId } = useCountry();
  const selectedCountry = activeCountry?.id ?? null;
  const setSelectedCountry = (id: string | null) => {
    // Clearing the country selector: pick the first available country as a neutral default
    // is not desirable, so we store "" and treat activeCountry lookup miss as "all".
    setActiveCountryId(id ?? "");
  };
  const { count: wishCount } = useWishlist();
  const { count: compareCount } = useCompare();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [countryOpen, setCountryOpen] = useState(false);
  const [countries, setCountries] = useState<Country[]>([]);
  const [search, setSearch] = useState(searchQuery ?? "");

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from("countries").select("*").eq("is_active", true).order("name");
      setCountries((data as Country[]) ?? []);
    })();
  }, []);

  useEffect(() => { setSearch(searchQuery ?? ""); }, [searchQuery]);

  const navigate = (page: string, params?: Record<string, string>) => {
    onNavigate(page, params);
    setMobileOpen(false);
    window.scrollTo({ top: 0 });
  };

  const onSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearch?.(search);
    navigate("mp-catalog", search ? { q: search } : undefined);
  };

  const currentCountry = selectedCountry ? countries.find((c) => c.id === selectedCountry) : null;

  return (
    <div className="min-h-screen flex flex-col bg-secondary-50" dir={dir}>
      {/* Header */}
      <header className="sticky top-0 z-40 bg-white border-b border-secondary-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 lg:px-6">
          {/* Top row */}
          <div className="h-16 flex items-center justify-between gap-4">
            {/* Logo */}
            <button onClick={() => navigate("mp-home")} className="flex items-center gap-2.5 shrink-0">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center shadow-sm">
                <ShoppingBag className="w-5 h-5 text-white" />
              </div>
              <div className="hidden sm:block text-left">
                <p className="font-display font-800 text-secondary-900 leading-tight text-sm">Easy Shopping</p>
                <p className="text-[11px] text-primary-600 font-600 leading-tight">EG Marketplace</p>
              </div>
            </button>

            {/* Search bar */}
            <form onSubmit={onSearchSubmit} className="flex-1 max-w-xl hidden md:block">
              <div className="relative">
                <Search className={`absolute top-1/2 -translate-y-1/2 ${dir === "rtl" ? "right-3" : "left-3"} w-4 h-4 text-secondary-400`} />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={t("market.searchPlaceholder")}
                  className={`w-full h-10 bg-secondary-50 border border-secondary-200 rounded-xl text-sm pl-10 ${dir === "rtl" ? "pr-10 text-right" : ""} focus:outline-none focus:border-primary-400 focus:bg-white transition-colors`}
                />
              </div>
            </form>

            {/* Right actions */}
            <div className="flex items-center gap-2 shrink-0">
              {/* Country selector */}
              <div className="relative">
                <button onClick={() => setCountryOpen((o) => !o)} className="flex items-center gap-1.5 px-2.5 py-2 rounded-lg hover:bg-secondary-100 transition-colors text-sm">
                  <Globe className="w-4 h-4 text-secondary-400" />
                  <span className="hidden lg:inline text-secondary-600 font-600">{currentCountry?.name ?? t("market.allCountries")}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-secondary-400" />
                </button>
                {countryOpen && (
                  <div className={`absolute top-full mt-1.5 ${dir === "rtl" ? "left-0" : "right-0"} w-48 bg-white rounded-xl shadow-elev border border-secondary-100 py-1.5 z-50 max-h-72 overflow-y-auto`}>
                    <button onClick={() => { setSelectedCountry(null); setCountryOpen(false); }} className={`w-full px-4 py-2 text-sm text-left hover:bg-secondary-50 ${!selectedCountry ? "text-primary-600 font-600" : "text-secondary-600"}`}>{t("market.allCountries")}</button>
                    {countries.map((c) => (
                      <button key={c.id} onClick={() => { setSelectedCountry(c.id); setCountryOpen(false); }} className={`w-full px-4 py-2 text-sm text-left hover:bg-secondary-50 ${selectedCountry === c.id ? "text-primary-600 font-600" : "text-secondary-600"}`}>{c.name}</button>
                    ))}
                  </div>
                )}
              </div>

              {/* Compare */}
              <button onClick={() => navigate("mp-compare")} className="relative p-2 rounded-lg hover:bg-secondary-100 transition-colors" title={t("market.compare")}>
                <GitCompare className="w-5 h-5 text-secondary-500" />
                {compareCount > 0 && <span className="absolute -top-1 -right-1 w-4 h-4 bg-primary-600 text-white text-[10px] font-700 rounded-full flex items-center justify-center">{compareCount}</span>}
              </button>

              {/* Wishlist */}
              <button onClick={() => navigate("mp-wishlist")} className="relative p-2 rounded-lg hover:bg-secondary-100 transition-colors" title={t("market.wishlist")}>
                <Heart className="w-5 h-5 text-secondary-500" />
                {wishCount > 0 && <span className="absolute -top-1 -right-1 w-4 h-4 bg-error-500 text-white text-[10px] font-700 rounded-full flex items-center justify-center">{wishCount}</span>}
              </button>

              <LanguageToggle />

              {/* Sign in / Dashboard */}
              {session ? (
                <button onClick={() => navigate("mp-home")} className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary-600 text-white text-sm font-600 hover:bg-primary-700 transition-colors">
                  <ShoppingBag className="w-4 h-4" /> {t("nav.dashboard")}
                </button>
              ) : (
                <button onClick={() => navigate("mp-signin")} className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary-600 text-white text-sm font-600 hover:bg-primary-700 transition-colors">
                  <LogIn className="w-4 h-4" /> {t("market.signIn")}
                </button>
              )}

              <button onClick={() => setMobileOpen((o) => !o)} className="lg:hidden p-2 rounded-lg text-secondary-500 hover:bg-secondary-100">
                {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Mobile search */}
          <form onSubmit={onSearchSubmit} className="md:hidden pb-3">
            <div className="relative">
              <Search className={`absolute top-1/2 -translate-y-1/2 ${dir === "rtl" ? "right-3" : "left-3"} w-4 h-4 text-secondary-400`} />
              <input type="text" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={t("market.searchPlaceholder")} className={`w-full h-10 bg-secondary-50 border border-secondary-200 rounded-xl text-sm pl-10 ${dir === "rtl" ? "pr-10 text-right" : ""} focus:outline-none focus:border-primary-400 focus:bg-white`} />
            </div>
          </form>

          {/* Nav row */}
          <nav className="h-12 flex items-center gap-1 overflow-x-auto scrollbar-thin">
            {NAV.map((item) => {
              const Icon = item.icon;
              const isActive = active === item.id || (item.id === "mp-catalog" && active === "mp-product");
              return (
                <button key={item.id} onClick={() => navigate(item.id)} className={`flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-600 whitespace-nowrap transition-colors ${isActive ? "text-primary-600 bg-primary-50" : "text-secondary-600 hover:text-secondary-900 hover:bg-secondary-50"}`}>
                  <Icon className="w-4 h-4" />
                  {t(item.labelKey)}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {/* Mobile menu */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden" onClick={() => setMobileOpen(false)}>
          <div className="absolute inset-0 bg-secondary-950/40 backdrop-blur-sm" />
          <div className={`absolute top-0 ${dir === "rtl" ? "right-0" : "left-0"} h-full w-72 bg-white shadow-xl p-4 flex flex-col gap-2`} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between mb-3">
              <p className="font-700 text-secondary-900">Menu</p>
              <button onClick={() => setMobileOpen(false)} className="p-1.5 rounded-lg text-secondary-400 hover:bg-secondary-100"><X className="w-5 h-5" /></button>
            </div>
            {NAV.map((item) => {
              const Icon = item.icon;
              return <button key={item.id} onClick={() => navigate(item.id)} className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-600 text-secondary-700 hover:bg-secondary-50"><Icon className="w-4 h-4" />{t(item.labelKey)}</button>;
            })}
            <hr className="border-secondary-100 my-2" />
            <button onClick={() => navigate("mp-compare")} className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-600 text-secondary-700 hover:bg-secondary-50"><GitCompare className="w-4 h-4" />{t("market.compare")} {compareCount > 0 && `(${compareCount})`}</button>
            <button onClick={() => navigate("mp-wishlist")} className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-600 text-secondary-700 hover:bg-secondary-50"><Heart className="w-4 h-4" />{t("market.wishlist")} {wishCount > 0 && `(${wishCount})`}</button>
            <hr className="border-secondary-100 my-2" />
            {session ? (
              <button onClick={() => navigate("mp-home")} className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-600 text-primary-600 bg-primary-50"><ShoppingBag className="w-4 h-4" />{t("nav.dashboard")}</button>
            ) : (
              <button onClick={() => navigate("mp-signin")} className="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-600 text-white bg-primary-600"><LogIn className="w-4 h-4" />{t("market.signIn")}</button>
            )}
          </div>
        </div>
      )}

      {/* Content */}
      <main className="flex-1">
        <div key={active} className="animate-fade-in">{children}</div>
      </main>

      {/* Footer */}
      <footer className="bg-secondary-900 text-secondary-300 mt-12">
        <div className="max-w-7xl mx-auto px-4 lg:px-6 py-10">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div>
              <div className="flex items-center gap-2.5 mb-3">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center"><ShoppingBag className="w-5 h-5 text-white" /></div>
                <div><p className="font-800 text-white text-sm">Easy Shopping EG</p><p className="text-[11px] text-secondary-400">B2B Marketplace</p></div>
              </div>
              <p className="text-sm text-secondary-400 leading-relaxed">{t("market.footerAboutDesc")}</p>
            </div>
            <div>
              <h4 className="font-700 text-white text-sm mb-3">{t("market.footerLinks")}</h4>
              <div className="space-y-2">
                <button onClick={() => navigate("mp-home")} className="block text-sm text-secondary-400 hover:text-white transition-colors">{t("market.home")}</button>
                <button onClick={() => navigate("mp-factories")} className="block text-sm text-secondary-400 hover:text-white transition-colors">{t("market.factories")}</button>
                <button onClick={() => navigate("mp-catalog")} className="block text-sm text-secondary-400 hover:text-white transition-colors">{t("market.catalog")}</button>
                <button onClick={() => navigate("mp-categories")} className="block text-sm text-secondary-400 hover:text-white transition-colors">{t("market.categories")}</button>
                <button onClick={() => navigate("mp-brands")} className="block text-sm text-secondary-400 hover:text-white transition-colors">{t("market.brands")}</button>
              </div>
            </div>
            <div>
              <h4 className="font-700 text-white text-sm mb-3">{t("market.footerAbout")}</h4>
              <div className="space-y-2">
                <button className="block text-sm text-secondary-400 hover:text-white transition-colors">{t("market.footerTerms")}</button>
                <button className="block text-sm text-secondary-400 hover:text-white transition-colors">{t("market.footerPrivacy")}</button>
                <button className="block text-sm text-secondary-400 hover:text-white transition-colors">{t("market.footerFAQ")}</button>
              </div>
            </div>
            <div>
              <h4 className="font-700 text-white text-sm mb-3">{t("market.footerContact")}</h4>
              <p className="text-sm text-secondary-400">Cairo, Egypt</p>
              <p className="text-sm text-secondary-400 mt-1">info@easyshopping.eg</p>
            </div>
          </div>
          <div className="border-t border-secondary-700 mt-8 pt-6 flex items-center justify-between">
            <p className="text-xs text-secondary-500">© {new Date().getFullYear()} Easy Shopping EG. {t("market.footerRights")}</p>
            <p className="text-xs text-secondary-500">Made in Egypt</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
