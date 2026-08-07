import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import type { CustomerWishlistItem, Product, Profile, Category } from "@/lib/types";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, EmptyState, ErrorState } from "@/components/ui/states";
import { Heart, ShoppingCart, Trash2, Package, Building2 } from "lucide-react";

interface WishlistPageProps {
  onNavigate?: (section: string) => void;
}

type WishlistRow = CustomerWishlistItem & {
  product: (Product & {
    factory?: Pick<Profile, "company_name"> | null;
    category?: Pick<Category, "name"> | null;
  }) | null;
};

export default function WishlistPage({ onNavigate }: WishlistPageProps) {
  const { profile } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();

  const [items, setItems] = useState<WishlistRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const customerId = profile?.id;

  const loadWishlist = useCallback(async () => {
    if (!customerId) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from("customer_wishlist")
        .select(
          "*, product:products(*, factory:profiles!factory_id(company_name), category:categories(name))"
        )
        .eq("customer_id", customerId)
        .order("created_at", { ascending: false });
      if (err) throw err;
      setItems((data as WishlistRow[]) ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    if (customerId) loadWishlist();
  }, [customerId, loadWishlist]);

  const formatPrice = (n: number) =>
    new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-GB", {
      style: "currency",
      currency: "EGP",
      maximumFractionDigits: 0,
    }).format(n ?? 0);

  const productName = (p: Product | null | undefined): string => {
    if (!p) return "—";
    return lang === "ar" && p.name_ar ? p.name_ar : p.name;
  };

  async function handleAddToCart(item: WishlistRow) {
    if (!customerId || !item.product) return;
    setBusyId(item.id);
    try {
      const product = item.product;
      // Check if already in cart; if so, increment quantity
      const { data: existing, error: checkErr } = await supabase
        .from("customer_cart")
        .select("id, quantity")
        .eq("customer_id", customerId)
        .eq("product_id", product.id)
        .maybeSingle();

      if (checkErr) throw checkErr;

      if (existing) {
        const { error: upErr } = await supabase
          .from("customer_cart")
          .update({ quantity: (existing.quantity ?? 0) + 1 })
          .eq("id", existing.id);
        if (upErr) throw upErr;
      } else {
        const { error: inErr } = await supabase.from("customer_cart").insert({
          customer_id: customerId,
          product_id: product.id,
          factory_id: product.factory_id,
          unit_price: product.base_price,
          quantity: 1,
        });
        if (inErr) throw inErr;
      }
      notify(t("customer.addToCart"), "success");
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e), "error");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemove(item: WishlistRow) {
    if (!customerId) return;
    setBusyId(item.id);
    try {
      const { error: err } = await supabase
        .from("customer_wishlist")
        .delete()
        .eq("id", item.id);
      if (err) throw err;
      notify(t("customer.removeFromWishlist"), "success");
      setItems((prev) => prev.filter((x) => x.id !== item.id));
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e), "error");
    } finally {
      setBusyId(null);
    }
  }

  if (loading) {
    return (
      <div>
        <PageHeader title={t("customer.wishlist")} description={t("customer.wishlistSub")} />
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton h-72 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title={t("customer.wishlist")} description={t("customer.wishlistSub")} />
        <ErrorState message={error} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={t("customer.wishlist")}
        description={t("customer.wishlistSub")}
        action={
          items.length > 0 ? (
            <Badge tone="accent" dot>
              {new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US").format(items.length)}
            </Badge>
          ) : undefined
        }
      />

      {items.length === 0 ? (
        <EmptyState
          title={t("customer.noWishlist")}
          action={
            <Button size="sm" onClick={() => onNavigate?.("cu-cart")}>
              <ShoppingCart className="w-4 h-4" /> {t("customer.continueShopping")}
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {items.map((item) => {
            const product = item.product;
            const factoryName = product?.factory?.company_name;
            const categoryName = product?.category?.name;
            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-secondary-200 overflow-hidden flex flex-col hover:shadow-card transition-all"
              >
                {/* Image */}
                <div className="relative aspect-square bg-secondary-50 flex items-center justify-center">
                  {product?.image_url ? (
                    <img
                      src={product.image_url}
                      alt={productName(product)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Package className="w-12 h-12 text-secondary-300" />
                  )}
                  <div className="absolute top-2 end-2">
                    <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-white/90 text-error-500 shadow-sm">
                      <Heart className="w-4 h-4 fill-current" />
                    </span>
                  </div>
                </div>

                {/* Body */}
                <div className="p-4 flex flex-col flex-1">
                  {categoryName && (
                    <p className="text-[11px] font-600 text-accent-600 uppercase tracking-wide mb-1">
                      {categoryName}
                    </p>
                  )}
                  <h3 className="text-sm font-700 text-secondary-900 line-clamp-2 mb-1">
                    {productName(product)}
                  </h3>
                  {factoryName && (
                    <p className="text-xs text-secondary-400 flex items-center gap-1 mb-2 truncate">
                      <Building2 className="w-3 h-3 shrink-0" />
                      {factoryName}
                    </p>
                  )}
                  <p className="text-base font-800 text-secondary-900 mt-1 tabular-nums">
                    {formatPrice(product?.base_price ?? 0)}
                  </p>

                  <div className="flex items-center gap-2 mt-4 pt-1">
                    <Button
                      size="sm"
                      className="flex-1"
                      loading={busyId === item.id}
                      disabled={!product}
                      onClick={() => handleAddToCart(item)}
                    >
                      <ShoppingCart className="w-3.5 h-3.5" />
                      {t("customer.addToCart")}
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-error-600 hover:text-error-700 hover:bg-error-50"
                      loading={busyId === item.id}
                      onClick={() => handleRemove(item)}
                      title={t("customer.removeFromWishlist")}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
