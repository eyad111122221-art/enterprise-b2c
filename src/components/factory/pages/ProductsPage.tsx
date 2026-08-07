import { useState, useEffect, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { useToast } from "@/components/ui/Toast";
import type { Product, Category, Brand, ProductUnit, ProductStatus } from "@/lib/types";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Input, Field, Select, Textarea, Toggle } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { Plus, Pencil, Trash2, Search, Package, ImageIcon } from "lucide-react";

interface ProductForm {
  name: string;
  name_ar: string;
  sku: string;
  barcode: string;
  description: string;
  category_id: string;
  brand_id: string;
  unit_id: string;
  base_price: string;
  cost_price: string;
  weight_kg: string;
  status: ProductStatus;
  image_url: string;
  tags: string;
  is_active: boolean;
}

const emptyForm: ProductForm = {
  name: "",
  name_ar: "",
  sku: "",
  barcode: "",
  description: "",
  category_id: "",
  brand_id: "",
  unit_id: "",
  base_price: "",
  cost_price: "",
  weight_kg: "",
  status: "draft",
  image_url: "",
  tags: "",
  is_active: true,
};

const STATUS_OPTIONS: { value: ProductStatus; labelKey: string }[] = [
  { value: "draft", labelKey: "factory.draft" },
  { value: "active", labelKey: "factory.active" },
  { value: "archived", labelKey: "factory.archived" },
];

const statusTone = (s: ProductStatus) => (s === "active" ? "success" : s === "draft" ? "warning" : "neutral");

export default function ProductsPage() {
  const { profile, factoryEmployee } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();
  const factoryId = profile?.account_type === "factory" ? profile.id : factoryEmployee?.factory_id;

  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [brands, setBrands] = useState<Brand[]>([]);
  const [units, setUnits] = useState<ProductUnit[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductForm>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!factoryId) {
      setLoading(false);
      return;
    }
    loadProducts();
    loadOptions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [factoryId]);

  async function loadProducts() {
    setLoading(true);
    setError(null);
    const { data, error } = await supabase
      .from("products")
      .select("*, category:categories(*), brand:brands(*), unit:product_units(*)")
      .eq("factory_id", factoryId)
      .order("created_at", { ascending: false });
    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }
    setProducts((data as Product[]) ?? []);
    setLoading(false);
  }

  async function loadOptions() {
    const [catRes, brandRes, unitRes] = await Promise.all([
      supabase.from("categories").select("*").eq("is_active", true).order("display_order"),
      supabase.from("brands").select("*").eq("is_active", true).order("name"),
      supabase.from("product_units").select("*").eq("is_active", true).order("display_order"),
    ]);
    setCategories((catRes.data as Category[]) ?? []);
    setBrands((brandRes.data as Brand[]) ?? []);
    setUnits((unitRes.data as ProductUnit[]) ?? []);
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.name_ar ?? "").toLowerCase().includes(q) ||
        (p.sku ?? "").toLowerCase().includes(q)
    );
  }, [products, search]);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (p: Product) => {
    setEditing(p);
    setForm({
      name: p.name ?? "",
      name_ar: p.name_ar ?? "",
      sku: p.sku ?? "",
      barcode: p.barcode ?? "",
      description: p.description ?? "",
      category_id: p.category_id ?? "",
      brand_id: p.brand_id ?? "",
      unit_id: p.unit_id ?? "",
      base_price: String(p.base_price ?? ""),
      cost_price: String(p.cost_price ?? ""),
      weight_kg: p.weight_kg != null ? String(p.weight_kg) : "",
      status: p.status ?? "draft",
      image_url: p.image_url ?? "",
      tags: Array.isArray(p.tags) ? p.tags.join(", ") : "",
      is_active: p.is_active ?? true,
    });
    setModalOpen(true);
  };

  const save = async () => {
    if (!factoryId) return;
    if (!form.name.trim()) {
      notify(t("error.requiredFields"), "error");
      return;
    }
    setSaving(true);
    const tagsArray = form.tags
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      factory_id: factoryId,
      name: form.name.trim(),
      name_ar: form.name_ar.trim() || null,
      sku: form.sku.trim() || null,
      barcode: form.barcode.trim() || null,
      description: form.description.trim() || null,
      category_id: form.category_id || null,
      brand_id: form.brand_id || null,
      unit_id: form.unit_id || null,
      base_price: parseFloat(form.base_price) || 0,
      cost_price: parseFloat(form.cost_price) || 0,
      weight_kg: form.weight_kg ? parseFloat(form.weight_kg) : null,
      status: form.status,
      image_url: form.image_url.trim() || null,
      tags: tagsArray,
      is_active: form.is_active,
    };

    const { error } = editing
      ? await supabase.from("products").update(payload).eq("id", editing.id)
      : await supabase.from("products").insert(payload);

    setSaving(false);
    if (error) {
      notify(error.message, "error");
      return;
    }
    notify(editing ? t("common.save") : t("common.create"), "success");
    setModalOpen(false);
    loadProducts();
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    setDeleting(true);
    const { error } = await supabase.from("products").delete().eq("id", deleteId);
    setDeleting(false);
    if (error) {
      notify(error.message, "error");
      return;
    }
    notify(t("common.deleted"), "success");
    setDeleteId(null);
    loadProducts();
  };

  const formatPrice = (n: number) =>
    new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-GB", { style: "currency", currency: "EGP", maximumFractionDigits: 2 }).format(n ?? 0);

  const categoryName = (p: Product) => {
    const c = p.category;
    return c ? (lang === "ar" && c.name_ar ? c.name_ar : c.name) : "—";
  };
  const productName = (p: Product) => (lang === "ar" && p.name_ar ? p.name_ar : p.name);

  const categoryOptions = categories.map((c) => ({ value: c.id, label: lang === "ar" && c.name_ar ? c.name_ar : c.name }));
  const brandOptions = brands.map((b) => ({ value: b.id, label: lang === "ar" && b.name_ar ? b.name_ar : b.name }));
  const unitOptions = units.map((u) => ({ value: u.id, label: lang === "ar" && u.name_ar ? u.name_ar : u.name }));

  return (
    <div>
      <PageHeader
        title={t("factory.products")}
        description={t("factory.productsSub")}
        action={
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4" /> {t("factory.addProduct")}
          </Button>
        }
      />

      {/* Search */}
      <div className="relative mb-4 max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary-400 pointer-events-none" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("common.search")}
          className="pl-9"
        />
      </div>

      {loading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : error ? (
        <ErrorState message={error} />
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200">
          <EmptyState
            title={search ? t("common.search") : t("factory.products")}
            message={search ? t("common.search") : t("factory.productsSub")}
            action={
              !search && (
                <Button onClick={openCreate}>
                  <Plus className="w-4 h-4" /> {t("factory.addProduct")}
                </Button>
              )
            }
          />
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-100 bg-secondary-50/50 text-start">
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("factory.image")}</th>
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("common.name")}</th>
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("factory.sku")}</th>
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("factory.category")}</th>
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("factory.basePrice")}</th>
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("factory.productStatus")}</th>
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("common.status")}</th>
                  <th className="px-4 py-3 text-end font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("common.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-secondary-50">
                {filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-secondary-50/50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="w-10 h-10 rounded-lg bg-secondary-100 flex items-center justify-center overflow-hidden shrink-0">
                        {p.image_url ? (
                          <img
                            src={p.image_url}
                            alt={p.name}
                            className="w-full h-full object-cover"
                            onError={(e) => {
                              e.currentTarget.style.display = "none";
                            }}
                          />
                        ) : (
                          <ImageIcon className="w-4 h-4 text-secondary-400" />
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-600 text-secondary-900 truncate max-w-[180px]">{productName(p)}</p>
                      {p.name_ar && lang !== "ar" && (
                        <p className="text-xs text-secondary-400 truncate max-w-[180px]" dir="rtl">{p.name_ar}</p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs text-secondary-600">{p.sku || "—"}</span>
                    </td>
                    <td className="px-4 py-3 text-secondary-600">{categoryName(p)}</td>
                    <td className="px-4 py-3 font-600 text-secondary-900 tabular-nums">{formatPrice(p.base_price)}</td>
                    <td className="px-4 py-3">
                      <Badge tone={statusTone(p.status)}>{t(`factory.${p.status}`)}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={p.is_active ? "success" : "neutral"} dot>
                        {p.is_active ? t("users.active") : t("users.inactive")}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => openEdit(p)}
                          className="p-2 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteId(p.id)}
                          className="p-2 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add/Edit Modal */}
      <Modal
        open={modalOpen}
        title={editing ? t("factory.editProduct") : t("factory.addProduct")}
        description={t("factory.productsSub")}
        size="xl"
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button onClick={save} loading={saving} disabled={!form.name.trim()}>
              {editing ? t("common.save") : t("common.create")}
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Field label={t("common.name")} required>
            <Input
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Product name"
            />
          </Field>
          <Field label={t("common.nameAr")}>
            <Input
              value={form.name_ar}
              onChange={(e) => setForm({ ...form, name_ar: e.target.value })}
              placeholder="اسم المنتج"
              dir="rtl"
            />
          </Field>
          <Field label={t("factory.sku")}>
            <Input
              value={form.sku}
              onChange={(e) => setForm({ ...form, sku: e.target.value })}
              placeholder="SKU-001"
            />
          </Field>
          <Field label={t("factory.barcode")}>
            <Input
              value={form.barcode}
              onChange={(e) => setForm({ ...form, barcode: e.target.value })}
              placeholder="0123456789012"
            />
          </Field>
          <Field label={t("factory.category")}>
            <Select
              value={form.category_id}
              onChange={(e) => setForm({ ...form, category_id: e.target.value })}
              placeholder={t("common.all")}
              options={categoryOptions}
            />
          </Field>
          <Field label={t("factory.brand")}>
            <Select
              value={form.brand_id}
              onChange={(e) => setForm({ ...form, brand_id: e.target.value })}
              placeholder={t("common.all")}
              options={brandOptions}
            />
          </Field>
          <Field label={t("factory.unit")}>
            <Select
              value={form.unit_id}
              onChange={(e) => setForm({ ...form, unit_id: e.target.value })}
              placeholder={t("common.all")}
              options={unitOptions}
            />
          </Field>
          <Field label={t("factory.productStatus")}>
            <Select
              value={form.status}
              onChange={(e) => setForm({ ...form, status: e.target.value as ProductStatus })}
              options={STATUS_OPTIONS.map((s) => ({ value: s.value, label: t(s.labelKey) }))}
            />
          </Field>
          <Field label={t("factory.basePrice")}>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={form.base_price}
              onChange={(e) => setForm({ ...form, base_price: e.target.value })}
              placeholder="0.00"
            />
          </Field>
          <Field label={t("factory.costPrice")}>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={form.cost_price}
              onChange={(e) => setForm({ ...form, cost_price: e.target.value })}
              placeholder="0.00"
            />
          </Field>
          <Field label={t("factory.weight")}>
            <Input
              type="number"
              step="0.01"
              min="0"
              value={form.weight_kg}
              onChange={(e) => setForm({ ...form, weight_kg: e.target.value })}
              placeholder="0.00"
            />
          </Field>
          <Field label={t("factory.image")}>
            <Input
              value={form.image_url}
              onChange={(e) => setForm({ ...form, image_url: e.target.value })}
              placeholder="https://…/product.png"
            />
          </Field>
          <div className="col-span-1 sm:col-span-2">
            <Field label={t("factory.tags")}>
              <Input
                value={form.tags}
                onChange={(e) => setForm({ ...form, tags: e.target.value })}
                placeholder="new, sale, featured"
              />
            </Field>
          </div>
          <div className="col-span-1 sm:col-span-2">
            <Field label={t("factory.description")}>
              <Textarea
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Product description…"
                rows={3}
              />
            </Field>
          </div>
          <div className="col-span-1 sm:col-span-2 flex items-center justify-between bg-secondary-50 rounded-lg px-4 py-3">
            <div>
              <p className="text-sm font-600 text-secondary-700">{t("common.status")}</p>
              <p className="text-xs text-secondary-400">
                {form.is_active ? t("users.active") : t("users.inactive")}
              </p>
            </div>
            <Toggle
              checked={form.is_active}
              onChange={(v) => setForm({ ...form, is_active: v })}
              label={t("common.status")}
            />
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteId}
        title={t("common.delete")}
        message={t("factory.productsSub")}
        destructive
        confirmLabel={t("common.delete")}
        cancelLabel={t("common.cancel")}
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
