import { useState } from "react";
import { useCountry } from "@/context/CountryContext";
import { useLang } from "@/context/LanguageContext";
import { useCrud } from "@/lib/useCrud";
import type { Brand } from "@/lib/types";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Input, Field, Select, Textarea, Toggle } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { PageHeader, EmptyState } from "@/components/ui/states";
import { Plus, Pencil, Trash2, Tag } from "lucide-react";

export default function BrandsPage() {
  const { activeCountry } = useCountry();
  const { t } = useLang();
  const { rows, loading, create, update, remove } = useCrud<Brand>({
    table: "brands",
    order: { column: "display_order" },
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Brand | null>(null);
  const [form, setForm] = useState<Partial<Brand>>({});
  const [scope, setScope] = useState<"global" | "country">("global");
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setForm({
      is_active: true,
      display_order: rows.length + 1,
      country_id: activeCountry?.id ?? null,
    });
    setScope(activeCountry ? "country" : "global");
    setModalOpen(true);
  };
  const openEdit = (b: Brand) => {
    setEditing(b);
    setForm({ ...b });
    setScope(b.country_id ? "country" : "global");
    setModalOpen(true);
  };

  const save = async () => {
    setSaving(true);
    const isGlobal = scope === "global";
    const payload = {
      country_id: isGlobal ? null : activeCountry?.id ?? null,
      name: form.name,
      name_ar: form.name_ar || null,
      slug: form.slug || null,
      logo_url: form.logo_url || null,
      description: form.description || null,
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
        title={t("brands.title")}
        description={t("brands.sub")}
        action={
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4" /> {t("common.add")}
          </Button>
        }
      />
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="skeleton h-40 rounded-xl" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200">
          <EmptyState
            title="No brands"
            message="Add the brands available across the marketplace."
            action={
              <Button onClick={openCreate}>
                <Plus className="w-4 h-4" /> {t("common.add")}
              </Button>
            }
          />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {rows.map((b) => (
            <div
              key={b.id}
              className="bg-white rounded-xl border border-secondary-200 p-5 hover:shadow-card transition-all"
            >
              <div className="flex items-start justify-between">
                <div className="w-12 h-12 rounded-xl bg-secondary-100 flex items-center justify-center overflow-hidden shrink-0">
                  {b.logo_url ? (
                    <img
                      src={b.logo_url}
                      alt={b.name}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        (e.currentTarget.style.display = "none");
                      }}
                    />
                  ) : (
                    <Tag className="w-5 h-5 text-secondary-400" />
                  )}
                </div>
                <Badge tone={b.is_active ? "success" : "neutral"} dot>
                  {b.is_active ? "Active" : "Inactive"}
                </Badge>
              </div>
              <p className="font-700 text-secondary-900 mt-3">{b.name}</p>
              {b.name_ar && (
                <p className="text-sm text-secondary-500 mt-0.5" dir="rtl">
                  {b.name_ar}
                </p>
              )}
              {b.description && (
                <p className="text-sm text-secondary-400 mt-2 line-clamp-2">{b.description}</p>
              )}
              <div className="flex flex-wrap gap-1.5 mt-3">
                <Badge tone={b.country_id ? "primary" : "neutral"}>
                  {b.country_id ? t("cat.countrySpecific") : t("cat.global")}
                </Badge>
                {b.slug && (
                  <span className="text-xs text-secondary-400 font-mono self-center">{b.slug}</span>
                )}
              </div>
              <div className="flex items-center gap-2 mt-4 pt-4 border-t border-secondary-100">
                <div className="flex-1" />
                <button
                  onClick={() => openEdit(b)}
                  className="p-2 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50"
                >
                  <Pencil className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setDeleteId(b.id)}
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
        description={t("brands.sub")}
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
              placeholder="Samsung"
            />
          </Field>
          <Field label={t("common.nameAr")}>
            <Input
              value={form.name_ar ?? ""}
              onChange={(e) => setForm({ ...form, name_ar: e.target.value })}
              placeholder="سامسونج"
              dir="rtl"
            />
          </Field>
          <Field label={t("cat.slug")}>
            <Input
              value={form.slug ?? ""}
              onChange={(e) => setForm({ ...form, slug: e.target.value })}
              placeholder="samsung"
            />
          </Field>
          <Field label={t("brands.logo")}>
            <Input
              value={form.logo_url ?? ""}
              onChange={(e) => setForm({ ...form, logo_url: e.target.value })}
              placeholder="https://…/logo.png"
            />
          </Field>
          <Field label={t("cat.scope")}>
            <Select
              value={scope}
              onChange={(e) => setScope(e.target.value as "global" | "country")}
              options={[
                { value: "global", label: t("cat.global") },
                {
                  value: "country",
                  label: activeCountry
                    ? `${t("cat.countrySpecific")} (${activeCountry.name})`
                    : t("cat.countrySpecific"),
                },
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
          <div className="col-span-2">
            <Field label="Description">
              <Textarea
                value={form.description ?? ""}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="Short brand description…"
                rows={3}
              />
            </Field>
          </div>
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
        title="Delete brand?"
        message="Products using this brand will lose the association. This cannot be undone."
        destructive
        confirmLabel={t("common.delete")}
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
