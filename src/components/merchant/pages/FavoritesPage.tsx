import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import type { MerchantFavorite, Profile, Product } from "@/lib/types";
import { PageHeader, EmptyState, ErrorState } from "@/components/ui/states";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { useToast } from "@/components/ui/Toast";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import {
  Heart,
  HeartOff,
  Package,
  Building2,
  Mail,
} from "lucide-react";

type FavoriteWithFactory = MerchantFavorite & { factory: Profile | null };

export default function FavoritesPage() {
  const { profile, merchantEmployee } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();
  const merchantId = profile?.account_type === "merchant" ? profile.id : merchantEmployee?.merchant_id;

  const [favorites, setFavorites] = useState<FavoriteWithFactory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [removing, setRemoving] = useState<string | null>(null);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  // Products modal state
  const [productsFactory, setProductsFactory] = useState<Profile | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(false);

  const loadFavorites = useCallback(async () => {
    if (!merchantId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { data, error: qErr } = await supabase
        .from("merchant_favorites")
        .select("*, factory:profiles!factory_id(*)")
        .eq("merchant_id", merchantId)
        .order("created_at", { ascending: false });
      if (qErr) throw qErr;
      setFavorites((data as FavoriteWithFactory[]) ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }, [merchantId]);

  useEffect(() => {
    loadFavorites();
  }, [loadFavorites]);

  async function removeFromFavorites(favoriteId: string, factoryId: string) {
    if (!merchantId) return;
    setRemoving(factoryId);
    try {
      const { error: delErr } = await supabase
        .from("merchant_favorites")
        .delete()
        .eq("id", favoriteId);
      if (delErr) throw delErr;
      setFavorites((prev) => prev.filter((f) => f.id !== favoriteId));
      notify(t("merchant.removedFromFavorites"), "info");
    } catch (err) {
      notify(err instanceof Error ? err.message : String(err), "error");
    } finally {
      setRemoving(null);
      setConfirmId(null);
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

  const factoryName = (f: Profile | null) =>
    f ? (lang === "ar" && f.company_name ? f.company_name : f.company_name ?? "—") : "—";

  const formatCurrency = (n: number) =>
    new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-GB", { style: "currency", currency: "EGP", maximumFractionDigits: 0 }).format(n ?? 0);

  const confirmFavorite = favorites.find((f) => f.factory_id === confirmId);

  if (loading) {
    return (
      <div>
        <PageHeader title={t("merchant.favorites")} description={t("merchant.favoritesSub")} />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton h-48 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title={t("merchant.favorites")} description={t("merchant.favoritesSub")} />
        <ErrorState message={error} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title={t("merchant.favorites")} description={t("merchant.favoritesSub")} />

      {favorites.length === 0 ? (
        <EmptyState
          title={t("merchant.noFavorites")}
          message={t("merchant.favoritesSub")}
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {favorites.map((fav) => {
            const factory = fav.factory;
            return (
              <div
                key={fav.id}
                className="bg-white rounded-2xl border border-secondary-200 p-5 flex flex-col hover:shadow-card transition-all"
              >
                <div className="flex items-start gap-3 mb-3">
                  <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-accent-100 to-accent-200 flex items-center justify-center shrink-0">
                    <Building2 className="w-6 h-6 text-accent-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-display font-700 text-secondary-900 truncate">{factoryName(factory)}</h3>
                    <p className="text-xs text-secondary-400 flex items-center gap-1 truncate">
                      <Mail className="w-3 h-3" /> {factory?.email ?? "—"}
                    </p>
                  </div>
                  <Heart className="w-5 h-5 text-accent-500 fill-accent-500 shrink-0" />
                </div>

                <p className="text-sm text-secondary-500 line-clamp-2 mb-3 flex-1">
                  {factory?.company_type || factory?.address || "—"}
                </p>

                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    className="flex-1"
                    onClick={() => factory && viewProducts(factory)}
                    disabled={!factory}
                  >
                    <Package className="w-4 h-4" /> {t("merchant.viewProducts")}
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={removing === fav.factory_id}
                    onClick={() => setConfirmId(fav.factory_id)}
                    title={t("merchant.removeFromFavorites")}
                  >
                    <HeartOff className="w-4 h-4" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Remove confirm dialog */}
      <ConfirmDialog
        open={!!confirmId}
        title={t("merchant.removeFromFavorites")}
        message={confirmFavorite ? `${t("merchant.removeFromFavorites")}: ${factoryName(confirmFavorite.factory)}` : ""}
        confirmLabel={t("common.delete")}
        cancelLabel={t("common.cancel")}
        destructive
        loading={removing === confirmId}
        onConfirm={() => confirmFavorite && removeFromFavorites(confirmFavorite.id, confirmFavorite.factory_id)}
        onCancel={() => setConfirmId(null)}
      />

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
                      {formatCurrency(product.base_price)}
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
