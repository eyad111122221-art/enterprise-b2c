import { useState } from "react";
import { useLang } from "@/context/LanguageContext";
import { useCrud } from "@/lib/useCrud";
import type { AttributeType, ProductAttribute } from "@/lib/types";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Input, Field, Select, Textarea, Toggle } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { PageHeader, EmptyState, TableSkeleton } from "@/components/ui/states";
import { Plus, Pencil, Trash2 } from "lucide-react";

const TYPES: AttributeType[] = ["text", "number", "select", "multiselect", "boolean", "color"];

export default function AttributesPage() {
  const { t } = useLang();
  const { rows, loading, create, update, remove } = useCrud<ProductAttribute>({
    table: "product_attributes",
    order: { column: "display_order" },
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProductAttribute | null>(null);
  const [form, setForm] = useState<Partial<ProductAttribute>>({});
  const [optionsText, setOptionsText] = useState("");
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setForm({
      type: "text",
      is_filterable: false,
      is_required: false,
      is_active: true,
      display_order: rows.length + 1,
      options: [],
    });
    setOptionsText("");
    setModalOpen(true);
  };
  const openEdit = (a: ProductAttribute) => {
    setEditing(a);
    setForm(a);
    setOptionsText((a.options ?? []).join("\n"));
    setModalOpen(true);
  };

  const save = async () => {
    setSaving(true);
    const payload = {
      name: form.name,
      name_ar: form.name_ar || null,
      type: form.type ?? "text",
      options: optionsText
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean),
      unit: form.unit || null,
      is_filterable: form.is_filterable ?? false,
      is_required: form.is_required ?? false,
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

  const hasOptions = (type: AttributeType) => type === "select" || type === "multiselect";

  return (
    <div>
      <PageHeader
        title={t("attr.title")}
        description={t("attr.sub")}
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
            title="No attributes"
            message="Add configurable attributes like color, size, or material."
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
                    {t("attr.type")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs tracking-wide">
                    Options
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs tracking-wide">
                    Flags
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs tracking-wide">
                    {t("common.status")}
                  </th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((a) => (
                  <tr
                    key={a.id}
                    className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50 transition-colors"
                  >
                    <td className="px-4 py-3 font-600 text-secondary-900">
                      <span className="inline-flex flex-col">
                        {a.name}
                        {a.name_ar && (
                          <span className="text-xs text-secondary-400" dir="rtl">
                            {a.name_ar}
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone="primary" className="capitalize">
                        {a.type}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-secondary-500">
                      {hasOptions(a.type) ? (
                        <span className="inline-flex items-center gap-1.5">
                          <Badge tone="neutral">{(a.options ?? []).length}</Badge>
                          {a.unit && (
                            <span className="text-xs text-secondary-400 font-mono">{a.unit}</span>
                          )}
                        </span>
                      ) : (
                        <span className="text-secondary-400">—</span>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {a.is_filterable && <Badge tone="accent">{t("attr.filterable")}</Badge>}
                        {a.is_required && <Badge tone="warning">{t("attr.required")}</Badge>}
                        {!a.is_filterable && !a.is_required && (
                          <span className="text-secondary-400">—</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={a.is_active ? "success" : "neutral"} dot>
                        {a.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => openEdit(a)}
                          className="p-1.5 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteId(a.id)}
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
        description={t("attr.sub")}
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
              placeholder="Color"
            />
          </Field>
          <Field label={t("common.nameAr")}>
            <Input
              value={form.name_ar ?? ""}
              onChange={(e) => setForm({ ...form, name_ar: e.target.value })}
              placeholder="اللون"
              dir="rtl"
            />
          </Field>
          <Field label={t("attr.type")}>
            <Select
              value={form.type ?? "text"}
              onChange={(e) => setForm({ ...form, type: e.target.value as AttributeType })}
              options={TYPES.map((tp) => ({ value: tp, label: tp }))}
            />
          </Field>
          <Field label={t("attr.unit")} hint="e.g. kg, cm, W">
            <Input
              value={form.unit ?? ""}
              onChange={(e) => setForm({ ...form, unit: e.target.value })}
              placeholder="cm"
            />
          </Field>
          {hasOptions(form.type ?? "text") && (
            <div className="col-span-2">
              <Field label={t("attr.options")} hint="One option per line">
                <Textarea
                  value={optionsText}
                  onChange={(e) => setOptionsText(e.target.value)}
                  placeholder={"Red\nGreen\nBlue"}
                  rows={5}
                />
              </Field>
            </div>
          )}
          <div className="flex items-center justify-between bg-secondary-50 rounded-lg px-4 py-3">
            <div>
              <p className="text-sm font-600 text-secondary-700">{t("attr.filterable")}</p>
              <p className="text-xs text-secondary-400">Show in product filters</p>
            </div>
            <Toggle
              checked={form.is_filterable ?? false}
              onChange={(v) => setForm({ ...form, is_filterable: v })}
            />
          </div>
          <div className="flex items-center justify-between bg-secondary-50 rounded-lg px-4 py-3">
            <div>
              <p className="text-sm font-600 text-secondary-700">{t("attr.required")}</p>
              <p className="text-xs text-secondary-400">Must be set on every product</p>
            </div>
            <Toggle
              checked={form.is_required ?? false}
              onChange={(v) => setForm({ ...form, is_required: v })}
            />
          </div>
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
        title="Delete attribute?"
        message="Products using this attribute will lose the value. This cannot be undone."
        destructive
        confirmLabel={t("common.delete")}
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
