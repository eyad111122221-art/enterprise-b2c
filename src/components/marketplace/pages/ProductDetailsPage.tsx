import { useEffect, useState, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useLang } from "@/context/LanguageContext";
import { useCountry } from "@/context/CountryContext";
import { useWishlist, useCompare } from "@/components/marketplace/hooks";
import type { WishlistItem, CompareItem } from "@/components/marketplace/hooks";
import { ProductCard } from "@/components/marketplace/cards";
import type { Product, Profile, Currency } from "@/lib/types";
import {
  Heart,
  GitCompare,
  Factory as FactoryIcon,
  ChevronRight,
  ArrowLeft,
  Tag,
  Package,
  Ruler,
  BarcodeIcon,
  Boxes,
  MessageCircle,
  Eye,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";

type ProductDetail = Product & {
  view_count?: number;
  factory: (Profile & { country?: { name: string } | null }) | null;
  category: { name: string } | null;
  brand: { name: string } | null;
  unit: { name: string } | null;
  currency: (Pick<Currency, "code" | "symbol">) | null;
};

type RelatedRow = Product & {
  factory: { company_name: string; country_id: string | null } | null;
  category: { name: string } | null;
  brand: { name: string } | null;
  unit: { name: string } | null;
};

interface ProductDetailsPageProps {
  productId: string;
  onNavigate: (page: string, params?: Record<string, string>) => void;
}

export default function ProductDetailsPage({ productId, onNavigate }: ProductDetailsPageProps) {
  const { t, lang, dir } = useLang();
  const { activeCountry } = useCountry();
  const selectedCountry = activeCountry?.id ?? null;
  const { has: hasWish, toggle: toggleWish } = useWishlist();
  const { has: hasCompare, toggle: toggleCompare, canAdd } = useCompare();

  const [product, setProduct] = useState<ProductDetail | null>(null);
  const [related, setRelated] = useState<RelatedRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const viewBumped = useRef(false);

  const name = product ? (lang === "ar" && product.name_ar ? product.name_ar : product.name) : "";
  const factoryName = product?.factory?.company_name ?? "—";

  // Load product
  useEffect(() => {
    let active = true;
    viewBumped.current = false;
    (async () => {
      setLoading(true);
      setError(null);
      setProduct(null);
      setRelated([]);
      try {
        const { data, error: err } = await supabase
          .from("products")
          .select(
            "*, factory:profiles!factory_id(*), category:categories(name), brand:brands(name), unit:product_units(name), currency:currencies(code, symbol)"
          )
          .eq("id", productId)
          .maybeSingle();
        if (err) throw err;
        if (!active) return;
        if (!data) {
          setError(t("market.productNotFound"));
          setLoading(false);
          return;
        }
        const row = data as ProductDetail;
        setProduct(row);

        // Related products (same category, exclude current, limit 4)
        if (row.category_id) {
          let rq = supabase
            .from("products")
            .select(
              "*, factory:profiles!factory_id(company_name, country_id), category:categories(name), brand:brands(name), unit:product_units(name)"
            )
            .eq("is_active", true)
            .eq("status", "active")
            .eq("category_id", row.category_id)
            .neq("id", productId)
            .limit(4);
          if (selectedCountry) rq = rq.eq("factory.country_id", selectedCountry);
          const { data: relData } = await rq;
          if (active) setRelated((relData as RelatedRow[]) ?? []);
        }

        // Increment view_count (fire-and-forget, once per mount)
        if (!viewBumped.current) {
          viewBumped.current = true;
          supabase
            .rpc("increment_product_view", { p_product_id: productId })
            .then(() => undefined, () => undefined);
        }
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
  }, [productId, selectedCountry]);

  const inWishlist = product ? hasWish(product.id) : false;
  const inCompare = product ? hasCompare(product.id) : false;

  const fmtPrice = (p: ProductDetail) => {
    const n = new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US", {
      maximumFractionDigits: 2,
    }).format(p.base_price);
    const sym = p.currency?.symbol ?? p.currency?.code ?? "";
    return dir === "rtl" ? `${n} ${sym}` : `${sym} ${n}`;
  };

  // ---------- Loading ----------
  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 lg:px-6 py-16" dir={dir}>
        <div className="flex flex-col items-center justify-center gap-4 py-24">
          <div className="w-10 h-10 border-2 border-primary-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-sm text-secondary-400">{t("common.loading")}</p>
        </div>
      </div>
    );
  }

  // ---------- Not found / error ----------
  if (error || !product) {
    return (
      <div className="max-w-3xl mx-auto px-4 lg:px-6 py-16" dir={dir}>
        <div className="flex flex-col items-center justify-center gap-4 py-20 text-center">
          <div className="w-16 h-16 rounded-full bg-error-50 flex items-center justify-center">
            <AlertCircle className="w-8 h-8 text-error-500" />
          </div>
          <p className="text-secondary-700 font-700 text-lg">{error ?? t("market.productNotFound")}</p>
          <button
            onClick={() => onNavigate("mp-catalog")}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-600 text-white text-sm font-600 hover:bg-primary-700 transition-colors"
          >
            <ArrowLeft className={`w-4 h-4 ${dir === "rtl" ? "rotate-180" : ""}`} />
            {t("market.backToCatalog")}
          </button>
        </div>
      </div>
    );
  }

  const wishItem: WishlistItem = {
    id: product.id,
    name: product.name,
    name_ar: product.name_ar,
    image_url: product.image_url,
    base_price: product.base_price,
    factory_name: factoryName,
  };
  const compareItem: CompareItem = {
    ...wishItem,
    category_name: product.category?.name,
    brand_name: product.brand?.name,
    unit_name: product.unit?.name,
    weight_kg: product.weight_kg,
    sku: product.sku,
    barcode: product.barcode,
    factory_id: product.factory_id,
    category_id: product.category_id,
    brand_id: product.brand_id,
  };

  const specs: { label: string; value: string | null | undefined }[] = [
    { label: t("market.category"), value: product.category?.name },
    { label: t("market.brand"), value: product.brand?.name },
    { label: t("market.factory"), value: factoryName },
    { label: "SKU", value: product.sku },
    { label: t("market.barcode"), value: product.barcode },
    { label: t("market.weight"), value: product.weight_kg != null ? `${product.weight_kg} kg` : null },
    { label: t("market.unit"), value: product.unit?.name },
    { label: t("market.price"), value: fmtPrice(product) },
    { label: "Status", value: product.status },
  ];

  return (
    <div className="bg-secondary-50 min-h-full" dir={dir}>
      <div className="max-w-7xl mx-auto px-4 lg:px-6 py-6 lg:py-8">
        {/* ---------- Breadcrumb ---------- */}
        <nav className="flex items-center gap-1.5 text-sm text-secondary-500 mb-6 flex-wrap">
          <button onClick={() => onNavigate("mp-home")} className="hover:text-primary-600 transition-colors font-500">
            {t("market.breadcrumbHome")}
          </button>
          <ChevronRight className={`w-3.5 h-3.5 text-secondary-300 ${dir === "rtl" ? "rotate-180" : ""}`} />
          <button onClick={() => onNavigate("mp-catalog")} className="hover:text-primary-600 transition-colors font-500">
            {t("market.catalog")}
          </button>
          <ChevronRight className={`w-3.5 h-3.5 text-secondary-300 ${dir === "rtl" ? "rotate-180" : ""}`} />
          <span className="text-secondary-900 font-600 truncate">{name}</span>
        </nav>

        {/* ---------- Main grid ---------- */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-10 mb-10">
          {/* Image */}
          <div className="bg-white rounded-2xl border border-secondary-200 overflow-hidden aspect-square flex items-center justify-center">
            {product.image_url ? (
              <img src={product.image_url} alt={name} className="w-full h-full object-cover" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-secondary-300 gap-3">
                <Package className="w-20 h-20" strokeWidth={1.2} />
                <p className="text-sm text-secondary-400">{t("market.noImage")}</p>
              </div>
            )}
          </div>

          {/* Details */}
          <div className="flex flex-col">
            {product.category?.name && (
              <span className="inline-flex items-center gap-1.5 self-start px-3 py-1 rounded-full bg-primary-50 text-primary-700 text-xs font-600 mb-3">
                <Tag className="w-3 h-3" />
                {product.category.name}
              </span>
            )}
            <h1 className="font-display font-800 text-2xl sm:text-3xl text-secondary-900 leading-tight">{name}</h1>

            {/* Factory link */}
            <button
              onClick={() => onNavigate("mp-factory", { id: product.factory_id })}
              className="inline-flex items-center gap-2 mt-3 text-sm text-secondary-600 hover:text-primary-600 transition-colors font-600 self-start"
            >
              <FactoryIcon className="w-4 h-4 text-primary-500" />
              {factoryName}
              {product.factory?.approval_status === "approved" && (
                <CheckCircle2 className="w-4 h-4 text-success-500" />
              )}
            </button>

            {/* Price */}
            <div className="mt-5 flex items-baseline gap-2">
              <span className="font-display font-800 text-3xl sm:text-4xl text-primary-600">{fmtPrice(product)}</span>
              {product.unit?.name && <span className="text-sm text-secondary-400 font-500">/ {product.unit.name}</span>}
            </div>

            {/* Quick facts */}
            <div className="mt-5 grid grid-cols-2 gap-3 text-sm">
              {product.sku && (
                <div className="flex items-center gap-2 text-secondary-600">
                  <BarcodeIcon className="w-4 h-4 text-secondary-400" />
                  <span className="text-secondary-400">SKU:</span>
                  <span className="font-600">{product.sku}</span>
                </div>
              )}
              {product.barcode && (
                <div className="flex items-center gap-2 text-secondary-600">
                  <BarcodeIcon className="w-4 h-4 text-secondary-400" />
                  <span className="text-secondary-400">{t("market.barcode")}:</span>
                  <span className="font-600">{product.barcode}</span>
                </div>
              )}
              {product.weight_kg != null && (
                <div className="flex items-center gap-2 text-secondary-600">
                  <Ruler className="w-4 h-4 text-secondary-400" />
                  <span className="text-secondary-400">{t("market.weight")}:</span>
                  <span className="font-600">{product.weight_kg} kg</span>
                </div>
              )}
              {product.unit?.name && (
                <div className="flex items-center gap-2 text-secondary-600">
                  <Boxes className="w-4 h-4 text-secondary-400" />
                  <span className="text-secondary-400">{t("market.unit")}:</span>
                  <span className="font-600">{product.unit.name}</span>
                </div>
              )}
              {typeof product.view_count === "number" && (
                <div className="flex items-center gap-2 text-secondary-600">
                  <Eye className="w-4 h-4 text-secondary-400" />
                  <span className="font-600">{new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US").format(product.view_count)}</span>
                  <span className="text-secondary-400">{t("market.views")}</span>
                </div>
              )}
            </div>

            {/* Tags */}
            {product.tags && product.tags.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-2">
                {product.tags.map((tag) => (
                  <span key={tag} className="px-2.5 py-1 rounded-lg bg-secondary-100 text-secondary-600 text-xs font-600">
                    #{tag}
                  </span>
                ))}
              </div>
            )}

            {/* Actions */}
            <div className="mt-7 flex flex-wrap gap-3">
              <button
                onClick={() => toggleWish(wishItem)}
                className={`inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-700 transition-colors ${inWishlist ? "bg-error-500 text-white hover:bg-error-600" : "bg-white border border-secondary-200 text-secondary-700 hover:border-error-300 hover:text-error-500"}`}
              >
                <Heart className="w-4 h-4" fill={inWishlist ? "currentColor" : "none"} />
                {inWishlist ? t("market.removeFromWishlist") : t("market.addToWishlist")}
              </button>
              <button
                onClick={() => {
                  if (inCompare || canAdd()) toggleCompare(compareItem);
                }}
                disabled={!inCompare && !canAdd()}
                className={`inline-flex items-center gap-2 px-5 py-3 rounded-xl text-sm font-700 transition-colors ${inCompare ? "bg-primary-600 text-white hover:bg-primary-700" : "bg-white border border-secondary-200 text-secondary-700 hover:border-primary-300 hover:text-primary-600"} disabled:opacity-40 disabled:cursor-not-allowed`}
              >
                <GitCompare className="w-4 h-4" />
                {inCompare ? t("market.removeFromCompare") : t("market.addToCompare")}
              </button>
              <button
                onClick={() => onNavigate("mp-factory", { id: product.factory_id })}
                className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-accent-500 text-white text-sm font-700 hover:bg-accent-600 transition-colors shadow-sm"
              >
                <MessageCircle className="w-4 h-4" />
                {t("market.contactFactory")}
              </button>
            </div>
          </div>
        </div>

        {/* ---------- Description ---------- */}
        {product.description && (
          <section className="bg-white rounded-2xl border border-secondary-200 p-6 lg:p-8 mb-6">
            <h2 className="font-display font-800 text-xl text-secondary-900 mb-3">{t("market.description")}</h2>
            <p className="text-sm text-secondary-600 leading-relaxed whitespace-pre-line">{product.description}</p>
          </section>
        )}

        {/* ---------- Specifications ---------- */}
        <section className="bg-white rounded-2xl border border-secondary-200 p-6 lg:p-8 mb-10">
          <h2 className="font-display font-800 text-xl text-secondary-900 mb-4">{t("market.specifications")}</h2>
          <div className="overflow-x-auto rounded-xl border border-secondary-100">
            <table className="w-full text-sm">
              <tbody>
                {specs
                  .filter((s) => s.value != null && s.value !== "")
                  .map((s, i) => (
                    <tr key={i} className={i % 2 === 0 ? "bg-secondary-50/50" : "bg-white"}>
                      <td className={`py-3 ${dir === "rtl" ? "pl-4" : "pr-4"} font-600 text-secondary-500 w-1/3 ${dir === "rtl" ? "text-right" : ""}`}>{s.label}</td>
                      <td className={`py-3 font-600 text-secondary-900 ${dir === "rtl" ? "text-right" : ""}`}>{s.value}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* ---------- Related products ---------- */}
        {related.length > 0 && (
          <section className="mb-10">
            <h2 className="font-display font-800 text-xl sm:text-2xl text-secondary-900 mb-5">{t("market.relatedProducts")}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
              {related.map((p) => (
                <ProductCard key={p.id} product={p} onNavigate={onNavigate} />
              ))}
            </div>
          </section>
        )}

        {/* ---------- Back link ---------- */}
        <div className="flex justify-center pb-6">
          <button
            onClick={() => onNavigate("mp-catalog")}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-secondary-200 text-secondary-700 text-sm font-600 hover:border-primary-300 hover:text-primary-600 transition-colors"
          >
            <ArrowLeft className={`w-4 h-4 ${dir === "rtl" ? "rotate-180" : ""}`} />
            {t("market.backToCatalog")}
          </button>
        </div>
      </div>
    </div>
  );
}
