import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import type {
  DropshipperCatalogItem,
  Product,
  Profile,
  Category,
} from "@/lib/types";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Input, Field, Toggle } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { Search, Pencil, Trash2, Package, TrendingUp } from "lucide-react";

type CatalogRow = DropshipperCatalogItem & {
  source_product: Product & { category: Pick<Category, "name"> | null };
  factory: Pick<Profile, "company_name"> | null;
};

export default function DropshipperCatalogPage() {
  const { profile, dropshipperEmployee } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();
  const dropshipperId =
    profile?.account_type === "dropshipper" ? profile.id : dropshipperEmployee?.dropshipper_id;

  const [items, setItems] = useState<CatalogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  // edit modal
  const [editTarget, setEditTarget] = useState<CatalogRow | null>(null);
  const [editPrice, setEditPrice] = useState("");
  const [editMarkup, setEditMarkup] = useState("");
  const [saving, setSaving] = useState(false);

  // delete confirm
  const [deleteTarget, setDeleteTarget] = useState<CatalogRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!dropshipperId) {
      setLoading(false);
      return;
    }
    loadCatalog();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dropshipperId]);

  async function loadCatalog() {
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from("dropshipper_catalog")
        .select(
          "*, source_product:products(*, category:categories(name)), factory:profiles!factory_id(company_name)"
        )
        .eq("dropshipper_id", dropshipperId)
        .order("created_at", { ascending: false });
      if (err) throw err;
      setItems((data as CatalogRow[]) ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }

  const filtered = useMemo(() => {
    if (!search) return items;
    const q = search.toLowerCase();
    return items.filter(
      (it) =>
        it.source_product?.name?.toLowerCase().includes(q) ||
        (it.source_product?.name_ar ?? "").includes(q)
    );
  }, [items, search]);

  function openEdit(item: CatalogRow) {
    setEditTarget(item);
    setEditPrice(String(item.retail_price));
    setEditMarkup(String(item.markup_percent));
  }

  function onEditPriceChange(val: string) {
    setEditPrice(val);
    if (editTarget) {
      const cost = editTarget.cost_price || editTarget.source_product?.base_price || 0;
      const price = parseFloat(val) || 0;
      if (cost > 0) {
        setEditMarkup(String((((price - cost) / cost) * 100).toFixed(1)));
      }
    }
  }

  function onEditMarkupChange(val: string) {
    setEditMarkup(val);
    if (editTarget) {
      const cost = editTarget.cost_price || editTarget.source_product?.base_price || 0;
      const m = parseFloat(val) || 0;
      setEditPrice(String((cost * (1 + m / 100)).toFixed(2)));
    }
  }

  async function saveEdit() {
    if (!editTarget) return;
    setSaving(true);
    try {
      const price = parseFloat(editPrice) || 0;
      const markupNum = parseFloat(editMarkup) || 0;
      const { error: err } = await supabase
        .from("dropshipper_catalog")
        .update({ retail_price: price, markup_percent: markupNum, updated_at: new Date().toISOString() })
        .eq("id", editTarget.id);
      if (err) throw err;
      setItems((prev) =>
        prev.map((it) =>
          it.id === editTarget.id
            ? { ...it, retail_price: price, markup_percent: markupNum }
            : it
        )
      );
      notify(t("dropshipper.catalogUpdated"), "success");
      setEditTarget(null);
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e), "error");
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(item: CatalogRow, checked: boolean) {
    try {
      const { error: err } = await supabase
        .from("dropshipper_catalog")
        .update({ is_active: checked, updated_at: new Date().toISOString() })
        .eq("id", item.id);
      if (err) throw err;
      setItems((prev) =>
        prev.map((it) => (it.id === item.id ? { ...it, is_active: checked } : it))
      );
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e), "error");
    }
  }

  async function confirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const { error: err } = await supabase
        .from("dropshipper_catalog")
        .delete()
        .eq("id", deleteTarget.id);
      if (err) throw err;
      setItems((prev) => prev.filter((it) => it.id !== deleteTarget.id));
      notify(t("common.deleted"), "success");
      setDeleteTarget(null);
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e), "error");
    } finally {
      setDeleting(false);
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
        <PageHeader title={t("dropshipper.catalog")} description={t("dropshipper.catalogSub")} />
        <TableSkeleton rows={6} cols={5} />
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title={t("dropshipper.catalog")} description={t("dropshipper.catalogSub")} />
        <ErrorState message={error} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title={t("dropshipper.catalog")} description={t("dropshipper.catalogSub")} />

      <div className="relative mb-4">
        <Search className="absolute top-1/2 -translate-y-1/2 start-3 w-4 h-4 text-secondary-400" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("common.search")}
          className="ps-9"
        />
      </div>

      {filtered.length === 0 ? (
        <EmptyState title={t("dropshipper.noCatalog")} />
      ) : (
        <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-100 bg-secondary-50/50">
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("common.name")}
                  </th>
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("dropshipper.costPrice")}
                  </th>
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("dropshipper.retailPrice")}
                  </th>
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("dropshipper.markup")}
                  </th>
                  <th className="text-start font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("dropshipper.margin")}
                  </th>
                  <th className="text-center font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("common.status")}
                  </th>
                  <th className="text-end font-600 text-secondary-500 uppercase tracking-wide text-xs px-4 py-3">
                    {t("common.actions")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-secondary-50">
                {filtered.map((item) => {
                  const productName =
                    lang === "ar" && item.source_product?.name_ar
                      ? item.source_product.name_ar
                      : item.source_product?.name ?? "—";
                  const margin = item.retail_price - item.cost_price;
                  return (
                    <tr key={item.id} className="hover:bg-secondary-50/50 transition-colors">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-lg bg-secondary-100 flex items-center justify-center shrink-0 overflow-hidden">
                            {item.source_product?.image_url ? (
                              <img
                                src={item.source_product.image_url}
                                alt={productName}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Package className="w-5 h-5 text-secondary-400" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <p className="font-600 text-secondary-900 truncate">{productName}</p>
                            <p className="text-xs text-secondary-400 truncate">
                              {item.factory?.company_name ?? "—"}
                              {item.source_product?.category?.name
                                ? ` · ${item.source_product.category.name}`
                                : ""}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 tabular-nums text-secondary-700">
                        {formatCurrency(item.cost_price)}
                      </td>
                      <td className="px-4 py-3 tabular-nums font-700 text-secondary-900">
                        {formatCurrency(item.retail_price)}
                      </td>
                      <td className="px-4 py-3 tabular-nums text-secondary-600">
                        {item.markup_percent}%
                      </td>
                      <td className="px-4 py-3 tabular-nums">
                        <span className="inline-flex items-center gap-1 text-success-700 font-600">
                          <TrendingUp className="w-3.5 h-3.5" />
                          {formatCurrency(margin)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex justify-center">
                          <Toggle
                            checked={item.is_active}
                            onChange={(c) => toggleActive(item, c)}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            onClick={() => openEdit(item)}
                            className="p-1.5 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50 transition-colors"
                            title={t("dropshipper.editPrice")}
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => setDeleteTarget(item)}
                            className="p-1.5 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50 transition-colors"
                            title={t("dropshipper.removeCatalog")}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Edit Price Modal */}
      <Modal
        open={!!editTarget}
        title={t("dropshipper.editPrice")}
        onClose={() => setEditTarget(null)}
        size="sm"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setEditTarget(null)}>
              {t("common.cancel")}
            </Button>
            <Button size="sm" loading={saving} onClick={saveEdit}>
              {t("common.save")}
            </Button>
          </>
        }
      >
        {editTarget && (
          <div className="space-y-4">
            <div className="p-3 rounded-lg bg-secondary-50">
              <p className="text-sm font-600 text-secondary-900 truncate">
                {lang === "ar" && editTarget.source_product?.name_ar
                  ? editTarget.source_product.name_ar
                  : editTarget.source_product?.name ?? "—"}
              </p>
              <p className="text-xs text-secondary-400">
                {t("dropshipper.costPrice")}: {formatCurrency(editTarget.cost_price)}
              </p>
            </div>
            <Field label={t("dropshipper.retailPrice")} required>
              <Input
                type="number"
                value={editPrice}
                onChange={(e) => onEditPriceChange(e.target.value)}
                min="0"
                step="0.01"
              />
            </Field>
            <Field label={t("dropshipper.markup") + " %"} required>
              <Input
                type="number"
                value={editMarkup}
                onChange={(e) => onEditMarkupChange(e.target.value)}
                min="0"
                step="0.1"
              />
            </Field>
            <div className="flex items-center justify-between p-3 rounded-lg bg-success-50 border border-success-200">
              <span className="text-xs font-600 text-success-700">{t("dropshipper.margin")}</span>
              <span className="text-sm font-700 text-success-800 tabular-nums">
                {formatCurrency(
                  (parseFloat(editPrice) || 0) - (editTarget.cost_price || 0)
                )}
              </span>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirm */}
      <ConfirmDialog
        open={!!deleteTarget}
        title={t("dropshipper.removeCatalog")}
        message={t("dropshipper.removeCatalog")}
        confirmLabel={t("common.delete")}
        cancelLabel={t("common.cancel")}
        destructive
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
