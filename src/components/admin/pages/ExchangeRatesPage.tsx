import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { useToast } from "@/components/ui/Toast";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input, Select } from "@/components/ui/Field";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import type { ExchangeRate } from "@/lib/types";
import { convertCurrency } from "@/lib/services/exchangeService";
import { Plus, Pencil, Trash2, ArrowRightLeft, Calculator } from "lucide-react";

interface FormState {
  base_currency: string;
  quote_currency: string;
  rate: number;
  source: "manual" | "api";
}

const emptyForm: FormState = {
  base_currency: "",
  quote_currency: "",
  rate: 0,
  source: "manual",
};

const sourceTone = { manual: "neutral", api: "primary" } as const;
const sourceLabelKey = { manual: "integ.rateSourceManual", api: "integ.rateSourceApi" } as const;

export default function ExchangeRatesPage() {
  const { t, lang } = useLang();
  const { profile } = useAuth();
  const { notify } = useToast();

  const [rates, setRates] = useState<ExchangeRate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ExchangeRate | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ExchangeRate | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Converter state
  const [convAmount, setConvAmount] = useState<number>(1);
  const [convFrom, setConvFrom] = useState<string>("");
  const [convTo, setConvTo] = useState<string>("");
  const [convResult, setConvResult] = useState<number | null>(null);
  const [converting, setConverting] = useState(false);

  const isAdmin = profile?.role === "admin" || profile?.role === "super_admin";

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from("exchange_rates")
      .select("*")
      .order("base_currency");
    if (err) {
      setError(err.message);
    } else {
      setRates((data as ExchangeRate[]) ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  // Unique currency list derived from rates, for converter selects
  const currencies = useMemo(() => {
    const set = new Set<string>();
    rates.forEach((r) => {
      set.add(r.base_currency);
      set.add(r.quote_currency);
    });
    return Array.from(set).sort();
  }, [rates]);

  useEffect(() => {
    if (currencies.length > 0) {
      setConvFrom((prev) => prev || currencies[0]);
      setConvTo((prev) => prev || currencies[currencies.length - 1]);
    }
  }, [currencies]);

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (r: ExchangeRate) => {
    setEditing(r);
    setForm({
      base_currency: r.base_currency,
      quote_currency: r.quote_currency,
      rate: r.rate,
      source: r.source,
    });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.base_currency.trim() || !form.quote_currency.trim() || !form.rate) {
      notify(t("error.requiredFields"), "error");
      return;
    }
    setSaving(true);
    const payload = {
      base_currency: form.base_currency.trim().toUpperCase(),
      quote_currency: form.quote_currency.trim().toUpperCase(),
      rate: Number(form.rate),
      source: form.source,
    };
    let res;
    if (editing) {
      res = await supabase.from("exchange_rates").update(payload).eq("id", editing.id).select().maybeSingle();
    } else {
      res = await supabase.from("exchange_rates").insert(payload).select().maybeSingle();
    }
    setSaving(false);
    if (res.error) {
      notify(res.error.message, "error");
      return;
    }
    notify(t("integ.rateSaved"), "success");
    setModalOpen(false);
    void load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const { error: err } = await supabase.from("exchange_rates").delete().eq("id", deleteTarget.id);
    setDeleting(false);
    if (err) {
      notify(err.message, "error");
      return;
    }
    notify(t("integ.rateDeleted"), "success");
    setDeleteTarget(null);
    void load();
  };

  const runConvert = async () => {
    if (!convFrom || !convTo || !convAmount) {
      notify(t("error.requiredFields"), "error");
      return;
    }
    setConverting(true);
    try {
      const result = await convertCurrency(Number(convAmount), convFrom, convTo);
      setConvResult(result);
    } catch (e) {
      notify(e instanceof Error ? e.message : "Error", "error");
      setConvResult(null);
    }
    setConverting(false);
  };

  const fmtDate = (d: string) =>
    new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-US", { dateStyle: "short", timeStyle: "short" }).format(new Date(d));

  const currencyOptions = useMemo(
    () => currencies.map((c) => ({ value: c, label: c })),
    [currencies],
  );

  if (!isAdmin) return <ErrorState message={t("common.accessDenied")} />;
  if (error) return <ErrorState message={error} />;

  return (
    <div>
      <PageHeader
        title={t("integ.exchangeRates")}
        description={t("integ.exchangeRate")}
        action={
          <Button onClick={openAdd} size="sm">
            <Plus className="w-4 h-4" /> {t("integ.addRate")}
          </Button>
        }
      />

      {loading ? (
        <div className="bg-white rounded-xl border border-secondary-200 p-4">
          <TableSkeleton rows={5} cols={5} />
        </div>
      ) : rates.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200">
          <EmptyState title={t("integ.noExchangeRates")} />
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-100 text-left">
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs">{t("integ.baseCurrency")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs">{t("integ.quoteCurrency")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs">{t("integ.rate")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs">{t("integ.rateSource")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs">{t("integ.rateRecordedAt")}</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-secondary-50">
                {rates.map((r) => (
                  <tr key={r.id} className="hover:bg-secondary-50/50">
                    <td className="px-4 py-3 font-mono font-600 text-secondary-800">{r.base_currency}</td>
                    <td className="px-4 py-3 font-mono font-600 text-secondary-800">{r.quote_currency}</td>
                    <td className="px-4 py-3 font-600 text-secondary-700">{r.rate}</td>
                    <td className="px-4 py-3">
                      <Badge tone={sourceTone[r.source]} dot>
                        {t(sourceLabelKey[r.source])}
                      </Badge>
                    </td>
                    <td className="px-4 py-3 text-secondary-500">{fmtDate(r.recorded_at)}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(r)}>
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(r)}>
                          <Trash2 className="w-3.5 h-3.5 text-error-500" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Currency converter tool */}
      <div className="mt-6 bg-white rounded-xl border border-secondary-200 p-5">
        <div className="flex items-center gap-2 mb-4">
          <ArrowRightLeft className="w-5 h-5 text-primary-600" />
          <h2 className="font-display text-base font-700 text-secondary-800">{t("integ.convertCurrency")}</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
          <Field label={t("integ.rate")}>
            <Input
              type="number"
              step="0.01"
              value={convAmount}
              onChange={(e) => setConvAmount(Number(e.target.value))}
            />
          </Field>
          <Field label={t("integ.baseCurrency")}>
            <Select
              value={convFrom}
              options={currencyOptions}
              onChange={(e) => setConvFrom(e.target.value)}
            />
          </Field>
          <Field label={t("integ.quoteCurrency")}>
            <Select
              value={convTo}
              options={currencyOptions}
              onChange={(e) => setConvTo(e.target.value)}
            />
          </Field>
          <Button onClick={runConvert} loading={converting}>
            <Calculator className="w-4 h-4" /> {t("integ.convertCurrency")}
          </Button>
        </div>
        {convResult !== null && (
          <div className="mt-4 rounded-lg bg-primary-50 border border-primary-200 px-4 py-3">
            <p className="text-xs font-600 text-primary-700 uppercase tracking-wide">{t("integ.convertedAmount")}</p>
            <p className="font-display text-xl font-700 text-primary-800 mt-0.5">
              {convResult} {convTo}
            </p>
            <p className="text-xs text-secondary-500 mt-0.5">
              {convAmount} {convFrom} → {convTo}
            </p>
          </div>
        )}
      </div>

      {/* Add / Edit modal */}
      <Modal
        open={modalOpen}
        title={editing ? t("integ.editRate") : t("integ.addRate")}
        onClose={() => setModalOpen(false)}
        size="md"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>{t("common.cancel")}</Button>
            <Button onClick={save} loading={saving}>{t("common.save")}</Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={t("integ.baseCurrency")} required>
              <Input
                value={form.base_currency}
                onChange={(e) => setForm((f) => ({ ...f, base_currency: e.target.value }))}
                disabled={!!editing}
                placeholder="USD"
              />
            </Field>
            <Field label={t("integ.quoteCurrency")} required>
              <Input
                value={form.quote_currency}
                onChange={(e) => setForm((f) => ({ ...f, quote_currency: e.target.value }))}
                disabled={!!editing}
                placeholder="EGP"
              />
            </Field>
          </div>
          <Field label={t("integ.rate")} required>
            <Input
              type="number"
              step="0.0001"
              value={form.rate}
              onChange={(e) => setForm((f) => ({ ...f, rate: Number(e.target.value) }))}
            />
          </Field>
          <Field label={t("integ.rateSource")}>
            <Select
              value={form.source}
              options={[
                { value: "manual", label: t("integ.rateSourceManual") },
                { value: "api", label: t("integ.rateSourceApi") },
              ]}
              onChange={(e) => setForm((f) => ({ ...f, source: e.target.value as "manual" | "api" }))}
            />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title={t("common.delete")}
        message={`${t("integ.exchangeRate")}: ${deleteTarget?.base_currency ?? ""}/${deleteTarget?.quote_currency ?? ""}`}
        destructive
        confirmLabel={t("common.delete")}
        cancelLabel={t("common.cancel")}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
        loading={deleting}
      />
    </div>
  );
}
