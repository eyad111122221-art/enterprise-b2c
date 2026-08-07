import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useCrud } from "@/lib/useCrud";
import { useCountry } from "@/context/CountryContext";
import { useLang } from "@/context/LanguageContext";
import type { Category } from "@/lib/types";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Input, Field, Select, Toggle } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { PageHeader, EmptyState, TableSkeleton } from "@/components/ui/states";
import { Plus, Pencil, Trash2 } from "lucide-react";

export default function CategoriesPage() {
  const { activeCountry } = useCountry();
  const { t } = useLang();
  const { rows, loading, create, update, remove } = useCrud<Category>({
    table: "categories",
    order: { column: "display_order" },
  });
  const [allCats, setAllCats] = useState<Category[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Category | null>(null);
  const [form, setForm] = useState<Partial<Category>>({});
  const [scope, setScope] = useState<"global" | "country">("global");
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Load all categories (for parent dropdown) — independent of active country
  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from("categories")
        .select("*")
        .order("display_order", { ascending: true });
      setAllCats((data as unknown as Category[]) ?? []);
    })();
  }, [rows]);

  if (!activeCountry)
    return (
      <div>
        <PageHeader title={t("cat.title")} />
        <div className="bg-white rounded-xl border border-secondary-200">
          <EmptyState title="Select a country" message="Choose a market to manage its categories." />
        </div>
      </div>
    );

  const openCreate = () => {
    setEditing(null);
    setForm({
      is_active: true,
      display_order: rows.length + 1,
      country_id: activeCountry.id,
      parent_id: null,
    });
    setScope("country");
    setModalOpen(true);
  };
  const openEdit = (c: Category) => {
    setEditing(c);
    setForm(c);
    setScope(c.country_id ? "country" : "global");
    setModalOpen(true);
  };

  const save = async () => {
    setSaving(true);
    const isGlobal = scope === "global";
    const payload = {
      parent_id: form.parent_id || null,
      country_id: isGlobal ? null : activeCountry.id,
      name: form.name,
      name_ar: form.name_ar || null,
      slug: form.slug || null,
      icon: form.icon || null,
      display_order: form.display_order ?? 0,
      is_active: form.is_active ?? true,
    };
    if (editing) await update(editing.id, payload);
    else await create(payload);
    setSaving(false);
    setModalOpen(false);
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    setDeleting(true);
    await remove(deleteId);
    setDeleting(false);
    setDeleteId(null);
  };

  const parentName = (parentId: string | null) =>
    parentId ? allCats.find((c) => c.id === parentId)?.name ?? "—" : t("cat.noParent");

  return (
    <div>
      <PageHeader
        title={t("cat.title")}
        description={t("cat.sub")}
        action={
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4" /> {t("common.add")}
          </Button>
        }
      />
      <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
        {loading ? (
          <div className="p-4">
            <TableSkeleton cols={6} />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title="No categories"
            message={`Add the product taxonomy for ${activeCountry.name}.`}
            action={
              <Button onClick={openCreate}>
                <Plus className="w-4 h-4" /> {t("common.add")}
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-200 bg-secondary-50/60 text-left">
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs tracking-wide">
                    {t("common.name")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs tracking-wide">
                    {t("common.nameAr")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs tracking-wide">
                    {t("cat.slug")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs tracking-wide">
                    {t("cat.scope")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs tracking-wide">
                    {t("cat.parent")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs tracking-wide">
                    {t("common.status")}
                  </th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((c) => (
                  <tr
                    key={c.id}
                    className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50 transition-colors"
                  >
                    <td className="px-4 py-3 font-600 text-secondary-900">
                      <span className="inline-flex items-center gap-2">
                        {c.icon && <span className="text-base">{c.icon}</span>}
                        {c.name}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-secondary-700" dir="rtl">
                      {c.name_ar ?? "—"}
                    </td>
                    <td className="px-4 py-3 text-secondary-500 font-mono text-xs">{c.slug ?? "—"}</td>
                    <td className="px-4 py-3">
                      <Badge tone={c.country_id ? "primary" : "neutral"}>
                        {c.country_id ? t("cat.countrySpecific") : t("cat.global")}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-secondary-500">{parentName(c.parent_id)}</td>
                    <td className="px-4 py-3">
                      <Badge tone={c.is_active ? "success" : "neutral"} dot>
                        {c.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => openEdit(c)}
                          className="p-1.5 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteId(c.id)}
                          className="p-1.5 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50"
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
        )}
      </div>

      <Modal
        open={modalOpen}
        title={editing ? t("common.edit") : t("common.add")}
        description={t("cat.sub")}
        size="lg"
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button onClick={save} loading={saving} disabled={!form.name}>
              {editing ? t("common.save") : t("common.create")}
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-4">
          <Field label={t("common.name")} required>
            <Input
              value={form.name ?? ""}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Electronics"
            />
          </Field>
          <Field label={t("common.nameAr")}>
            <Input
              value={form.name_ar ?? ""}
              onChange={(e) => setForm({ ...form, name_ar: e.target.value })}
              placeholder="إلكترونيات"
              dir="rtl"
            />
          </Field>
          <Field label={t("cat.slug")}>
            <Input
              value={form.slug ?? ""}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              placeholder="electronics"
            />
          </Field>
          <Field label={t("cat.icon")}>
            <Input
              value={form.icon ?? ""}
              onChange={(e) => setForm({ ...form, icon: e.target.value })}
              placeholder="📱"
              className="text-lg"
            />
          </Field>
          <Field label={t("cat.parent")}>
            <Select
              value={form.parent_id ?? ""}
              onChange={(e) => setForm({ ...form, parent_id: e.target.value || null })}
              placeholder={t("cat.noParent")}
              options={allCats
                .filter((c) => c.id !== editing?.id)
                .map((c) => ({ value: c.id, label: c.name }))}
            />
          </Field>
          <Field label={t("cat.scope")}>
            <Select
              value={scope}
              onChange={(e) => setScope(e.target.value as "global" | "country")}
              options={[
                { value: "global", label: t("cat.global") },
                { value: "country", label: `${t("cat.countrySpecific")} (${activeCountry.name})` },
              ]}
            />
          </Field>
          <Field label="Display order">
            <Input
              type="number"
              value={form.display_order ?? 0}
              onChange={(e) => setForm({ ...form, display_order: Number(e.target.value) })}
            />
          </Field>
          <div className="flex items-center justify-between bg-secondary-50 rounded-lg px-4 py-3">
            <p className="text-sm font-600 text-secondary-700">{t("common.status")}</p>
            <Toggle
              checked={form.is_active ?? true}
              onChange={(v) => setForm({ ...form, is_active: v })}
            />
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteId}
        title="Delete category?"
        message="Child categories may be orphaned. This cannot be undone."
        destructive
        confirmLabel={t("common.delete")}
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
