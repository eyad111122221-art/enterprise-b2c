import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import type { Product, Profile } from "@/lib/types";
import { PageHeader, EmptyState, ErrorState } from "@/components/ui/states";
import Button from "@/components/ui/Button";
import { Input, Select } from "@/components/ui/Field";
import {
  Search,
  Package,
  Tag,
  Factory as FactoryIcon,
  X,
  FileText,
} from "lucide-react";

type CatalogProduct = Product & {
  factory: { company_name: string | null } | null;
  category: { name: string } | null;
  brand: { name: string } | null;
};

interface CatalogPageProps {
  onNavigate: (section: string) => void;
}

export default function CatalogPage({ onNavigate }: CatalogPageProps) {
  const { profile, merchantEmployee } = useAuth();
  const { t, lang } = useLang();
  const merchantId = profile?.account_type === "merchant" ? profile.id : merchantEmployee?.merchant_id;

  const [products, setProducts] = useState<CatalogProduct[]>([]);
  const [factories, setFactories] = useState<Profile[]>([]);
  const [search, setSearch] = useState("");
  const [factoryFilter, setFactoryFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadFactories = useCallback(async () => {
    if (!merchantId) {
      // Fall back to all approved factories if not logged in as merchant
      const { data } = await supabase
        .from("profiles")
        .select("id, company_name")
        .eq("account_type", "factory")
        .eq("approval_status", "approved")
        .order("company_name", { ascending: true });
      setFactories((data as Profile[]) ?? []);
      return;
    }
    // Prefer favorites, then all approved factories
    const [favRes, allRes] = await Promise.all([
      supabase
        .from("merchant_favorites")
        .select("factory:profiles!factory_id(id, company_name)")
        .eq("merchant_id", merchantId),
      supabase
        .from("profiles")
        .select("id, company_name")
        .eq("account_type", "factory")
        .eq("approval_status", "approved")
        .order("company_name", { ascending: true }),
    ]);
    const favFactories = ((favRes.data as { factory: Profile | null }[] | null)?.map((d) => d.factory).filter(Boolean) as Profile[]) ?? [];
    const allFactories = (allRes.data as Profile[]) ?? [];
    // Merge: favorites first, then the rest (deduped by id)
    const seen = new Set(favFactories.map((f) => f.id));
    const merged = [...favFactories, ...allFactories.filter((f) => !seen.has(f.id))];
    setFactories(merged);
  }, [merchantId]);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let query = supabase
        .from("products")
        .select("*, factory:profiles!factory_id(company_name), category:categories(name), brand:brands(name)")
        .eq("status", "active")
        .eq("is_active", true)
        .order("name", { ascending: true });

      if (search.trim()) {
        query = query.ilike("name", `%${search.trim()}%`);
      }
      if (factoryFilter) {
        query = query.eq("factory_id", factoryFilter);
      }
      const { data, error: pErr } = await query;
      if (pErr) throw pErr;
      setProducts((data as CatalogProduct[]) ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [search, factoryFilter]);

  useEffect(() => {
    loadFactories();
  }, [loadFactories]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  const formatCurrency = (n: number) =>
    new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-GB", { style: "currency", currency: "EGP", maximumFractionDigits: 0 }).format(n ?? 0);

  const factoryOptions = factories.map((f) => ({
    value: f.id,
    label: f.company_name ?? f.id,
  }));

  if (loading) {
    return (
      <div>
        <PageHeader title={t("merchant.catalog")} description={t("merchant.catalogSub")} />
        <div className="flex flex-col sm:flex-row gap-3 mb-5">
          <div className="skeleton h-10 rounded-lg flex-1" />
          <div className="skeleton h-10 rounded-lg w-56" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="skeleton h-72 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title={t("merchant.catalog")} description={t("merchant.catalogSub")} />
        <ErrorState message={error} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title={t("merchant.catalog")} description={t("merchant.catalogSub")} />

      {/* Search + filter */}
      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("merchant.searchProducts")}
            className="pl-9"
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded text-secondary-400 hover:text-secondary-700"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
        <div className="sm:w-56">
          <Select
            value={factoryFilter}
            onChange={(e) => setFactoryFilter(e.target.value)}
            options={factoryOptions}
            placeholder={t("merchant.allFactories")}
          />
        </div>
      </div>

      {products.length === 0 ? (
        <EmptyState title={t("merchant.noProducts")} message={t("merchant.catalogSub")} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {products.map((product) => {
            const name = lang === "ar" && product.name_ar ? product.name_ar : product.name;
            const factoryName = product.factory?.company_name ?? "—";
            const category = product.category?.name;
            const brand = product.brand?.name;
            return (
              <div
                key={product.id}
                className="bg-white rounded-2xl border border-secondary-200 overflow-hidden flex flex-col hover:shadow-card transition-all"
              >
                {/* Image */}
                <div className="aspect-square bg-secondary-100 flex items-center justify-center overflow-hidden">
                  {product.image_url ? (
                    <img src={product.image_url} alt={name} className="w-full h-full object-cover" />
                  ) : (
                    <Package className="w-12 h-12 text-secondary-300" />
                  )}
                </div>

                {/* Body */}
                <div className="p-4 flex flex-col flex-1">
                  <h3 className="font-600 text-secondary-900 text-sm truncate" title={name}>
                    {name}
                  </h3>
                  <p className="text-xs text-secondary-400 flex items-center gap-1 mt-1 truncate">
                    <FactoryIcon className="w-3.5 h-3.5 shrink-0" /> {factoryName}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    {category && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-500 text-secondary-500 bg-secondary-100 px-2 py-0.5 rounded-full">
                        <Tag className="w-3 h-3" /> {category}
                      </span>
                    )}
                    {brand && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-500 text-accent-600 bg-accent-50 px-2 py-0.5 rounded-full">
                        {brand}
                      </span>
                    )}
                  </div>
                  <p className="text-lg font-800 text-secondary-900 mt-3 tabular-nums">
                    {formatCurrency(product.base_price)}
                  </p>

                  <Button
                    size="sm"
                    variant="primary"
                    className="mt-3 w-full"
                    onClick={() => {
                      // Navigate to RFQ page with factory preset via a custom event
                      window.dispatchEvent(
                        new CustomEvent("merchant:rfq-preset", { detail: { factory_id: product.factory_id, product_id: product.id } })
                      );
                      onNavigate("m-rfq");
                    }}
                  >
                    <FileText className="w-4 h-4" /> {t("merchant.requestQuote")}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
