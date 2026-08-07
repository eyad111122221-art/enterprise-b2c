import { useLang } from "@/context/LanguageContext";
import { useCompare } from "@/components/marketplace/hooks";
import { GitCompare, Trash2, Package, X, ArrowRight, Info } from "lucide-react";

interface Props {
  onNavigate: (page: string, params?: Record<string, string>) => void;
}

export default function ComparePage({ onNavigate }: Props) {
  const { t, lang, dir } = useLang();
  const { items, remove, clear, count } = useCompare();

  const fmt = (v: number) =>
    new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US").format(v);

  // ---- Empty state ----
  if (items.length === 0) {
    return (
      <div className="max-w-7xl mx-auto px-4 lg:px-6 py-6">
        <div className="bg-white rounded-2xl border border-secondary-200 p-10 lg:p-16 text-center">
          <div className="w-20 h-20 rounded-2xl bg-primary-50 flex items-center justify-center mx-auto mb-5">
            <GitCompare className="w-10 h-10 text-primary-400" />
          </div>
          <h1 className="font-display font-800 text-xl text-secondary-900 mb-2">
            {t("market.compareTitle")}
          </h1>
          <p className="text-sm text-secondary-500 max-w-md mx-auto mb-6">
            {t("market.noCompareItems")}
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
          <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center shrink-0">
            <GitCompare className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="font-display font-800 text-xl lg:text-2xl text-secondary-900">
              {t("market.compareTitle")}
            </h1>
            <p className="text-sm text-secondary-500 mt-0.5">{t("market.compareSub")}</p>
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

      {/* Hint when fewer than 2 items */}
      {count < 2 && (
        <div className="flex items-start gap-2.5 bg-accent-50 border border-accent-200 rounded-xl p-3.5 mb-5 text-sm text-accent-800">
          <Info className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{t("market.compareMax")}</span>
        </div>
      )}

      {/* Comparison table — horizontally scrollable on mobile */}
      <div className="bg-white rounded-2xl border border-secondary-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full border-collapse min-w-[640px]">
            <tbody>
              {/* Image row */}
              <tr className="border-b border-secondary-100">
                <td className="sticky left-0 z-10 bg-white w-28 min-w-[7rem] p-3 text-xs font-600 text-secondary-400 align-middle">
                  &nbsp;
                </td>
                {items.map((item) => (
                  <td key={item.id} className="p-3 align-top" style={{ minWidth: 160 }}>
                    <div className="relative aspect-square bg-secondary-50 rounded-xl overflow-hidden">
                      {item.image_url ? (
                        <img
                          src={item.image_url}
                          alt={item.name}
                          className="w-full h-full object-cover"
                          loading="lazy"
                          onError={(e) => { e.currentTarget.style.display = 'none'; }}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-secondary-300">
                          <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                          </svg>
                        </div>
                      )}
                      <button
                        onClick={() => remove(item.id)}
                        className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-white/90 backdrop-blur-sm flex items-center justify-center text-secondary-400 hover:text-error-600 hover:bg-white transition-colors"
                        title={t("market.compareRemove")}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                ))}
              </tr>

              {/* Name */}
              <CompareRow label={t("market.compareName")}>
                {items.map((item) => {
                  const name = lang === "ar" && item.name_ar ? item.name_ar : item.name;
                  return (
                    <td key={item.id} className="p-3 align-top" style={{ minWidth: 160 }}>
                      <p className="font-700 text-secondary-900 text-sm leading-snug">{name}</p>
                    </td>
                  );
                })}
              </CompareRow>

              {/* Price */}
              <CompareRow label={t("market.comparePrice")}>
                {items.map((item) => (
                  <td key={item.id} className="p-3 align-top" style={{ minWidth: 160 }}>
                    <p className="font-800 text-primary-600 text-base">
                      {fmt(item.base_price)}
                    </p>
                  </td>
                ))}
              </CompareRow>

              {/* Factory */}
              <CompareRow label={t("market.compareFactory")}>
                {items.map((item) => (
                  <td key={item.id} className="p-3 align-top" style={{ minWidth: 160 }}>
                    <p className="text-sm text-secondary-700 font-600">
                      {item.factory_name ?? "—"}
                    </p>
                  </td>
                ))}
              </CompareRow>

              {/* Category */}
              <CompareRow label={t("market.compareCategory")}>
                {items.map((item) => (
                  <td key={item.id} className="p-3 align-top" style={{ minWidth: 160 }}>
                    <p className="text-sm text-secondary-700">
                      {item.category_name ?? "—"}
                    </p>
                  </td>
                ))}
              </CompareRow>

              {/* Brand */}
              <CompareRow label={t("market.compareBrand")}>
                {items.map((item) => (
                  <td key={item.id} className="p-3 align-top" style={{ minWidth: 160 }}>
                    <p className="text-sm text-secondary-700">
                      {item.brand_name ?? "—"}
                    </p>
                  </td>
                ))}
              </CompareRow>

              {/* Unit */}
              <CompareRow label={t("market.compareUnit")}>
                {items.map((item) => (
                  <td key={item.id} className="p-3 align-top" style={{ minWidth: 160 }}>
                    <p className="text-sm text-secondary-700">
                      {item.unit_name ?? "—"}
                    </p>
                  </td>
                ))}
              </CompareRow>

              {/* Weight */}
              <CompareRow label={t("market.compareWeight")}>
                {items.map((item) => (
                  <td key={item.id} className="p-3 align-top" style={{ minWidth: 160 }}>
                    <p className="text-sm text-secondary-700">
                      {item.weight_kg != null ? `${fmt(item.weight_kg)} kg` : "—"}
                    </p>
                  </td>
                ))}
              </CompareRow>

              {/* SKU */}
              <CompareRow label={t("market.compareSku")}>
                {items.map((item) => (
                  <td key={item.id} className="p-3 align-top" style={{ minWidth: 160 }}>
                    <p className="text-sm text-secondary-700 font-mono">
                      {item.sku ?? "—"}
                    </p>
                  </td>
                ))}
              </CompareRow>

              {/* Action row */}
              <CompareRow label={t("market.viewDetails")} last>
                {items.map((item) => (
                  <td key={item.id} className="p-3 align-top" style={{ minWidth: 160 }}>
                    <button
                      onClick={() => onNavigate("mp-product", { id: item.id })}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-primary-600 text-white text-xs font-600 hover:bg-primary-700 transition-colors w-full justify-center"
                    >
                      {t("market.viewDetails")}
                      <ArrowRight className={`w-3.5 h-3.5 ${dir === "rtl" ? "rotate-180" : ""}`} />
                    </button>
                  </td>
                ))}
              </CompareRow>
            </tbody>
          </table>
        </div>
      </div>

      {/* Footer hint */}
      <p className="text-xs text-secondary-400 mt-4 text-center">
        {t("market.compareMax")}
      </p>
    </div>
  );
}

function CompareRow({
  label,
  last,
  children,
}: {
  label: string;
  last?: boolean;
  children: React.ReactNode;
}) {
  return (
    <tr className={`${last ? "" : "border-b border-secondary-100"} hover:bg-secondary-50/50`}>
      <td className="sticky left-0 z-10 bg-white w-28 min-w-[7rem] p-3 text-xs font-600 text-secondary-400 align-middle uppercase tracking-wide">
        {label}
      </td>
      {children}
    </tr>
  );
}
