import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import type { Country } from "@/lib/types";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import Modal from "@/components/ui/Modal";
import { Input, Select, Field, Toggle } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { Plus, Pencil, Trash2, RefreshCw } from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Types                                                             */
/* ------------------------------------------------------------------ */

interface TaxCountry {
  id: string;
  name: string;
  code: string;
}

interface TaxConfig {
  id: string;
  country_id: string | null;
  name: string;
  rate_percent: number;
  tax_type: string;
  applies_to_shipping: boolean;
  is_enabled: boolean;
  min_amount: number | null;
  max_amount: number | null;
  country: TaxCountry | null;
}

interface TaxForm {
  country_id: string;
  name: string;
  rate_percent: number;
  tax_type: string;
  applies_to_shipping: boolean;
  is_enabled: boolean;
  min_amount: number | null;
  max_amount: number | null;
}

const EMPTY_FORM: TaxForm = {
  country_id: "",
  name: "",
  rate_percent: 0,
  tax_type: "vat",
  applies_to_shipping: false,
  is_enabled: true,
  min_amount: null,
  max_amount: null,
};

/* ------------------------------------------------------------------ */
/*  Maps                                                              */
/* ------------------------------------------------------------------ */

const TYPE_TONE: Record<string, "primary" | "accent" | "neutral"> = {
  vat: "primary",
  sales_tax: "accent",
  custom: "neutral",
};

const TYPE_LABEL_KEY: Record<string, string> = {
  vat: "integ.taxTypeVat",
  sales_tax: "integ.taxTypeSalesTax",
  custom: "integ.taxTypeCustom",
};

/* ================================================================== */
/*  Component                                                         */
/* ================================================================== */

export default function TaxConfigPage() {
  const { profile } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();

  const [rows, setRows] = useState<TaxConfig[]>([]);
  const [countries, setCountries] = useState<Country[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TaxConfig | null>(null);
  const [form, setForm] = useState<TaxForm>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  /* ------------------------------ load ------------------------------ */

  const load = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    const [taxRes, countryRes] = await Promise.all([
      supabase
        .from("tax_configurations")
        .select("*, country:countries(id, name, code)")
        .order("name"),
      supabase.from("countries").select("*").order("name"),
    ]);

    if (taxRes.error) {
      setError(taxRes.error.message);
      setRows([]);
    } else {
      setRows((taxRes.data as TaxConfig[]) ?? []);
    }
    if (!countryRes.error) {
      setCountries((countryRes.data as Country[]) ?? []);
    }

    setLoading(false);
    setRefreshing(false);
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  /* --------------------------- formatting --------------------------- */

  const dateFmt = useCallback(
    () => "",
    [],
  );
  void dateFmt;

  const fmtMoney = useCallback(
    (v: number | null) =>
      v === null || v === undefined ? "—" : new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US").format(v),
    [lang],
  );

  /* ----------------------------- toggle ----------------------------- */

  const toggleEnabled = useCallback(
    async (row: TaxConfig) => {
      setTogglingId(row.id);
      try {
        const { error: updErr } = await supabase
          .from("tax_configurations")
          .update({ is_enabled: !row.is_enabled })
          .eq("id", row.id);
        if (updErr) throw updErr;
        notify(t("integ.taxConfigSaved"), "success");
        await load(true);
      } catch (e) {
        notify((e as Error).message, "error");
      } finally {
        setTogglingId(null);
      }
    },
    [load, notify, t],
  );

  /* ----------------------------- modal ------------------------------ */

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (row: TaxConfig) => {
    setEditing(row);
    setForm({
      country_id: row.country_id ?? "",
      name: row.name,
      rate_percent: row.rate_percent,
      tax_type: row.tax_type,
      applies_to_shipping: row.applies_to_shipping,
      is_enabled: row.is_enabled,
      min_amount: row.min_amount,
      max_amount: row.max_amount,
    });
    setModalOpen(true);
  };

  const save = useCallback(async () => {
    if (!form.name.trim() || !form.country_id) {
      notify(t("common.required"), "error");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        country_id: form.country_id,
        name: form.name.trim(),
        rate_percent: form.rate_percent,
        tax_type: form.tax_type,
        applies_to_shipping: form.applies_to_shipping,
        is_enabled: form.is_enabled,
        min_amount: form.min_amount,
        max_amount: form.max_amount,
      };
      const res = editing
        ? await supabase.from("tax_configurations").update(payload).eq("id", editing.id)
        : await supabase.from("tax_configurations").insert(payload);
      if (res.error) throw res.error;
      notify(t("integ.taxConfigSaved"), "success");
      setModalOpen(false);
      await load(true);
    } catch (e) {
      notify((e as Error).message, "error");
    } finally {
      setSaving(false);
    }
  }, [editing, form, load, notify, t]);

  /* ----------------------------- delete ----------------------------- */

  const confirmDelete = useCallback(async () => {
    if (!deleteId) return;
    setDeleting(true);
    try {
      const { error: delErr } = await supabase
        .from("tax_configurations")
        .delete()
        .eq("id", deleteId);
      if (delErr) throw delErr;
      notify(t("integ.taxConfigDeleted"), "success");
      setDeleteId(null);
      await load(true);
    } catch (e) {
      notify((e as Error).message, "error");
    } finally {
      setDeleting(false);
    }
  }, [deleteId, load, notify, t]);

  /* ------------------------------ guard ----------------------------- */

  if (profile && profile.role !== "admin" && profile.role !== "super_admin") {
    return (
      <div>
        <PageHeader title={t("integ.taxEngine")} />
        <ErrorState message={t("common.accessDenied")} />
      </div>
    );
  }

  /* ----------------------------- render ----------------------------- */

  const countryOptions = countries.map((c) => ({
    value: c.id,
    label: `${c.name} (${c.code})`,
  }));

  const typeOptions = [
    { value: "vat", label: t("integ.taxTypeVat") },
    { value: "sales_tax", label: t("integ.taxTypeSalesTax") },
    { value: "custom", label: t("integ.taxTypeCustom") },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("integ.taxEngine")}
        description={t("integ.taxConfigurations")}
        action={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => load(true)} loading={refreshing}>
              <RefreshCw className="w-4 h-4" />
              {t("common.retry")}
            </Button>
            <Button size="sm" onClick={openCreate}>
              <Plus className="w-4 h-4" />
              {t("integ.addTaxConfig")}
            </Button>
          </div>
        }
      />

      {/* Table */}
      <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
        {loading ? (
          <div className="p-4">
            <TableSkeleton rows={5} cols={7} />
          </div>
        ) : error ? (
          <ErrorState message={error} />
        ) : rows.length === 0 ? (
          <EmptyState
            title={t("integ.noTaxConfigs")}
            action={
              <Button size="sm" onClick={openCreate}>
                <Plus className="w-4 h-4" />
                {t("integ.addTaxConfig")}
              </Button>
            }
          />
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-200 bg-secondary-50/60 text-start">
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("integ.taxCountry")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("integ.taxName")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("integ.taxRate")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("integ.taxType")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("integ.taxAppliesToShipping")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("integ.taxEnabled")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("integ.taxMinAmount")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("integ.taxMaxAmount")}
                  </th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.id}
                    className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50"
                  >
                    <td className="px-4 py-3 font-600 text-secondary-900">
                      {row.country ? `${row.country.name} (${row.country.code})` : "—"}
                    </td>
                    <td className="px-4 py-3 text-secondary-700">{row.name}</td>
                    <td className="px-4 py-3 font-700 text-secondary-900 tabular-nums">
                      {row.rate_percent}%
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={TYPE_TONE[row.tax_type] ?? "neutral"} dot>
                        {t(TYPE_LABEL_KEY[row.tax_type] ?? row.tax_type)}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={row.applies_to_shipping ? "success" : "neutral"}>
                        {row.applies_to_shipping ? t("common.yes") : t("common.no")}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <Toggle
                        checked={row.is_enabled}
                        onChange={() => toggleEnabled(row)}
                        disabled={togglingId === row.id}
                        label={t("integ.taxEnabled")}
                      />
                    </td>
                    <td className="px-4 py-3 text-secondary-500 tabular-nums">
                      {fmtMoney(row.min_amount)}
                    </td>
                    <td className="px-4 py-3 text-secondary-500 tabular-nums">
                      {fmtMoney(row.max_amount)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => openEdit(row)}
                          className="p-1.5 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50"
                          aria-label={t("common.edit")}
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setDeleteId(row.id)}
                          className="p-1.5 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50"
                          aria-label={t("common.delete")}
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

      {/* ----------------------- Create / Edit modal -------------------- */}
      <Modal
        open={modalOpen}
        title={editing ? t("integ.editTaxConfig") : t("integ.addTaxConfig")}
        description={t("integ.taxConfig")}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              {t("common.cancel")}
            </Button>
            <Button onClick={save} loading={saving} disabled={!form.name.trim() || !form.country_id}>
              {editing ? t("common.save") : t("common.create")}
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-4">
          <div className="col-span-2">
            <Field label={t("integ.taxCountry")} required>
              <Select
                value={form.country_id}
                onChange={(e) => setForm((f) => ({ ...f, country_id: e.target.value }))}
                options={countryOptions}
                placeholder={t("common.search")}
              />
            </Field>
          </div>
          <div className="col-span-2">
            <Field label={t("integ.taxName")} required>
              <Input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="VAT 14%"
              />
            </Field>
          </div>
          <Field label={t("integ.taxRate")} required>
            <Input
              type="number"
              step="0.01"
              min={0}
              max={100}
              value={form.rate_percent}
              onChange={(e) => setForm((f) => ({ ...f, rate_percent: Number(e.target.value) }))}
            />
          </Field>
          <Field label={t("integ.taxType")} required>
            <Select
              value={form.tax_type}
              onChange={(e) => setForm((f) => ({ ...f, tax_type: e.target.value }))}
              options={typeOptions}
            />
          </Field>
          <Field label={t("integ.taxMinAmount")}>
            <Input
              type="number"
              step="0.01"
              min={0}
              value={form.min_amount ?? ""}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  min_amount: e.target.value === "" ? null : Number(e.target.value),
                }))
              }
            />
          </Field>
          <Field label={t("integ.taxMaxAmount")}>
            <Input
              type="number"
              step="0.01"
              min={0}
              value={form.max_amount ?? ""}
              onChange={(e) =>
                setForm((f) => ({
                  ...f,
                  max_amount: e.target.value === "" ? null : Number(e.target.value),
                }))
              }
            />
          </Field>
          <div className="col-span-2 flex items-center justify-between bg-secondary-50 rounded-lg px-4 py-3">
            <p className="text-sm font-600 text-secondary-700">{t("integ.taxAppliesToShipping")}</p>
            <Toggle
              checked={form.applies_to_shipping}
              onChange={(v) => setForm((f) => ({ ...f, applies_to_shipping: v }))}
            />
          </div>
          <div className="col-span-2 flex items-center justify-between bg-secondary-50 rounded-lg px-4 py-3">
            <p className="text-sm font-600 text-secondary-700">{t("integ.taxEnabled")}</p>
            <Toggle
              checked={form.is_enabled}
              onChange={(v) => setForm((f) => ({ ...f, is_enabled: v }))}
            />
          </div>
        </div>
      </Modal>

      {/* ----------------------- Delete confirm ------------------------ */}
      <ConfirmDialog
        open={!!deleteId}
        title={t("common.delete")}
        message={t("integ.taxConfigDeleted")}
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
