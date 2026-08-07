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
import type { PaymentProvider } from "@/lib/types";
import { Plus, Pencil, Trash2, CreditCard } from "lucide-react";

interface FormState {
  key: string;
  name: string;
  is_enabled: boolean;
  is_live_mode: boolean;
  supported_methods: string;
  display_order: number;
  config: string;
}

const emptyForm: FormState = {
  key: "",
  name: "",
  is_enabled: false,
  is_live_mode: false,
  supported_methods: "",
  display_order: 0,
  config: "{}",
};

export default function PaymentProvidersPage() {
  const { t, lang } = useLang();
  const { profile } = useAuth();
  const { notify } = useToast();

  const [providers, setProviders] = useState<PaymentProvider[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PaymentProvider | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<PaymentProvider | null>(null);
  const [deleting, setDeleting] = useState(false);

  const isAdmin = profile?.role === "admin" || profile?.role === "super_admin";

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase
      .from("payment_providers")
      .select("*")
      .order("display_order", { ascending: true });
    if (err) {
      setError(err.message);
    } else {
      setProviders((data as PaymentProvider[]) ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  const toggle = async (p: PaymentProvider) => {
    const next = !p.is_enabled;
    setProviders((prev) => prev.map((x) => (x.id === p.id ? { ...x, is_enabled: next } : x)));
    const { error: err } = await supabase
      .from("payment_providers")
      .update({ is_enabled: next, updated_by: profile?.id ?? null })
      .eq("id", p.id);
    if (err) {
      notify(err.message, "error");
      void load();
      return;
    }
    notify(t("integ.providerToggled"), "success");
  };

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (p: PaymentProvider) => {
    setEditing(p);
    setForm({
      key: p.key,
      name: p.name,
      is_enabled: p.is_enabled,
      is_live_mode: p.is_live_mode,
      supported_methods: p.supported_methods.join(", "),
      display_order: p.display_order,
      config: JSON.stringify(p.config ?? {}, null, 2),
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
    const methods = form.supported_methods
      .split(",")
      .map((m) => m.trim())
      .filter(Boolean);
    const payload = {
      key: form.key.trim(),
      name: form.name.trim(),
      is_enabled: form.is_enabled,
      is_live_mode: form.is_live_mode,
      supported_methods: methods,
      display_order: Number(form.display_order) || 0,
      config: parsedConfig,
      updated_by: profile?.id ?? null,
    };
    let res;
    if (editing) {
      res = await supabase.from("payment_providers").update(payload).eq("id", editing.id).select().maybeSingle();
    } else {
      res = await supabase.from("payment_providers").insert(payload).select().maybeSingle();
    }
    setSaving(false);
    if (res.error) {
      notify(res.error.message, "error");
      return;
    }
    notify(t("integ.providerSaved"), "success");
    setModalOpen(false);
    void load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const { error: err } = await supabase.from("payment_providers").delete().eq("id", deleteTarget.id);
    setDeleting(false);
    if (err) {
      notify(err.message, "error");
      return;
    }
    notify(t("integ.providerDeleted"), "success");
    setDeleteTarget(null);
    void load();
  };

  if (!isAdmin) return <ErrorState message={t("common.accessDenied")} />;
  if (error) return <ErrorState message={error} />;

  return (
    <div>
      <PageHeader
        title={t("integ.paymentProviders")}
        description={t("integ.paymentProvider")}
        action={
          <Button onClick={openAdd} size="sm">
            <Plus className="w-4 h-4" /> {t("integ.addProvider")}
          </Button>
        }
      />

      {loading ? (
        <div className="bg-white rounded-xl border border-secondary-200 p-4">
          <TableSkeleton rows={5} cols={5} />
        </div>
      ) : providers.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200">
          <EmptyState title={t("integ.noProviders")} />
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-100 text-left">
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs">{t("integ.providerKey")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs">{t("integ.providerName")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs">{t("integ.liveMode")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs">{t("integ.supportedMethods")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs">{t("integ.displayOrder")}</th>
                  <th className="px-4 py-3" />
                </tr>
              </thead>
              <tbody className="divide-y divide-secondary-50">
                {providers.map((p) => (
                  <tr key={p.id} className="hover:bg-secondary-50/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <CreditCard className="w-4 h-4 text-secondary-400" />
                        <span className="font-mono font-600 text-secondary-800">{p.key}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 font-600 text-secondary-700">{p.name}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 flex-wrap">
                        <button
                          type="button"
                          role="switch"
                          aria-checked={p.is_enabled}
                          onClick={() => toggle(p)}
                          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500/40 ${
                            p.is_enabled ? "bg-success-600" : "bg-secondary-300"
                          }`}
                        >
                          <span
                            className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
                              p.is_enabled ? "translate-x-6" : "translate-x-1"
                            }`}
                          />
                        </button>
                        <Badge tone={p.is_enabled ? "success" : "neutral"} dot>
                          {p.is_enabled ? t("integ.providerEnabled") : t("integ.providerDisabled")}
                        </Badge>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone={p.is_live_mode ? "error" : "warning"}>
                        {p.is_live_mode ? t("integ.liveMode") : t("integ.sandboxMode")}
                      </Badge>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        {p.supported_methods.map((m) => (
                          <Badge key={m} tone="accent">{m}</Badge>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-secondary-600">{p.display_order}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <Button variant="ghost" size="sm" onClick={() => openEdit(p)}>
                          <Pencil className="w-3.5 h-3.5" />
                        </Button>
                        <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(p)}>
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
        title={editing ? t("integ.editProvider") : t("integ.addProvider")}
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
            <Field label={t("integ.providerKey")} required>
              <Input
                value={form.key}
                onChange={(e) => setForm((f) => ({ ...f, key: e.target.value }))}
                disabled={!!editing}
                placeholder="paymob"
              />
            </Field>
            <Field label={t("integ.providerName")} required>
              <Input
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="Paymob"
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
              <span className="text-sm text-secondary-700">{t("integ.providerEnabled")}</span>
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
          <Field label={t("integ.supportedMethods")} hint="card, wallet, kiosk">
            <Input
              value={form.supported_methods}
              onChange={(e) => setForm((f) => ({ ...f, supported_methods: e.target.value }))}
              placeholder="card, wallet, cod"
            />
          </Field>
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
        message={`${t("integ.paymentProvider")}: ${deleteTarget?.name ?? ""}`}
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
