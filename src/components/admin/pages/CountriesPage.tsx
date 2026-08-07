import { useState } from "react";
import { supabase } from "@/lib/supabase";
import { useCountry } from "@/context/CountryContext";
import { useCrud } from "@/lib/useCrud";
import type { Country, Currency, CountryStatus } from "@/lib/types";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Input, Field, Select, Toggle } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { Plus, Pencil, Trash2, Globe2 } from "lucide-react";

const STATUSES: CountryStatus[] = ["draft", "active", "paused"];

export default function CountriesPage() {
  const { countries, activeCountry, setActiveCountryId, refresh } = useCountry();
  const { rows: currencies } = useCrud<Currency>({ table: "currencies", order: { column: "code" } });
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Country | null>(null);
  const [form, setForm] = useState<Partial<Country>>({});
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const openCreate = () => {
    setEditing(null);
    setForm({ status: "draft", is_active: false, display_order: 0, default_language: "en" });
    setModalOpen(true);
  };

  const openEdit = (c: Country) => {
    setEditing(c);
    setForm(c);
    setModalOpen(true);
  };

  const save = async () => {
    setSaving(true);
    const payload = {
      code: form.code?.toUpperCase(),
      name: form.name,
      name_ar: form.name_ar || null,
      status: form.status,
      default_currency_id: form.default_currency_id || null,
      default_language: form.default_language || null,
      dial_code: form.dial_code || null,
      is_active: form.is_active ?? false,
      display_order: form.display_order ?? 0,
    };
    if (editing) {
      await supabase.from("countries").update(payload).eq("id", editing.id);
    } else {
      await supabase.from("countries").insert(payload);
    }
    setSaving(false);
    setModalOpen(false);
    await refresh();
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    setDeleting(true);
    await supabase.from("countries").delete().eq("id", deleteId);
    setDeleting(false);
    setDeleteId(null);
    await refresh();
  };

  if (countries.length === 0) {
    return (
      <div>
        <PageHeader
          title="Countries"
          description="Markets the platform operates in. Add unlimited countries without code changes."
          action={<Button onClick={openCreate}><Plus className="w-4 h-4" /> Add country</Button>}
        />
        <div className="bg-white rounded-xl border border-secondary-200">
          <EmptyState
            title="No countries yet"
            message="Add your first market to begin configuring regions, taxes, shipping, and payments."
            action={<Button onClick={openCreate}><Plus className="w-4 h-4" /> Add country</Button>}
          />
        </div>
        <CountryModal
          open={modalOpen}
          editing={editing}
          form={form}
          setForm={setForm}
          currencies={currencies}
          saving={saving}
          onSave={save}
          onClose={() => setModalOpen(false)}
        />
        <ConfirmDialog
          open={!!deleteId}
          title="Delete country?"
          message="This permanently removes the country and all its regions, governorates, cities, tax rules, shipping, payments, subscriptions, and business rules. This cannot be undone."
          destructive
          confirmLabel="Delete"
          loading={deleting}
          onConfirm={confirmDelete}
          onCancel={() => setDeleteId(null)}
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Countries"
        description="Markets the platform operates in. Add unlimited countries without code changes."
        action={<Button onClick={openCreate}><Plus className="w-4 h-4" /> Add country</Button>}
      />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {countries.map((c) => (
          <div
            key={c.id}
            className={`group bg-white rounded-xl border p-5 transition-all hover:shadow-card ${
              activeCountry?.id === c.id ? "border-primary-400 ring-1 ring-primary-200" : "border-secondary-200"
            }`}
          >
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary-500 to-primary-700 text-white flex items-center justify-center font-700">
                  {c.code}
                </div>
                <div>
                  <p className="font-700 text-secondary-900">{c.name}</p>
                  {c.name_ar && <p className="text-sm text-secondary-400" dir="rtl">{c.name_ar}</p>}
                </div>
              </div>
              <Badge
                tone={c.status === "active" ? "success" : c.status === "paused" ? "warning" : "neutral"}
                dot
              >
                {c.status}
              </Badge>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-4 text-xs">
              <div className="bg-secondary-50 rounded-lg px-2.5 py-1.5">
                <p className="text-secondary-400">Currency</p>
                <p className="font-600 text-secondary-700">{currencies.find((cu) => cu.id === c.default_currency_id)?.code ?? "—"}</p>
              </div>
              <div className="bg-secondary-50 rounded-lg px-2.5 py-1.5">
                <p className="text-secondary-400">Language</p>
                <p className="font-600 text-secondary-700 uppercase">{c.default_language ?? "—"}</p>
              </div>
              <div className="bg-secondary-50 rounded-lg px-2.5 py-1.5">
                <p className="text-secondary-400">Dial code</p>
                <p className="font-600 text-secondary-700">{c.dial_code ?? "—"}</p>
              </div>
              <div className="bg-secondary-50 rounded-lg px-2.5 py-1.5">
                <p className="text-secondary-400">Order</p>
                <p className="font-600 text-secondary-700">{c.display_order}</p>
              </div>
            </div>
            <div className="flex items-center gap-2 mt-4 pt-4 border-t border-secondary-100">
              <Button
                size="sm"
                variant={activeCountry?.id === c.id ? "primary" : "secondary"}
                onClick={() => setActiveCountryId(c.id)}
                disabled={activeCountry?.id === c.id}
              >
                <Globe2 className="w-3.5 h-3.5" />
                {activeCountry?.id === c.id ? "Active" : "Switch to"}
              </Button>
              <div className="flex-1" />
              <button
                onClick={() => openEdit(c)}
                className="p-2 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50 transition-colors"
              >
                <Pencil className="w-4 h-4" />
              </button>
              <button
                onClick={() => setDeleteId(c.id)}
                className="p-2 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>

      <CountryModal
        open={modalOpen}
        editing={editing}
        form={form}
        setForm={setForm}
        currencies={currencies}
        saving={saving}
        onSave={save}
        onClose={() => setModalOpen(false)}
      />
      <ConfirmDialog
        open={!!deleteId}
        title="Delete country?"
        message="This permanently removes the country and all its regions, governorates, cities, tax rules, shipping, payments, subscriptions, and business rules. This cannot be undone."
        destructive
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}

function CountryModal({
  open,
  editing,
  form,
  setForm,
  currencies,
  saving,
  onSave,
  onClose,
}: {
  open: boolean;
  editing: Country | null;
  form: Partial<Country>;
  setForm: (f: Partial<Country>) => void;
  currencies: Currency[];
  saving: boolean;
  onSave: () => void;
  onClose: () => void;
}) {
  return (
    <Modal
      open={open}
      title={editing ? "Edit country" : "Add country"}
      description="Country codes use ISO 3166-1 alpha-2 (e.g. EG, SA, AE)."
      size="lg"
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={onSave} loading={saving} disabled={!form.code || !form.name}>
            {editing ? "Save changes" : "Create country"}
          </Button>
        </>
      }
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <Field label="Country code" required hint="ISO 3166-1 alpha-2">
          <Input
            value={form.code ?? ""}
            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
            placeholder="EG"
            maxLength={2}
            disabled={!!editing}
          />
        </Field>
        <Field label="Name" required>
          <Input
            value={form.name ?? ""}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="Egypt"
          />
        </Field>
        <Field label="Arabic name">
          <Input
            value={form.name_ar ?? ""}
            onChange={(e) => setForm({ ...form, name_ar: e.target.value })}
            placeholder="مصر"
            dir="rtl"
          />
        </Field>
        <Field label="Dial code">
          <Input
            value={form.dial_code ?? ""}
            onChange={(e) => setForm({ ...form, dial_code: e.target.value })}
            placeholder="+20"
          />
        </Field>
        <Field label="Default currency">
          <Select
            value={form.default_currency_id ?? ""}
            onChange={(e) => setForm({ ...form, default_currency_id: e.target.value || null })}
            placeholder="Select currency"
            options={currencies.map((c) => ({ value: c.id, label: `${c.code} — ${c.name}` }))}
          />
        </Field>
        <Field label="Default language">
          <Input
            value={form.default_language ?? ""}
            onChange={(e) => setForm({ ...form, default_language: e.target.value })}
            placeholder="ar"
          />
        </Field>
        <Field label="Status">
          <Select
            value={form.status ?? "draft"}
            onChange={(e) => setForm({ ...form, status: e.target.value as CountryStatus })}
            options={STATUSES.map((s) => ({ value: s, label: s }))}
          />
        </Field>
        <Field label="Display order">
          <Input
            type="number"
            value={form.display_order ?? 0}
            onChange={(e) => setForm({ ...form, display_order: Number(e.target.value) })}
          />
        </Field>
        <div className="sm:col-span-2 flex items-center justify-between pt-2 bg-secondary-50 rounded-lg px-4 py-3">
          <div>
            <p className="text-sm font-600 text-secondary-700">Active market</p>
            <p className="text-xs text-secondary-400">Toggle to make this country available on the storefront</p>
          </div>
          <Toggle
            checked={form.is_active ?? false}
            onChange={(v) => setForm({ ...form, is_active: v })}
          />
        </div>
      </div>
    </Modal>
  );
}
