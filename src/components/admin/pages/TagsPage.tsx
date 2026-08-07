import { useState } from "react";
import { useLang } from "@/context/LanguageContext";
import { useCrud } from "@/lib/useCrud";
import type { ProductTag } from "@/lib/types";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Input, Field, Toggle } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { PageHeader, EmptyState } from "@/components/ui/states";
import { Plus, Pencil, Trash2 } from "lucide-react";

export default function TagsPage() {
  const { t } = useLang();
  const { rows, loading, create, update, remove } = useCrud<ProductTag>({
    table: "product_tags",
    order: { column: "display_order" },
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProductTag | null>(null);
  const [form, setForm] = useState<Partial<ProductTag>>({});
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setForm({
      is_active: true,
      display_order: rows.length + 1,
      color: "#6366f1",
    });
    setModalOpen(true);
  };
  const openEdit = (tag: ProductTag) => {
    setEditing(tag);
    setForm(tag);
    setModalOpen(true);
  };

  const save = async () => {
    setSaving(true);
    const payload = {
      name: form.name,
      name_ar: form.name_ar || null,
      color: form.color || null,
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

  return (
    <div>
      <PageHeader
        title={t("tags.title")}
        description={t("tags.sub")}
        action={
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4" /> {t("common.add")}
          </Button>
        }
      />
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="skeleton h-24 rounded-xl" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200">
          <EmptyState
            title="No tags"
            message="Add flexible tags to organize products."
            action={
              <Button onClick={openCreate}>
                <Plus className="w-4 h-4" /> {t("common.add")}
              </Button>
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {rows.map((tag) => (
            <div
              key={tag.id}
              className="bg-white rounded-xl border border-secondary-200 p-5 hover:shadow-card transition-all"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <span
                    className="w-5 h-5 rounded-full border border-secondary-200 shrink-0"
                    style={{ backgroundColor: tag.color ?? "#cbd5e1" }}
                    title={tag.color ?? ""}
                  />
                  <div className="min-w-0">
                    <p className="font-700 text-secondary-900 truncate">{tag.name}</p>
                    {tag.name_ar && (
                      <p className="text-sm text-secondary-500" dir="rtl">
                        {tag.name_ar}
                      </p>
                    )}
                  </div>
                </div>
                <Badge tone={tag.is_active ? "success" : "neutral"} dot>
                  {tag.is_active ? "Active" : "Inactive"}
                </Badge>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 mt-3">
                {tag.color && (
                  <span className="text-xs text-secondary-400 font-mono">{tag.color}</span>
                )}
                <span className="text-xs text-secondary-300">·</span>
                <span className="text-xs text-secondary-400">
                  order {tag.display_order}
                </span>
              </div>
              <div className="flex items-center gap-2 mt-4 pt-4 border-t border-secondary-100">
                <div className="flex-1" />
                <button
                  onClick={() => openEdit(tag)}
                  className="p-2 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setDeleteId(tag.id)}
                  className="p-2 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? t("common.edit") : t("common.add")}
        description={t("tags.sub")}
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
              placeholder="Bestseller"
            />
          </Field>
          <Field label={t("common.nameAr")}>
            <Input
              value={form.name_ar ?? ""}
              onChange={(e) => setForm({ ...form, name_ar: e.target.value })}
              placeholder="الأكثر مبيعًا"
              dir="rtl"
            />
          </Field>
          <Field label={t("tags.color")}>
            <div className="flex items-center gap-3">
              <input
                type="color"
                value={form.color ?? "#6366f1"}
                onChange={(e) => setForm({ ...form, color: e.target.value })}
                className="w-10 h-10 rounded-lg border border-secondary-300 cursor-pointer p-0 bg-white"
                aria-label={t("tags.color")}
              />
              <Input
                value={form.color ?? ""}
                onChange={(e) => setForm({ ...form, color: e.target.value })}
                placeholder="#6366f1"
                className="font-mono"
              />
            </div>
          </Field>
          <Field label="Display order">
            <Input
              type="number"
              value={form.display_order ?? 0}
              onChange={(e) => setForm({ ...form, display_order: Number(e.target.value) })}
            />
          </Field>
          <div className="col-span-2 flex items-center justify-between bg-secondary-50 rounded-lg px-4 py-3">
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
        title="Delete tag?"
        message="Products tagged with this value will lose the tag. This cannot be undone."
        destructive
        confirmLabel={t("common.delete")}
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
