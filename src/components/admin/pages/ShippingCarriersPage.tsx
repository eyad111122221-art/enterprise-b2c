import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { useToast } from "@/components/ui/Toast";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import type { ShippingCarrier } from "@/lib/types";
import { Plus, Pencil, Trash2, Truck } from "lucide-react";

interface FormState {
  key: string;
  name: string;
  is_enabled: boolean;
  is_live_mode: boolean;
  supported_services: string;
  base_rate: number;
  rate_per_kg: number;
  rate_per_km: number;
  display_order: number;
  config: string;
}

const emptyForm: FormState = {
  key: "",
  name: "",
  is_enabled: false,
  is_live_mode: false,
  supported_services: "",
  base_rate: 0,
  rate_per_kg: 0,
  rate_per_km: 0,
  display_order: 0,
  config: "{}",
};

export default function ShippingCarriersPage() {
  const { t } = useLang();
  const { profile } = useAuth();
  const { notify } = useToast();

  const [carriers, setCarriers] = useState<ShippingCarrier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ShippingCarrier | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ShippingCarrier | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isAdmin = profile?.role === "admin" || profile?.role === "super_admin";

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from("shipping_carriers")
      .select("*")
      .order("display_order", { ascending: true });
    if (err) {
      setError(err.message);
    } else {
      setCarriers((data as ShippingCarrier[]) ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  const toggle = async (c: ShippingCarrier) => {
    const next = !c.is_enabled;
    setCarriers((prev) => prev.map((x) => (x.id === c.id ? { ...x, is_enabled: next } : x)));
    const { error: err } = await supabase
      .from("shipping_carriers")
      .update({ is_enabled: next, updated_by: profile?.id ?? null })
      .eq("id", c.id);
    if (err) {
      notify(err.message, "error");
      void load();
      return;
    }
    notify(t("integ.carrierToggled"), "success");
  };

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (c: ShippingCarrier) => {
    setEditing(c);
    setForm({
      key: c.key,
      name: c.name,
      is_enabled: c.is_enabled,
      is_live_mode: c.is_live_mode,
      supported_services: c.supported_services.join(", "),
      base_rate: c.base_rate,
      rate_per_kg: c.rate_per_kg,
      rate_per_km: c.rate_per_km,
      display_order: c.display_order,
      config: JSON.stringify(c.config ?? {}, null, 2),
    });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.key.trim() || !form.name.trim()) {
      notify(t("error.requiredFields"), "error");
      return;
    }
    let parsedConfig: Record<string, unknown> = {};
    try {
      parsedConfig = JSON.parse(form.config || "{}");
    } catch {
      notify(t("integ.providerConfig") + ": JSON", "error");
      return;
    }
    setSaving(true);
    const services = form.supported_services
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const payload = {
      key: form.key.trim(),
      name: form.name.trim(),
      is_enabled: form.is_enabled,
      is_live_mode: form.is_live_mode,
      supported_services: services,
      base_rate: Number(form.base_rate) || 0,
      rate_per_kg: Number(form.rate_per_kg) || 0,
      rate_per_km: Number(form.rate_per_km) || 0,
      display_order: Number(form.display_order) || 0,
      config: parsedConfig,
      updated_by: profile?.id ?? null,
    };
    let res;
    if (editing) {
      res = await supabase.from("shipping_carriers").update(payload).eq("id", editing.id).select().maybeSingle();
    } else {
      res = await supabase.from("shipping_carriers").insert(payload).select().maybeSingle();
    }
    setSaving(false);
    if (res.error) {
      notify(res.error.message, "error");
      return;
    }
    notify(t("integ.carrierSaved"), "success");
    setModalOpen(false);
    void load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const { error: err } = await supabase.from("shipping_carriers").delete().eq("id", deleteTarget.id);
    setDeleting(false);
    if (err) {
      notify(err.message, "error");
      return;
    }
    notify(t("integ.carrierDeleted"), "success");
    setDeleteTarget(null);
    void load();
  };

  if (!isAdmin) return <ErrorState message={t("common.accessDenied")} />;
  if (error) return <ErrorState message={error} />;

  return (
    <div>
      <PageHeader
        title={t("integ.shippingCarriers")}
        description={t("integ.shippingCarrier")}
        action={
          <Button onClick={openAdd} size="sm">
            <Plus className="w-4 h-4" /> {t("integ.addCarrier")}
          </Button>
        }
      />

      {loading ? (
        <div className="bg-white rounded-xl border border-secondary-200 p-4">
          <TableSkeleton rows={5} cols={6} />
        </div>
      ) : carriers.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200">
          <EmptyState title={t("integ.noCarriers")} />
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-100 text-left">
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs">{t("integ.carrierKey")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs">{t("integ.carrierName")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs">{t("integ.liveMode")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs">{t("integ.supportedServices")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs">{t("integ.baseRate")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs">{t("integ.ratePerKg")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs">{t("integ.ratePerKm")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs">{t("integ.displayOrder")}</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-secondary-50">
                {carriers.map((c) => (
                  <tr key={c.id} className="hover:bg-secondary-50/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Truck className="w-4 h-4 text-secondary-400" />
                        <span className="font-mono font-600 text-secondary-800">{c.key}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-600 text-secondary-700">{c.name}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={c.is_enabled}
                          onClick={() => toggle(c)}
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 ${
                            c.is_enabled ? "bg-success-600" : "bg-secondary-300"
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                              c.is_enabled ? "translate-x-6" : "translate-x-1"
                            }`}
                          />
                        </button>
                        <Badge tone={c.is_live_mode ? "error" : "warning"}>
                          {c.is_live_mode ? t("integ.liveMode") : t("integ.sandboxMode")}
                        </Badge>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {c.supported_services.map((s) => (
                          <Badge key={s} tone="accent">{s}</Badge>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-secondary-600">{c.base_rate}</td>
                    <td className="px-4 py-3 text-secondary-600">{c.rate_per_kg}</td>
                    <td className="px-4 py-3 text-secondary-600">{c.rate_per_km}</td>
                    <td className="px-4 py-3 text-secondary-600">{c.display_order}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(c)}>
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(c)}>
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

      <Modal
        open={modalOpen}
        title={editing ? t("integ.editCarrier") : t("integ.addCarrier")}
        onClose={() => setModalOpen(false)}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>{t("common.cancel")}</Button>
            <Button onClick={save} loading={saving}>{t("common.save")}</Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={t("integ.carrierKey")} required>
              <Input
                value={form.key}
                onChange={(e) => setForm((f) => ({ ...f, key: e.target.value }))}
                disabled={!!editing}
                placeholder="bosta"
              />
            </Field>
            <Field label={t("integ.carrierName")} required>
              <Input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Bosta"
              />
            </Field>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.is_enabled}
                onChange={(e) => setForm((f) => ({ ...f, is_enabled: e.target.checked }))}
                className="w-4 h-4 rounded border-secondary-300 text-primary-600 focus:ring-primary-500"
              />
              <span className="text-sm text-secondary-700">{t("integ.carrierEnabled")}</span>
            </label>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={form.is_live_mode}
                onChange={(e) => setForm((f) => ({ ...f, is_live_mode: e.target.checked }))}
                className="w-4 h-4 rounded border-secondary-300 text-primary-600 focus:ring-primary-500"
              />
              <span className="text-sm text-secondary-700">{t("integ.liveMode")}</span>
            </label>
          </div>
          <Field label={t("integ.supportedServices")} hint="standard, express, same_day">
            <Input
              value={form.supported_services}
              onChange={(e) => setForm((f) => ({ ...f, supported_services: e.target.value }))}
              placeholder="standard, express"
            />
          </Field>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label={t("integ.baseRate")}>
              <Input
                type="number"
                step="0.01"
                value={form.base_rate}
                onChange={(e) => setForm((f) => ({ ...f, base_rate: Number(e.target.value) }))}
              />
            </Field>
            <Field label={t("integ.ratePerKg")}>
              <Input
                type="number"
                step="0.01"
                value={form.rate_per_kg}
                onChange={(e) => setForm((f) => ({ ...f, rate_per_kg: Number(e.target.value) }))}
              />
            </Field>
            <Field label={t("integ.ratePerKm")}>
              <Input
                type="number"
                step="0.01"
                value={form.rate_per_km}
                onChange={(e) => setForm((f) => ({ ...f, rate_per_km: Number(e.target.value) }))}
              />
            </Field>
          </div>
          <Field label={t("integ.displayOrder")}>
            <Input
              type="number"
              value={form.display_order}
              onChange={(e) => setForm((f) => ({ ...f, display_order: Number(e.target.value) }))}
            />
          </Field>
          <Field label={t("integ.providerConfig")} hint="JSON">
            <Textarea
              rows={6}
              className="font-mono text-xs"
              value={form.config}
              onChange={(e) => setForm((f) => ({ ...f, config: e.target.value }))}
            />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title={t("common.delete")}
        message={`${t("integ.shippingCarrier")}: ${deleteTarget?.name ?? ""}`}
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
