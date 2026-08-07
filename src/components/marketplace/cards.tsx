import { useLang } from "@/context/LanguageContext";
import { useWishlist, useCompare, type WishlistItem, type CompareItem } from "./hooks";
import { Heart } from "lucide-react";
import type { Product, Profile } from "@/lib/types";

interface ProductCardData {
  id: string;
  name: string;
  name_ar?: string | null;
  image_url?: string | null;
  base_price: number;
  factory_id: string;
  category_id?: string | null;
  brand_id?: string | null;
  unit_id?: string | null;
  sku?: string | null;
  barcode?: string | null;
  weight_kg?: number | null;
  factory?: { company_name: string } | null;
  category?: { name: string } | null;
  brand?: { name: string } | null;
  unit?: { name: string } | null;
}

export function ProductCard({
  product,
  onNavigate,
}: {
  product: ProductCardData;
  onNavigate: (page: string, params?: Record<string, string>) => void;
}) {
  const { t, lang, dir } = useLang();
  const { has: hasWish, toggle: toggleWish } = useWishlist();
  const { has: hasCompare, toggle: toggleCompare, canAdd } = useCompare();

  const name = (lang === "ar" && product.name_ar) ? product.name_ar : product.name;
  const factoryName = product.factory?.company_name ?? "—";
  const inWishlist = hasWish(product.id);
  const inCompare = hasCompare(product.id);

  const wishItem: WishlistItem = {
    id: product.id, name: product.name, name_ar: product.name_ar,
    image_url: product.image_url, base_price: product.base_price, factory_name: factoryName,
  };
  const compareItem: CompareItem = {
    ...wishItem,
    category_name: product.category?.name, brand_name: product.brand?.name,
    unit_name: product.unit?.name, weight_kg: product.weight_kg,
    sku: product.sku, barcode: product.barcode,
    factory_id: product.factory_id, category_id: product.category_id, brand_id: product.brand_id,
  };

  return (
    <div className="group bg-white rounded-xl border border-secondary-200 overflow-hidden hover:shadow-elev transition-all duration-300 flex flex-col">
      <div className="relative aspect-square bg-secondary-50 overflow-hidden cursor-pointer" onClick={() => onNavigate("mp-product", { id: product.id })}>
        {product.image_url ? (
          <img src={product.image_url} alt={name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" loading="lazy" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-secondary-300">
            <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>
          </div>
        )}
        <button
          onClick={(e) => { e.stopPropagation(); toggleWish(wishItem); }}
          className={`absolute top-2 ${dir === "rtl" ? "left-2" : "right-2"} w-8 h-8 rounded-full flex items-center justify-center transition-all ${inWishlist ? "bg-error-500 text-white" : "bg-white/90 text-secondary-400 hover:text-error-500"}`}
        >
          <Heart className="w-4 h-4" fill={inWishlist ? "currentColor" : "none"} />
        </button>
      </div>
      <div className="p-3 flex flex-col flex-1">
        <p className="text-[11px] text-secondary-400 font-500 truncate">{factoryName}</p>
        <h3 className="font-600 text-secondary-900 text-sm mt-0.5 line-clamp-2 cursor-pointer hover:text-primary-600" onClick={() => onNavigate("mp-product", { id: product.id })}>{name}</h3>
        {product.category?.name && <p className="text-xs text-secondary-400 mt-1">{product.category.name}</p>}
        <div className="mt-auto pt-3 flex items-center justify-between">
          <p className="font-700 text-primary-600">{new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US").format(product.base_price)}</p>
          <button
            onClick={(e) => { e.stopPropagation(); if (inCompare || canAdd()) toggleCompare(compareItem); }}
            disabled={!inCompare && !canAdd()}
            className={`text-[11px] font-600 px-2 py-1 rounded-lg transition-all ${inCompare ? "bg-primary-50 text-primary-700" : "bg-secondary-100 text-secondary-500 hover:bg-secondary-200"} disabled:opacity-40 disabled:cursor-not-allowed`}
          >
            {inCompare ? t("market.removeFromCompare") : t("market.addToCompare")}
          </button>
        </div>
      </div>
    </div>
  );
}

export function FactoryCard({
  factory,
  productCount,
  onNavigate,
}: {
  factory: Profile;
  productCount?: number;
  onNavigate: (page: string, params?: Record<string, string>) => void;
}) {
  const { t, lang } = useLang();
  const name = factory.company_name ?? factory.full_name ?? "—";

  return (
    <div className="group bg-white rounded-xl border border-secondary-200 p-5 hover:shadow-elev transition-all duration-300 cursor-pointer" onClick={() => onNavigate("mp-factory", { id: factory.id })}>
      <div className="flex items-start gap-4">
        <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-accent-400 to-accent-600 flex items-center justify-center shrink-0">
          <span className="text-white font-700 text-lg">{name.charAt(0).toUpperCase()}</span>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3 className="font-700 text-secondary-900 text-sm truncate group-hover:text-primary-600">{name}</h3>
            {factory.approval_status === "approved" && (
              <span className="shrink-0 inline-flex items-center gap-1 text-[10px] font-600 text-success-600 bg-success-50 px-1.5 py-0.5 rounded">
                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 20 20"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" /></svg>
                {t("market.verifiedFactory")}
              </span>
            )}
          </div>
          {factory.company_type && <p className="text-xs text-secondary-400 mt-0.5">{factory.company_type}</p>}
          {factory.address && <p className="text-xs text-secondary-400 mt-1 truncate">{factory.address}</p>}
          {productCount !== undefined && <p className="text-xs text-primary-600 font-600 mt-2">{productCount} {t("market.productsCount")}</p>}
        </div>
      </div>
    </div>
  );
}

export function CategoryCard({
  id,
  name,
  count,
  icon,
  onNavigate,
}: {
  id: string;
  name: string;
  count?: number;
  icon?: string;
  onNavigate: (page: string, params?: Record<string, string>) => void;
}) {
  const { t } = useLang();
  return (
    <button
      onClick={() => onNavigate("mp-catalog", { category: id })}
      className="group bg-white rounded-xl border border-secondary-200 p-5 hover:shadow-elev hover:border-primary-300 transition-all duration-300 text-center"
    >
      <div className="w-12 h-12 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center mx-auto mb-3 group-hover:scale-110 transition-transform">
        {icon ? <span className="text-2xl">{icon}</span> : <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2H6a2 2 0 01-2-2v-2zM14 16a2 2 0 012-2h2a2 2 0 012 2v2a2 2 0 01-2 2h-2a2 2 0 01-2-2v-2z" /></svg>}
      </div>
      <p className="font-600 text-secondary-900 text-sm group-hover:text-primary-600">{name}</p>
      {count !== undefined && <p className="text-xs text-secondary-400 mt-1">{count} {t("market.productsCount")}</p>}
    </button>
  );
}

export function BrandCard({
  id,
  name,
  count,
  onNavigate,
}: {
  id: string;
  name: string;
  count?: number;
  onNavigate: (page: string, params?: Record<string, string>) => void;
}) {
  const { t } = useLang();
  return (
    <button
      onClick={() => onNavigate("mp-catalog", { brand: id })}
      className="group bg-white rounded-xl border border-secondary-200 p-5 hover:shadow-elev hover:border-primary-300 transition-all duration-300 text-center"
    >
      <div className="w-12 h-12 rounded-xl bg-accent-50 text-accent-600 flex items-center justify-center mx-auto mb-3 group-hover:scale-110 transition-transform">
        <span className="font-700 text-lg">{name.charAt(0).toUpperCase()}</span>
      </div>
      <p className="font-600 text-secondary-900 text-sm group-hover:text-primary-600">{name}</p>
      {count !== undefined && <p className="text-xs text-secondary-400 mt-1">{count} {t("market.productsCount")}</p>}
    </button>
  );
}
