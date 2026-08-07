import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import type { Product, Profile, Category } from "@/lib/types";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Input, Field, Select } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, EmptyState, ErrorState } from "@/components/ui/states";
import { Search, Download, Package, CheckCircle2, Factory } from "lucide-react";

type ProductWithRelations = Product & {
  factory: Pick<Profile, "company_name"> | null;
  category: Pick<Category, "name"> | null;
};

interface CatalogIdRow {
  source_product_id: string;
}

export default function BrowseProductsPage() {
  const { profile, dropshipperEmployee } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();
  const dropshipperId =
    profile?.account_type === "dropshipper" ? profile.id : dropshipperEmployee?.dropshipper_id;

  const [products, setProducts] = useState<ProductWithRelations[]>([]);
  const [factories, setFactories] = useState<{ id: string; name: string }[]>([]);
  const [catalogIds, setCatalogIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [factoryFilter, setFactoryFilter] = useState("");

  // import modal
  const [importTarget, setImportTarget] = useState<ProductWithRelations | null>(null);
  const [markup, setMarkup] = useState("20");
  const [retailPrice, setRetailPrice] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!dropshipperId) {
      setLoading(false);
      return;
    }
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dropshipperId]);

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const [productsRes, catalogRes] = await Promise.all([
        supabase
          .from("products")
          .select("*, factory:profiles!factory_id(company_name), category:categories(name)")
          .eq("status", "active")
          .eq("is_active", true)
          .order("created_at", { ascending: false }),
        supabase
          .from("dropshipper_catalog")
          .select("source_product_id")
          .eq("dropshipper_id", dropshipperId),
      ]);
      if (productsRes.error) throw productsRes.error;
      if (catalogRes.error) throw catalogRes.error;

      const prods = (productsRes.data as ProductWithRelations[]) ?? [];
      setProducts(prods);
      setCatalogIds(
        new Set(((catalogRes.data as CatalogIdRow[]) ?? []).map((r) => r.source_product_id))
      );

      // Build unique factory list
      const facMap = new Map<string, string>();
      prods.forEach((p) => {
        if (p.factory_id && p.factory?.company_name) {
          if (!facMap.has(p.factory_id)) facMap.set(p.factory_id, p.factory.company_name);
        }
      });
      setFactories(Array.from(facMap, ([id, name]) => ({ id, name })));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  const filtered = useMemo(() => {
    return products.filter((p) => {
      const matchesSearch =
        !search ||
        p.name.toLowerCase().includes(search.toLowerCase()) ||
        (p.name_ar ?? "").includes(search);
      const matchesFactory = !factoryFilter || p.factory_id === factoryFilter;
      return matchesSearch && matchesFactory;
    });
  }, [products, search, factoryFilter]);

  function openImport(product: ProductWithRelations) {
    const defaultMarkup = 20;
    setImportTarget(product);
    setMarkup(String(defaultMarkup));
    setRetailPrice(String((product.base_price * (1 + defaultMarkup / 100)).toFixed(2)));
  }

  function onMarkupChange(val: string) {
    setMarkup(val);
    if (importTarget) {
      const m = parseFloat(val) || 0;
      setRetailPrice(String((importTarget.base_price * (1 + m / 100)).toFixed(2)));
    }
  }

  async function handleImport() {
    if (!importTarget || !dropshipperId) return;
    const markupNum = parseFloat(markup) || 0;
    const retail = parseFloat(retailPrice) || importTarget.base_price * (1 + markupNum / 100);
    setSaving(true);
    try {
      const { error: insertErr } = await supabase.from("dropshipper_catalog").insert({
        dropshipper_id: dropshipperId,
        source_product_id: importTarget.id,
        factory_id: importTarget.factory_id,
        cost_price: importTarget.base_price,
        retail_price: retail,
        markup_percent: markupNum,
        is_active: true,
      });
      if (insertErr) throw insertErr;

      await supabase.from("dropshipper_imports").insert({
        dropshipper_id: dropshipperId,
        factory_id: importTarget.factory_id,
        import_count: 1,
        markup_percent: markupNum,
        status: "completed",
      });

      setCatalogIds((prev) => new Set(prev).add(importTarget.id));
      notify(t("dropshipper.importSuccess"), "success");
      setImportTarget(null);
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e), "error");
    } finally {
      setSaving(false);
    }
  }

  const formatCurrency = (n: number) =>
    new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-GB", {
      style: "currency",
      currency: "EGP",
      maximumFractionDigits: 2,
    }).format(n ?? 0);

  if (loading) {
    return (
      <div>
        <PageHeader title={t("dropshipper.browse")} description={t("dropshipper.browseSub")} />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="skeleton h-64 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title={t("dropshipper.browse")} description={t("dropshipper.browseSub")} />
        <ErrorState message={error} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title={t("dropshipper.browse")} description={t("dropshipper.browseSub")} />

      {/* Search + filter */}
      <div className="flex flex-col sm:flex-row gap-3 mb-5">
        <div className="relative flex-1">
          <Search className="absolute top-1/2 -translate-y-1/2 start-3 w-4 h-4 text-secondary-400" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("dropshipper.searchProducts")}
            className="ps-9"
          />
        </div>
        <div className="sm:w-64">
          <Select
            value={factoryFilter}
            onChange={(e) => setFactoryFilter(e.target.value)}
            placeholder={t("dropshipper.allFactories")}
            options={factories.map((f) => ({ value: f.id, label: f.name }))}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title={t("dropshipper.noProducts")} />
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {filtered.map((product) => {
            const inCatalog = catalogIds.has(product.id);
            const productName =
              lang === "ar" && product.name_ar ? product.name_ar : product.name;
            return (
              <div
                key={product.id}
                className="bg-white rounded-xl border border-secondary-200 overflow-hidden hover:shadow-card transition-all flex flex-col"
              >
                <div className="aspect-square bg-secondary-50 relative">
                  {product.image_url ? (
                    <img
                      src={product.image_url}
                      alt={productName}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Package className="w-10 h-10 text-secondary-300" />
                    </div>
                  )}
                  {inCatalog && (
                    <div className="absolute top-2 end-2">
                      <Badge tone="success" dot>
                        <CheckCircle2 className="w-3 h-3" />
                        {t("dropshipper.alreadyInCatalog")}
                      </Badge>
                    </div>
                  )}
                </div>
                <div className="p-4 flex flex-col gap-2 flex-1">
                  <div className="flex-1">
                    <p className="text-sm font-600 text-secondary-900 line-clamp-2">{productName}</p>
                    <p className="text-xs text-secondary-400 mt-0.5 flex items-center gap-1 truncate">
                      <Factory className="w-3 h-3" />
                      {product.factory?.company_name ?? "—"}
                    </p>
                    {product.category?.name && (
                      <p className="text-xs text-secondary-400 mt-0.5 truncate">
                        {product.category.name}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs text-secondary-400">{t("dropshipper.factoryPrice")}</p>
                      <p className="text-sm font-700 text-secondary-900 tabular-nums">
                        {formatCurrency(product.base_price)}
                      </p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant={inCatalog ? "secondary" : "primary"}
                    disabled={inCatalog}
                    onClick={() => openImport(product)}
                    className="w-full"
                  >
                    <Download className="w-4 h-4" />
                    {inCatalog ? t("dropshipper.alreadyInCatalog") : t("dropshipper.importProduct")}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Import Modal */}
      <Modal
        open={!!importTarget}
        title={t("dropshipper.importProduct")}
        onClose={() => setImportTarget(null)}
        size="sm"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setImportTarget(null)}>
              {t("common.cancel")}
            </Button>
            <Button size="sm" loading={saving} onClick={handleImport}>
              {t("common.save")}
            </Button>
          </>
        }
      >
        {importTarget && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary-50">
              <div className="w-10 h-10 rounded-lg bg-secondary-100 flex items-center justify-center shrink-0">
                <Package className="w-5 h-5 text-secondary-500" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-600 text-secondary-900 truncate">
                  {lang === "ar" && importTarget.name_ar ? importTarget.name_ar : importTarget.name}
                </p>
                <p className="text-xs text-secondary-400">
                  {t("dropshipper.factoryPrice")}: {formatCurrency(importTarget.base_price)}
                </p>
              </div>
            </div>
            <Field label={t("dropshipper.markup") + " %"} required>
              <Input
                type="number"
                value={markup}
                onChange={(e) => onMarkupChange(e.target.value)}
                min="0"
                step="1"
              />
            </Field>
            <Field label={t("dropshipper.yourPrice")} required>
              <Input
                type="number"
                value={retailPrice}
                onChange={(e) => setRetailPrice(e.target.value)}
                min="0"
                step="0.01"
              />
            </Field>
            <div className="flex items-center justify-between p-3 rounded-lg bg-success-50 border border-success-200">
              <span className="text-xs font-600 text-success-700">{t("dropshipper.margin")}</span>
              <span className="text-sm font-700 text-success-800 tabular-nums">
                {formatCurrency(
                  (parseFloat(retailPrice) || 0) - importTarget.base_price
                )}
              </span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
