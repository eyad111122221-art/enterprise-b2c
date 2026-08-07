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
import type { WebhookEndpoint, WebhookLog, WebhookStatus } from "@/lib/types";
import { Plus, Pencil, Trash2, Webhook, Eye } from "lucide-react";

interface FormState {
  provider_key: string;
  url_path: string;
  secret: string;
  is_active: boolean;
  description: string;
  events: string;
}

const emptyForm: FormState = {
  provider_key: "",
  url_path: "",
  secret: "",
  is_active: true,
  description: "",
  events: "",
};

const statusTone: Record<WebhookStatus, "neutral" | "success" | "error" | "warning"> = {
  received: "neutral",
  processed: "success",
  failed: "error",
  ignored: "warning",
};

const statusLabelKey: Record<WebhookStatus, string> = {
  received: "integ.webhookReceived",
  processed: "integ.webhookProcessed",
  failed: "integ.webhookFailed",
  ignored: "integ.webhookIgnored",
};

export default function WebhooksPage() {
  const { t, lang } = useLang();
  const { profile } = useAuth();
  const { notify } = useToast();

  const [endpoints, setEndpoints] = useState<WebhookEndpoint[]>([]);
  const [logs, setLogs] = useState<WebhookLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<WebhookEndpoint | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<WebhookEndpoint | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [payloadLog, setPayloadLog] = useState<WebhookLog | null>(null);

  const isAdmin = profile?.role === "admin" || profile?.role === "super_admin";

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [epRes, logRes] = await Promise.all([
      supabase.from("webhook_endpoints").select("*").order("provider_key"),
      supabase.from("webhook_logs").select("*").order("created_at", { ascending: false }).limit(50),
    ]);
    if (epRes.error || logRes.error) {
      setError(epRes.error?.message ?? logRes.error?.message ?? "Error");
    } else {
      setEndpoints((epRes.data as WebhookEndpoint[]) ?? []);
      setLogs((logRes.data as WebhookLog[]) ?? []);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  const openAdd = () => {
    setEditing(null);
    setForm(emptyForm);
    setModalOpen(true);
  };

  const openEdit = (ep: WebhookEndpoint) => {
    setEditing(ep);
    setForm({
      provider_key: ep.provider_key,
      url_path: ep.url_path,
      secret: ep.secret ?? "",
      is_active: ep.is_active,
      description: ep.description ?? "",
      events: ep.events.join(", "),
    });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.provider_key.trim() || !form.url_path.trim()) {
      notify(t("error.requiredFields"), "error");
      return;
    }
    setSaving(true);
    const events = form.events
      .split(",")
      .map((e) => e.trim())
      .filter(Boolean);
    const payload = {
      provider_key: form.provider_key.trim(),
      url_path: form.url_path.trim(),
      secret: form.secret.trim() || null,
      is_active: form.is_active,
      description: form.description.trim() || null,
      events,
    };
    let res;
    if (editing) {
      res = await supabase.from("webhook_endpoints").update(payload).eq("id", editing.id).select().maybeSingle();
    } else {
      res = await supabase.from("webhook_endpoints").insert(payload).select().maybeSingle();
    }
    setSaving(false);
    if (res.error) {
      notify(res.error.message, "error");
      return;
    }
    notify(t("integ.webhookSaved"), "success");
    setModalOpen(false);
    void load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const { error: err } = await supabase.from("webhook_endpoints").delete().eq("id", deleteTarget.id);
    setDeleting(false);
    if (err) {
      notify(err.message, "error");
      return;
    }
    notify(t("integ.webhookDeleted"), "success");
    setDeleteTarget(null);
    void load();
  };

  const fmtDate = (d: string) =>
    new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-US", { dateStyle: "short", timeStyle: "short" }).format(new Date(d));

  if (!isAdmin) return <ErrorState message={t("common.accessDenied")} />;
  if (error) return <ErrorState message={error} />;

  return (
    <div>
      <PageHeader
        title={t("integ.webhooks")}
        description={t("integ.webhookEndpoints")}
        action={
          <Button onClick={openAdd} size="sm">
            <Plus className="w-4 h-4" /> {t("integ.addWebhook")}
          </Button>
        }
      />

      {loading ? (
        <div className="bg-white rounded-xl border border-secondary-200 p-4">
          <TableSkeleton rows={5} cols={5} />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Endpoints */}
          <section>
            <h2 className="font-display text-base font-700 text-secondary-800 mb-3">{t("integ.webhookEndpoints")}</h2>
            {endpoints.length === 0 ? (
              <div className="bg-white rounded-xl border border-secondary-200">
                <EmptyState title={t("integ.noWebhooks")} />
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-secondary-100 text-left">
                        <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs">{t("integ.webhookProvider")}</th>
                        <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs">{t("integ.webhookUrlPath")}</th>
                        <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs">{t("integ.webhookActive")}</th>
                        <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs">{t("integ.webhookEvents")}</th>
                        <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs">{t("integ.webhookDescription")}</th>
                        <th className="px-4 py-3" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-secondary-50">
                      {endpoints.map((ep) => (
                        <tr key={ep.id} className="hover:bg-secondary-50/50">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-2">
                              <Webhook className="w-4 h-4 text-secondary-400" />
                              <span className="font-mono font-600 text-secondary-800">{ep.provider_key}</span>
                            </div>
                          </td>
                          <td className="px-4 py-3 font-mono text-secondary-700">{ep.url_path}</td>
                          <td className="px-4 py-3">
                            <Badge tone={ep.is_active ? "success" : "neutral"} dot>
                              {ep.is_active ? t("integ.webhookActive") : t("integ.providerDisabled")}
                            </Badge>
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap gap-1">
                              {ep.events.map((ev) => (
                                <Badge key={ev} tone="accent">{ev}</Badge>
                              ))}
                            </div>
                          </td>
                          <td className="px-4 py-3 text-secondary-500">{ep.description ?? "—"}</td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-1">
                              <Button variant="ghost" size="sm" onClick={() => openEdit(ep)}>
                                <Pencil className="w-3.5 h-3.5" />
                              </Button>
                              <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(ep)}>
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
          </section>

          {/* Logs */}
          <section>
            <h2 className="font-display text-base font-700 text-secondary-800 mb-3">{t("integ.webhookLogs")}</h2>
            {logs.length === 0 ? (
              <div className="bg-white rounded-xl border border-secondary-200">
                <EmptyState title={t("integ.noWebhookLogs")} />
              </div>
            ) : (
              <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-secondary-100 text-left">
                        <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs">{t("integ.webhookProvider")}</th>
                        <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs">{t("integ.webhookEventType")}</th>
                        <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs">{t("integ.webhookStatus")}</th>
                        <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs">{t("integ.webhookProcessedAt")}</th>
                        <th className="px-4 py-3" />
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-secondary-50">
                      {logs.map((l) => (
                        <tr key={l.id} className="hover:bg-secondary-50/50">
                          <td className="px-4 py-3 font-mono font-600 text-secondary-800">{l.provider_key}</td>
                          <td className="px-4 py-3 text-secondary-700">{l.event_type ?? "—"}</td>
                          <td className="px-4 py-3">
                            <Badge tone={statusTone[l.status]} dot>
                              {t(statusLabelKey[l.status])}
                            </Badge>
                          </td>
                          <td className="px-4 py-3 text-secondary-500">{l.processed_at ? fmtDate(l.processed_at) : "—"}</td>
                          <td className="px-4 py-3">
                            <Button variant="ghost" size="sm" onClick={() => setPayloadLog(l)}>
                              <Eye className="w-3.5 h-3.5" /> {t("integ.viewPayload")}
                            </Button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      {/* Add / Edit endpoint */}
      <Modal
        open={modalOpen}
        title={editing ? t("integ.editWebhook") : t("integ.addWebhook")}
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
          <Field label={t("integ.webhookProvider")} required>
            <Input
              value={form.provider_key}
              onChange={(e) => setForm((f) => ({ ...f, provider_key: e.target.value }))}
              disabled={!!editing}
              placeholder="paymob"
            />
          </Field>
          <Field label={t("integ.webhookUrlPath")} required>
            <Input
              value={form.url_path}
              onChange={(e) => setForm((f) => ({ ...f, url_path: e.target.value }))}
              placeholder="/webhooks/paymob"
            />
          </Field>
          <Field label={t("integ.webhookSecret")}>
            <Input
              value={form.secret}
              onChange={(e) => setForm((f) => ({ ...f, secret: e.target.value }))}
              placeholder="whsec_..."
            />
          </Field>
          <Field label={t("integ.webhookDescription")}>
            <Input
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            />
          </Field>
          <Field label={t("integ.webhookEvents")} hint="payment.succeeded, payment.failed">
            <Input
              value={form.events}
              onChange={(e) => setForm((f) => ({ ...f, events: e.target.value }))}
              placeholder="payment.succeeded, payment.failed"
            />
          </Field>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.is_active}
              onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))}
              className="w-4 h-4 rounded border-secondary-300 text-primary-600 focus:ring-primary-500"
            />
            <span className="text-sm text-secondary-700">{t("integ.webhookActive")}</span>
          </label>
        </div>
      </Modal>

      {/* Payload viewer */}
      <Modal
        open={!!payloadLog}
        title={t("integ.webhookPayload")}
        onClose={() => setPayloadLog(null)}
        size="lg"
      >
        {payloadLog && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <Badge tone={statusTone[payloadLog.status]} dot>{t(statusLabelKey[payloadLog.status])}</Badge>
              <Badge tone="neutral">{payloadLog.provider_key}</Badge>
              {payloadLog.event_type && <Badge tone="accent">{payloadLog.event_type}</Badge>}
            </div>
            {payloadLog.error_message && (
              <div className="rounded-lg bg-error-50 border border-error-200 px-3 py-2 text-sm text-error-700">
                <span className="font-600">{t("integ.webhookError")}: </span>
                {payloadLog.error_message}
              </div>
            )}
            <pre className="rounded-lg bg-secondary-900 text-secondary-100 p-4 text-xs overflow-x-auto font-mono">
              {JSON.stringify(payloadLog.payload ?? {}, null, 2)}
            </pre>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title={t("common.delete")}
        message={`${t("integ.webhooks")}: ${deleteTarget?.provider_key ?? ""}`}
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
