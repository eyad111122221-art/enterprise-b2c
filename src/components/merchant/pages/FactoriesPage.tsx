import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import type { Profile, Product } from "@/lib/types";
import { PageHeader, EmptyState, ErrorState } from "@/components/ui/states";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Input } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import {
  Building2,
  Search,
  Heart,
  HeartOff,
  Package,
  MapPin,
  X,
} from "lucide-react";

type FactoryWithCount = Profile & { product_count?: number };

export default function FactoriesPage() {
  const { profile, merchantEmployee } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();
  const merchantId = profile?.account_type === "merchant" ? profile.id : merchantEmployee?.merchant_id;

  const [factories, setFactories] = useState<FactoryWithCount[]>([]);
  const [favorites, setFavorites] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toggling, setToggling] = useState<string | null>(null);

  // Products modal state
  const [productsFactory, setProductsFactory] = useState<Profile | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);

  const loadFavorites = useCallback(async () => {
    if (!merchantId) return;
    const { data, error: favErr } = await supabase
      .from("merchant_favorites")
      .select("factory_id")
      .eq("merchant_id", merchantId);
    if (favErr) return;
    setFavorites(new Set((data as { factory_id: string }[] | null)?.map((d) => d.factory_id) ?? []));
  }, [merchantId]);

  const loadFactories = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      let query = supabase
        .from("profiles")
        .select("*")
        .eq("account_type", "factory")
        .eq("approval_status", "approved")
        .order("company_name", { ascending: true });

      if (search.trim()) {
        query = query.ilike("company_name", `%${search.trim()}%`);
      }
      const { data, error: qErr } = await query;
      if (qErr) throw qErr;
      const factoryList = (data as Profile[]) ?? [];

      // Load product counts per factory in one pass
      if (factoryList.length > 0) {
        const counts = await Promise.all(
          factoryList.map((f) =>
            supabase
              .from("products")
              .select("*", { count: "exact", head: true })
              .eq("factory_id", f.id)
              .eq("status", "active")
              .eq("is_active", true)
          )
        );
        const withCounts = factoryList.map((f, i) => ({
          ...f,
          product_count: counts[i].count ?? 0,
        }));
        setFactories(withCounts);
      } else {
        setFactories([]);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    if (!merchantId) {
      setLoading(false);
      return;
    }
    loadFavorites();
    loadFactories();
  }, [merchantId, loadFavorites, loadFactories]);

  async function toggleFavorite(factory: Profile) {
    if (!merchantId) return;
    setToggling(factory.id);
    const isFav = favorites.has(factory.id);
    try {
      if (isFav) {
        const { error: delErr } = await supabase
          .from("merchant_favorites")
          .delete()
          .eq("merchant_id", merchantId)
          .eq("factory_id", factory.id);
        if (delErr) throw delErr;
        setFavorites((prev) => {
          const next = new Set(prev);
          next.delete(factory.id);
          return next;
        });
        notify(t("merchant.removedFromFavorites"), "info");
      } else {
        const { error: insErr } = await supabase
          .from("merchant_favorites")
          .insert({ merchant_id: merchantId, factory_id: factory.id });
        if (insErr) throw insErr;
        setFavorites((prev) => new Set(prev).add(factory.id));
        notify(t("merchant.addedToFavorites"), "success");
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setToggling(null);
    }
  }

  async function viewProducts(factory: Profile) {
    setProductsFactory(factory);
    setProductsLoading(true);
    setProducts([]);
    try {
      const { data, error: pErr } = await supabase
        .from("products")
        .select("*, category:categories(name), brand:brands(name)")
        .eq("factory_id", factory.id)
        .eq("status", "active")
        .eq("is_active", true)
        .order("name", { ascending: true });
      if (pErr) throw pErr;
      setProducts((data as Product[]) ?? []);
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setProductsLoading(false);
    }
  }

  const factoryName = (f: Profile) =>
    lang === "ar" && f.company_name ? f.company_name : f.company_name ?? "—";

  if (loading) {
    return (
      <div>
        <PageHeader title={t("merchant.factories")} description={t("merchant.factoriesSub")} />
        <div className="skeleton h-10 rounded-lg mb-5 max-w-md" />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton h-56 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title={t("merchant.factories")} description={t("merchant.factoriesSub")} />
        <ErrorState message={error} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title={t("merchant.factories")} description={t("merchant.factoriesSub")} />

      {/* Search */}
      <div className="relative mb-5 max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary-400" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("merchant.searchFactories")}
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

      {factories.length === 0 ? (
        <EmptyState title={t("merchant.noFactories")} message={t("merchant.factoriesSub")} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {factories.map((factory) => {
            const isFav = favorites.has(factory.id);
            return (
              <div
                key={factory.id}
                className="bg-white rounded-2xl border border-secondary-200 p-5 flex flex-col hover:shadow-card transition-all"
              >
                <div className="flex items-start gap-3 mb-3">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-secondary-100 to-secondary-200 flex items-center justify-center shrink-0 overflow-hidden">
                    {factory.company_name ? (
                      <Building2 className="w-6 h-6 text-secondary-500" />
                    ) : (
                      <Building2 className="w-6 h-6 text-secondary-500" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-display font-700 text-secondary-900 truncate">{factoryName(factory)}</h3>
                    <p className="text-xs text-secondary-400 truncate">{factory.email}</p>
                  </div>
                </div>

                <p className="text-sm text-secondary-500 line-clamp-2 mb-3 flex-1">
                  {factory.company_type || "—"}
                </p>

                <div className="flex items-center gap-3 mb-4 text-xs text-secondary-500">
                  <span className="flex items-center gap-1">
                    <Package className="w-3.5 h-3.5" /> {factory.product_count ?? 0}
                  </span>
                  {(factory.city_id || factory.country_id) && (
                    <span className="flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" /> {factory.address || "—"}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1"
                    onClick={() => viewProducts(factory)}
                  >
                    <Package className="w-4 h-4" /> {t("merchant.viewProducts")}
                  </Button>
                  <Button
                    size="sm"
                    variant={isFav ? "secondary" : "primary"}
                    loading={toggling === factory.id}
                    onClick={() => toggleFavorite(factory)}
                    title={isFav ? t("merchant.removeFromFavorites") : t("merchant.addToFavorites")}
                  >
                    {isFav ? <HeartOff className="w-4 h-4" /> : <Heart className="w-4 h-4" />}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Products modal */}
      <Modal
        open={!!productsFactory}
        title={t("merchant.factoryProducts")}
        description={productsFactory ? factoryName(productsFactory) : undefined}
        onClose={() => setProductsFactory(null)}
        size="lg"
      >
        {productsLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="skeleton h-20 rounded-xl" />
            ))}
          </div>
        ) : products.length === 0 ? (
          <EmptyState title={t("merchant.noProducts")} />
        ) : (
          <div className="space-y-3">
            {products.map((product) => {
              const name = lang === "ar" && product.name_ar ? product.name_ar : product.name;
              const category = (product as Product & { category?: { name: string } | null }).category?.name;
              const brand = (product as Product & { brand?: { name: string } | null }).brand?.name;
              return (
                <div key={product.id} className="flex items-center gap-3 p-3 rounded-xl border border-secondary-100 hover:bg-secondary-50/50 transition-colors">
                  <div className="w-12 h-12 rounded-lg bg-secondary-100 flex items-center justify-center shrink-0 overflow-hidden">
                    {product.image_url ? (
                      <img src={product.image_url} alt={name} className="w-full h-full object-cover" />
                    ) : (
                      <Package className="w-5 h-5 text-secondary-400" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-600 text-secondary-900 truncate">{name}</p>
                    <p className="text-xs text-secondary-400 truncate">
                      {[category, brand].filter(Boolean).join(" · ") || product.sku || "—"}
                    </p>
                  </div>
                  <div className="text-end shrink-0">
                    <p className="text-sm font-700 text-secondary-900 tabular-nums">
                      {new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-GB", {
                        style: "currency",
                        currency: "EGP",
                        maximumFractionDigits: 0,
                      }).format(product.base_price)}
                    </p>
                    {product.sku && <p className="text-[11px] text-secondary-400">{product.sku}</p>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Modal>
    </div>
  );
}
