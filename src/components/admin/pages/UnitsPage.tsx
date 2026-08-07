import { useState } from "react";
import { useLang } from "@/context/LanguageContext";
import { useCrud } from "@/lib/useCrud";
import type { ProductUnit } from "@/lib/types";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Input, Field, Select, Toggle } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { PageHeader, EmptyState, TableSkeleton } from "@/components/ui/states";
import { Plus, Pencil, Trash2 } from "lucide-react";

export default function UnitsPage() {
  const { t } = useLang();
  const { rows, loading, create, update, remove } = useCrud<ProductUnit>({
    table: "product_units",
    order: { column: "display_order" },
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProductUnit | null>(null);
  const [form, setForm] = useState<Partial<ProductUnit>>({});
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setForm({
      is_active: true,
      display_order: rows.length + 1,
      conversion_factor: 1,
      base_unit_id: null,
    });
    setModalOpen(true);
  };
  const openEdit = (u: ProductUnit) => {
    setEditing(u);
    setForm(u);
    setModalOpen(true);
  };

  const save = async () => {
    setSaving(true);
    const payload = {
      name: form.name,
      name_ar: form.name_ar || null,
      symbol: form.symbol || null,
      base_unit_id: form.base_unit_id || null,
      conversion_factor: form.conversion_factor ?? 1,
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

  const baseUnitName = (baseId: string | null) =>
    baseId ? rows.find((u) => u.id === baseId)?.name ?? "—" : "—";

  return (
    <div>
      <PageHeader
        title={t("units.title")}
        description={t("units.sub")}
        action={
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4" /> {t("common.add")}
          </Button>
        }
      />
      <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
        {loading ? (
          <div className="p-4">
            <TableSkeleton cols={5} />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState
            title="No units"
            message="Add units of measurement for products."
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
                    {t("units.symbol")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs tracking-wide">
                    {t("units.baseUnit")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs tracking-wide">
                    {t("units.conversion")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs tracking-wide">
                    {t("common.status")}
                  </th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((u) => (
                  <tr
                    key={u.id}
                    className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50 transition-colors"
                  >
                    <td className="px-4 py-3 font-600 text-secondary-900">
                      <span className="inline-flex flex-col">
                        {u.name}
                        {u.name_ar && (
                          <span className="text-xs text-secondary-400" dir="rtl">
                            {u.name_ar}
                          </span>
                        )}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-700 text-secondary-700 font-mono">
                        {u.symbol ?? "—"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-secondary-500">{baseUnitName(u.base_unit_id)}</td>
                    <td className="px-4 py-3 text-secondary-500 font-mono text-xs">
                      {u.base_unit_id ? `× ${u.conversion_factor}` : "base"}
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={u.is_active ? "success" : "neutral"} dot>
                        {u.is_active ? "Active" : "Inactive"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => openEdit(u)}
                          className="p-1.5 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteId(u.id)}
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
        description={t("units.sub")}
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
              placeholder="Kilogram"
            />
          </Field>
          <Field label={t("common.nameAr")}>
            <Input
              value={form.name_ar ?? ""}
              onChange={(e) => setForm({ ...form, name_ar: e.target.value })}
              placeholder="كيلوجرام"
              dir="rtl"
            />
          </Field>
          <Field label={t("units.symbol")}>
            <Input
              value={form.symbol ?? ""}
              onChange={(e) => setForm({ ...form, symbol: e.target.value })}
              placeholder="kg"
            />
          </Field>
          <Field label={t("units.baseUnit")} hint="Leave empty for a base unit">
            <Select
              value={form.base_unit_id ?? ""}
              onChange={(e) => setForm({ ...form, base_unit_id: e.target.value || null })}
              placeholder="— base unit —"
              options={rows
                .filter((u) => u.id !== editing?.id)
                .map((u) => ({
                  value: u.id,
                  label: u.name + (u.symbol ? ` (${u.symbol})` : ""),
                }))}
            />
          </Field>
          <Field label={t("units.conversion")} hint="How many base units equal 1 of this">
            <Input
              type="number"
              step="0.0001"
              min={0}
              value={form.conversion_factor ?? 1}
              onChange={(e) => setForm({ ...form, conversion_factor: Number(e.target.value) })}
            />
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
        title="Delete unit?"
        message="Units referencing this as a base will be orphaned. This cannot be undone."
        destructive
        confirmLabel={t("common.delete")}
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
