import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { formatDateTime as formatDate } from "@/lib/formatUtils";
import type { Product, Profile, DropshipperImport } from "@/lib/types";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { Input, Field, Select } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import {
  Download,
  Package,
  CheckCircle2,
  Factory,
  History,
  Loader2,
} from "lucide-react";

type FactoryProduct = Product;
type ImportRow = DropshipperImport & {
  factory: Pick<Profile, "company_name"> | null;
};

interface CatalogIdRow {
  source_product_id: string;
}

export default function ImportProductsPage() {
  const { profile, dropshipperEmployee } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();
  const dropshipperId =
    profile?.account_type === "dropshipper" ? profile.id : dropshipperEmployee?.dropshipper_id;

  const [factories, setFactories] = useState<{ id: string; name: string }[]>([]);
  const [selectedFactory, setSelectedFactory] = useState("");
  const [factoryProducts, setFactoryProducts] = useState<FactoryProduct[]>([]);
  const [catalogIds, setCatalogIds] = useState<Set<string>>(new Set());
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [markup, setMarkup] = useState("20");
  const [loadingFactories, setLoadingFactories] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imports, setImports] = useState<ImportRow[]>([]);
  const [loadingImports, setLoadingImports] = useState(true);

  useEffect(() => {
    if (!dropshipperId) {
      setLoadingFactories(false);
      setLoadingImports(false);
      return;
    }
    loadFactories();
    loadCatalogIds();
    loadImports();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dropshipperId]);

  async function loadFactories() {
    setLoadingFactories(true);
    setError(null);
    try {
      // Approved factories
      const { data, error: err } = await supabase
        .from("profiles")
        .select("id, company_name")
        .eq("account_type", "factory")
        .eq("approval_status", "approved")
        .eq("is_active", true)
        .order("company_name", { ascending: true });
      if (err) throw err;
      setFactories(
        ((data as Pick<Profile, "id" | "company_name">[]) ?? []).map((f) => ({
          id: f.id,
          name: f.company_name ?? f.id,
        }))
      );
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoadingFactories(false);
    }
  }

  async function loadCatalogIds() {
    try {
      const { data, error: err } = await supabase
        .from("dropshipper_catalog")
        .select("source_product_id")
        .eq("dropshipper_id", dropshipperId);
      if (err) throw err;
      setCatalogIds(
        new Set(((data as CatalogIdRow[]) ?? []).map((r) => r.source_product_id))
      );
    } catch (e) {
      // non-fatal
      /* error handled */
    }
  }

  async function loadImports() {
    setLoadingImports(true);
    try {
      const { data, error: err } = await supabase
        .from("dropshipper_imports")
        .select("*, factory:profiles!factory_id(company_name)")
        .eq("dropshipper_id", dropshipperId)
        .order("created_at", { ascending: false });
      if (err) throw err;
      setImports((data as ImportRow[]) ?? []);
    } catch (e) {
      /* error handled */
    } finally {
      setLoadingImports(false);
    }
  }

  // Load products when factory changes
  useEffect(() => {
    if (!selectedFactory) {
      setFactoryProducts([]);
      setSelectedIds(new Set());
      return;
    }
    loadFactoryProducts();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedFactory]);

  async function loadFactoryProducts() {
    setLoadingProducts(true);
    try {
      const { data, error: err } = await supabase
        .from("products")
        .select("*")
        .eq("factory_id", selectedFactory)
        .eq("status", "active")
        .eq("is_active", true)
        .order("name", { ascending: true });
      if (err) throw err;
      setFactoryProducts((data as FactoryProduct[]) ?? []);
      setSelectedIds(new Set());
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e), "error");
    } finally {
      setLoadingProducts(false);
    }
  }

  const importableProducts = useMemo(
    () => factoryProducts.filter((p) => !catalogIds.has(p.id)),
    [factoryProducts, catalogIds]
  );

  function toggleSelected(id: string) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll() {
    if (selectedIds.size === importableProducts.length) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(importableProducts.map((p) => p.id)));
    }
  }

  async function importSelected() {
    if (!dropshipperId || !selectedFactory || selectedIds.size === 0) return;
    setImporting(true);
    try {
      const markupNum = parseFloat(markup) || 0;
      const selected = factoryProducts.filter((p) => selectedIds.has(p.id));
      const catalogRows = selected.map((p) => ({
        dropshipper_id: dropshipperId,
        source_product_id: p.id,
        factory_id: selectedFactory,
        cost_price: p.base_price,
        retail_price: Number((p.base_price * (1 + markupNum / 100)).toFixed(2)),
        markup_percent: markupNum,
        is_active: true,
      }));
      const { error: catErr } = await supabase
        .from("dropshipper_catalog")
        .insert(catalogRows);
      if (catErr) throw catErr;

      await supabase.from("dropshipper_imports").insert({
        dropshipper_id: dropshipperId,
        factory_id: selectedFactory,
        import_count: selected.length,
        markup_percent: markupNum,
        status: "completed",
      });

      setCatalogIds((prev) => {
        const next = new Set(prev);
        selected.forEach((p) => next.add(p.id));
        return next;
      });
      setSelectedIds(new Set());
      notify(t("dropshipper.importSuccess"), "success");
      loadImports();
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e), "error");
    } finally {
      setImporting(false);
    }
  }

  const formatCurrency = (n: number) =>
    new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-GB", {
      style: "currency",
      currency: "EGP",
      maximumFractionDigits: 2,
    }).format(n ?? 0);

  const markupNum = parseFloat(markup) || 0;

  if (loadingFactories) {
    return (
      <div>
        <PageHeader title={t("dropshipper.imports")} description={t("dropshipper.importsSub")} />
        <div className="space-y-4">
          <div className="skeleton h-16 rounded-xl" />
          <div className="skeleton h-64 rounded-xl" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title={t("dropshipper.imports")} description={t("dropshipper.importsSub")} />
        <ErrorState message={error} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title={t("dropshipper.imports")} description={t("dropshipper.importsSub")} />

      {/* Factory selector + markup */}
      <div className="bg-white rounded-xl border border-secondary-200 p-5 mb-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label={t("dropshipper.selectFactory")} required>
            <Select
              value={selectedFactory}
              onChange={(e) => setSelectedFactory(e.target.value)}
              placeholder={t("dropshipper.selectFactory")}
              options={factories.map((f) => ({ value: f.id, label: f.name }))}
            />
          </Field>
          <Field label={t("dropshipper.markupPercent")} required>
            <Input
              type="number"
              value={markup}
              onChange={(e) => setMarkup(e.target.value)}
              min="0"
              step="1"
            />
          </Field>
        </div>
      </div>

      {/* Products list */}
      {selectedFactory && (
        <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden mb-5">
          <div className="flex items-center justify-between px-5 py-4 border-b border-secondary-100">
            <h2 className="font-display text-base font-700 text-secondary-900">
              {t("dropshipper.selectProducts")}
            </h2>
            {importableProducts.length > 0 && (
              <button
                onClick={toggleAll}
                className="text-xs font-600 text-success-600 hover:text-success-700"
              >
                {selectedIds.size === importableProducts.length
                  ? t("common.no")
                  : t("common.all")}
              </button>
            )}
          </div>

          {loadingProducts ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-6 h-6 text-success-500 animate-spin" />
            </div>
          ) : factoryProducts.length === 0 ? (
            <EmptyState title={t("dropshipper.noProductsToImport")} />
          ) : (
            <div className="divide-y divide-secondary-50">
              {factoryProducts.map((product) => {
                const inCatalog = catalogIds.has(product.id);
                const productName =
                  lang === "ar" && product.name_ar ? product.name_ar : product.name;
                const yourPrice = product.base_price * (1 + markupNum / 100);
                return (
                  <label
                    key={product.id}
                    className={`flex items-center gap-3 px-5 py-3 hover:bg-secondary-50/50 transition-colors ${
                      inCatalog ? "opacity-60" : "cursor-pointer"
                    }`}
                  >
                    {!inCatalog && (
                      <input
                        type="checkbox"
                        checked={selectedIds.has(product.id)}
                        onChange={() => toggleSelected(product.id)}
                        className="w-4 h-4 rounded border-secondary-300 text-success-600 focus:ring-success-500"
                      />
                    )}
                    <div className="w-10 h-10 rounded-lg bg-secondary-100 flex items-center justify-center shrink-0 overflow-hidden">
                      {product.image_url ? (
                        <img
                          src={product.image_url}
                          alt={productName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Package className="w-5 h-5 text-secondary-400" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-600 text-secondary-900 truncate">{productName}</p>
                      <p className="text-xs text-secondary-400">
                        {t("dropshipper.factoryPrice")}: {formatCurrency(product.base_price)}
                      </p>
                    </div>
                    <div className="text-end shrink-0">
                      <p className="text-xs text-secondary-400">{t("dropshipper.yourPrice")}</p>
                      <p className="text-sm font-700 text-secondary-900 tabular-nums">
                        {formatCurrency(yourPrice)}
                      </p>
                    </div>
                    {inCatalog && (
                      <Badge tone="success" dot>
                        <CheckCircle2 className="w-3 h-3" />
                        {t("dropshipper.alreadyInCatalog")}
                      </Badge>
                    )}
                  </label>
                );
              })}
            </div>
          )}

          {selectedIds.size > 0 && (
            <div className="flex items-center justify-between px-5 py-4 border-t border-secondary-100 bg-secondary-50/50">
              <span className="text-sm font-600 text-secondary-700">
                {selectedIds.size} {t("dropshipper.importCount")}
              </span>
              <Button loading={importing} onClick={importSelected} size="sm">
                <Download className="w-4 h-4" />
                {t("dropshipper.importSelectedProducts")}
              </Button>
            </div>
          )}
        </div>
      )}

      {/* Import History */}
      <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
        <div className="flex items-center gap-2 px-5 py-4 border-b border-secondary-100">
          <History className="w-4 h-4 text-secondary-500" />
          <h2 className="font-display text-base font-700 text-secondary-900">
            {t("dropshipper.importHistory")}
          </h2>
        </div>
        {loadingImports ? (
          <TableSkeleton rows={4} cols={4} />
        ) : imports.length === 0 ? (
          <EmptyState title={t("dropshipper.noImports")} />
        ) : (
          <div className="divide-y divide-secondary-50">
            {imports.map((imp) => (
              <div
                key={imp.id}
                className="flex items-center gap-3 px-5 py-3 hover:bg-secondary-50/50 transition-colors"
              >
                <div className="w-9 h-9 rounded-lg bg-success-50 text-success-600 flex items-center justify-center shrink-0">
                  <Factory className="w-4 h-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-600 text-secondary-900 truncate">
                    {imp.factory?.company_name ?? "—"}
                  </p>
                  <p className="text-xs text-secondary-400">{formatDate(imp.created_at, lang)}</p>
                </div>
                <div className="text-end shrink-0">
                  <p className="text-sm font-700 text-secondary-900 tabular-nums">
                    {imp.import_count}
                  </p>
                  <p className="text-xs text-secondary-400">{t("dropshipper.importCount")}</p>
                </div>
                <Badge tone="neutral">{imp.markup_percent}%</Badge>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
