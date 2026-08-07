import { useLang } from "@/context/LanguageContext";
import { useWishlist } from "@/components/marketplace/hooks";
import { Heart, Trash2, Package, X, ArrowRight } from "lucide-react";

interface Props {
  onNavigate: (page: string, params?: Record<string, string>) => void;
}

export default function WishlistPage({ onNavigate }: Props) {
  const { t, lang, dir } = useLang();
  const { items, remove, clear, count } = useWishlist();

  const fmt = (v: number) =>
    new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US").format(v);

  // ---- Empty state ----
  if (items.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 lg:px-6 py-6">
        <div className="bg-white rounded-2xl border border-secondary-200 p-10 lg:p-16 text-center">
          <div className="w-20 h-20 rounded-2xl bg-error-50 flex items-center justify-center mx-auto mb-5">
            <Heart className="w-10 h-10 text-error-400" />
          </div>
          <h1 className="font-display font-800 text-xl text-secondary-900 mb-2">
            {t("market.wishlistTitle")}
          </h1>
          <p className="text-sm text-secondary-500 max-w-md mx-auto mb-6">
            {t("market.noWishlistItems")}
          </p>
          <button
            onClick={() => onNavigate("mp-catalog")}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary-600 text-white text-sm font-600 hover:bg-primary-700 transition-colors shadow-sm"
          >
            <Package className="w-4 h-4" />
            {t("market.exploreProducts")}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 lg:px-6 py-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-error-500 to-error-700 flex items-center justify-center shrink-0">
            <Heart className="w-6 h-6 text-white" fill="currentColor" />
          </div>
          <div>
            <h1 className="font-display font-800 text-xl lg:text-2xl text-secondary-900">
              {t("market.wishlistTitle")}
            </h1>
            <p className="text-sm text-secondary-500 mt-0.5">
              {fmt(count)}{" "}
              {lang === "ar" ? (count === 1 ? "منتج في مفضلتك" : "منتجات في مفضلتك") : (count === 1 ? "item in your wishlist" : "items in your wishlist")}
            </p>
          </div>
        </div>
        <button
          onClick={clear}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-secondary-200 text-sm font-600 text-secondary-600 hover:text-error-600 hover:border-error-300 hover:bg-error-50 transition-all self-start sm:self-auto"
        >
          <Trash2 className="w-4 h-4" />
          {t("market.clearAll")}
        </button>
      </div>

      {/* Grid of saved products */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 lg:gap-4">
        {items.map((item) => {
          const name = lang === "ar" && item.name_ar ? item.name_ar : item.name;
          return (
            <div
              key={item.id}
              className="group bg-white rounded-xl border border-secondary-200 overflow-hidden hover:shadow-elev transition-all duration-300 flex flex-col"
            >
              {/* Image */}
              <div
                className="relative aspect-square bg-secondary-50 overflow-hidden cursor-pointer"
                onClick={() => onNavigate("mp-product", { id: item.id })}
              >
                {item.image_url ? (
                  <img
                    src={item.image_url}
                    alt={name}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    loading="lazy"
                    onError={(e) => { e.currentTarget.style.display = 'none'; }}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-secondary-300">
                    <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                )}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    remove(item.id);
                  }}
                  className={`absolute top-2 ${dir === "rtl" ? "left-2" : "right-2"} w-8 h-8 rounded-full flex items-center justify-center transition-all bg-error-500 text-white hover:bg-error-600`}
                  title={t("market.removeFromWishlist")}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Body */}
              <div className="p-3 flex flex-col flex-1">
                {item.factory_name && (
                  <p className="text-[11px] text-secondary-400 font-500 truncate">
                    {item.factory_name}
                  </p>
                )}
                <h3
                  className="font-600 text-secondary-900 text-sm mt-0.5 line-clamp-2 cursor-pointer hover:text-primary-600"
                  onClick={() => onNavigate("mp-product", { id: item.id })}
                >
                  {name}
                </h3>
                <div className="mt-auto pt-3 flex items-center justify-between gap-2">
                  <p className="font-700 text-primary-600 text-sm">
                    {fmt(item.base_price)}
                  </p>
                </div>
                <button
                  onClick={() => onNavigate("mp-product", { id: item.id })}
                  className="mt-2 inline-flex items-center justify-center gap-1.5 w-full px-3 py-2 rounded-lg bg-primary-50 text-primary-700 text-xs font-600 hover:bg-primary-100 transition-colors"
                >
                  {t("market.viewDetails")}
                  <ArrowRight className={`w-3.5 h-3.5 ${dir === "rtl" ? "rotate-180" : ""}`} />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
