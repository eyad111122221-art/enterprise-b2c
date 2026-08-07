import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, ErrorState, EmptyState } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { Webhook, Plus, Trash2, RotateCw, Copy, Check, Activity } from "lucide-react";
import type { DevWebhookEndpointRow, DevWebhookDeliveryRow, WebhookDeliveryStatus } from "@/lib/types";
import { getWebhookEndpoints, createWebhookEndpoint, deleteWebhookEndpoint, getWebhookDeliveries, replayWebhookDelivery } from "@/lib/services/devPlatformService";

const EVENT_TYPES = ["order.created", "order.updated", "order.cancelled", "product.created", "product.updated", "inventory.updated", "customer.created", "customer.updated", "payment.succeeded", "payment.failed", "shipment.created", "shipment.delivered", "refund.created", "wallet.transaction", "review.posted"];

const STATUS_TONE: Record<WebhookDeliveryStatus, "neutral" | "success" | "error" | "warning" | "primary"> = {
  pending: "neutral", delivered: "success", failed: "error", retrying: "warning", replayed: "primary",
};

export default function DevWebhooksPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const { notify } = useToast();
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [endpoints, setEndpoints] = useState<DevWebhookEndpointRow[]>([]);
  const [deliveries, setDeliveries] = useState<DevWebhookDeliveryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"endpoints" | "deliveries">("endpoints");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ name: "", url: "", eventTypes: [] as string[] });
  const [saving, setSaving] = useState(false);
  const [newSecret, setNewSecret] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DevWebhookEndpointRow | null>(null);
  const [replayTarget, setReplayTarget] = useState<DevWebhookDeliveryRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [e, d] = await Promise.all([getWebhookEndpoints(), getWebhookDeliveries()]);
    setEndpoints(e); setDeliveries(d);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  const toggleEvent = (ev: string) => {
    setForm((f) => ({ ...f, eventTypes: f.eventTypes.includes(ev) ? f.eventTypes.filter((e) => e !== ev) : [...f.eventTypes, ev] }));
  };

  const save = async () => {
    if (!form.name.trim() || !form.url.trim() || !effectiveProfile?.id) { notify("Name and URL are required", "error"); return; }
    setSaving(true);
    const ep = await createWebhookEndpoint({ name: form.name.trim(), url: form.url.trim(), owner_id: effectiveProfile.id, event_types: form.eventTypes });
    setSaving(false);
    if (ep) {
      notify("Webhook endpoint created", "success");
      setNewSecret(ep.signing_secret);
      setForm({ name: "", url: "", eventTypes: [] });
      void load();
    } else {
      notify("Failed to create endpoint", "error");
    }
  };

  const copySecret = () => {
    if (newSecret) {
      navigator.clipboard.writeText(newSecret);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await deleteWebhookEndpoint(deleteTarget.id);
    notify("Endpoint deleted", "success");
    setDeleteTarget(null);
    void load();
  };

  const confirmReplay = async () => {
    if (!replayTarget) return;
    await replayWebhookDelivery(replayTarget.id);
    notify("Delivery replayed", "success");
    setReplayTarget(null);
    void load();
  };

  if (!isAdmin) return <ErrorState message="Access denied" />;

  return (
    <div>
      <PageHeader title="Webhooks" description="Endpoint management, event filtering, signing secrets, retry policies, delivery history, and replay."
        action={tab === "endpoints" ? <Button size="sm" onClick={() => setModalOpen(true)}><Plus className="w-4 h-4" /> New Endpoint</Button> : undefined} />

      <div className="flex gap-2 mb-4">
        <button onClick={() => setTab("endpoints")} className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === "endpoints" ? "bg-primary-600 text-white" : "bg-white border border-secondary-200 text-secondary-600"}`}>Endpoints ({endpoints.length})</button>
        <button onClick={() => setTab("deliveries")} className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === "deliveries" ? "bg-primary-600 text-white" : "bg-white border border-secondary-200 text-secondary-600"}`}>Deliveries ({deliveries.length})</button>
      </div>

      {loading ? <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton h-20 rounded-xl" />)}</div> : (
        <>
          {tab === "endpoints" && (endpoints.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No webhook endpoints" message="Create a webhook endpoint to receive event notifications." /></div> : (
            <div className="space-y-3">
              {endpoints.map((ep) => (
                <div key={ep.id} className="bg-white rounded-xl border border-secondary-200 p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className="w-10 h-10 rounded-lg bg-warning-50 flex items-center justify-center shrink-0">
                        <Webhook className="w-5 h-5 text-warning-600" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-secondary-900 truncate">{ep.name}</span>
                          <Badge tone={ep.is_active ? "success" : "neutral"}>{ep.is_active ? "Active" : "Inactive"}</Badge>
                        </div>
                        <p className="text-xs text-secondary-400 mt-1 truncate font-mono">{ep.url}</p>
                        <p className="text-xs text-secondary-300 mt-1">Secret: {ep.signing_secret.slice(0, 10)}••••</p>
                        {ep.event_types.length > 0 && <div className="flex flex-wrap gap-1 mt-2">{ep.event_types.slice(0, 4).map((e) => <Badge key={e} tone="neutral">{e}</Badge>)}{ep.event_types.length > 4 && <Badge tone="neutral">+{ep.event_types.length - 4}</Badge>}</div>}
                        {ep.last_triggered_at && <p className="text-xs text-secondary-300 mt-2">Last triggered: {new Date(ep.last_triggered_at).toLocaleString()}</p>}
                      </div>
                    </div>
                    <div className="shrink-0">
                      <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(ep)}><Trash2 className="w-3.5 h-3.5 text-error-500" /></Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ))}

          {tab === "deliveries" && (deliveries.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No deliveries" /></div> : (
            <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-secondary-200 text-left text-xs text-secondary-400 uppercase">
                      <th className="px-4 py-3 font-semibold">Event</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3 font-semibold">Response</th>
                      <th className="px-4 py-3 font-semibold">Attempt</th>
                      <th className="px-4 py-3 font-semibold">Latency</th>
                      <th className="px-4 py-3 font-semibold">Date</th>
                      <th className="px-4 py-3"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {deliveries.slice(0, 50).map((d) => (
                      <tr key={d.id} className="border-b border-secondary-50 last:border-0 hover:bg-secondary-50">
                        <td className="px-4 py-3 font-medium text-secondary-700"><code className="text-xs">{d.event_type}</code></td>
                        <td className="px-4 py-3"><Badge tone={STATUS_TONE[d.status]}>{d.status}</Badge></td>
                        <td className="px-4 py-3 text-secondary-400">{d.response_status ?? "—"}</td>
                        <td className="px-4 py-3 text-secondary-400">{d.attempt}</td>
                        <td className="px-4 py-3 text-secondary-400">{d.latency_ms ? `${d.latency_ms}ms` : "—"}</td>
                        <td className="px-4 py-3 text-secondary-400">{new Date(d.created_at).toLocaleString()}</td>
                        <td className="px-4 py-3"><Button size="sm" variant="ghost" onClick={() => setReplayTarget(d)}><RotateCw className="w-3.5 h-3.5" /> Replay</Button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </>
      )}

      {/* Create Modal */}
      <Modal open={modalOpen} title="New Webhook Endpoint" onClose={() => setModalOpen(false)} size="md"
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button onClick={save} loading={saving}>Create</Button></>}>
        <div className="space-y-4">
          <Field label="Name" required><Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="Order Notifications" /></Field>
          <Field label="URL" required><Input value={form.url} onChange={(e) => setForm((f) => ({ ...f, url: e.target.value }))} placeholder="https://example.com/webhooks" /></Field>
          <div>
            <p className="text-sm font-medium text-secondary-700 mb-2">Event Types</p>
            <div className="flex flex-wrap gap-2 max-h-48 overflow-y-auto">
              {EVENT_TYPES.map((ev) => (
                <button key={ev} onClick={() => toggleEvent(ev)} className={`px-2.5 py-1 rounded-lg text-xs font-medium ${form.eventTypes.includes(ev) ? "bg-primary-600 text-white" : "bg-secondary-100 text-secondary-600"}`}>{ev}</button>
              ))}
            </div>
          </div>
        </div>
      </Modal>

      {/* Secret Display */}
      <Modal open={!!newSecret} title="Signing Secret Created" onClose={() => setNewSecret(null)} size="md"
        footer={<Button onClick={() => setNewSecret(null)}>Done</Button>}>
        <div className="space-y-3">
          <p className="text-sm text-error-600 font-semibold">Copy your signing secret now. Use it to verify webhook deliveries.</p>
          <div className="flex items-center gap-2 bg-secondary-50 rounded-lg p-3">
            <code className="text-xs text-secondary-700 flex-1 break-all font-mono">{newSecret}</code>
            <Button size="sm" variant="outline" onClick={copySecret}>{copied ? <><Check className="w-3.5 h-3.5" /> Copied</> : <><Copy className="w-3.5 h-3.5" /> Copy</>}</Button>
          </div>
        </div>
      </Modal>

      {/* Delete Modal */}
      <Modal open={!!deleteTarget} title="Delete Endpoint" onClose={() => setDeleteTarget(null)} size="sm"
        footer={<><Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button><Button variant="danger" onClick={confirmDelete}>Delete</Button></>}>
        <p className="text-sm text-secondary-600">Delete webhook endpoint <span className="font-semibold">{deleteTarget?.name}</span>?</p>
      </Modal>

      {/* Replay Modal */}
      <Modal open={!!replayTarget} title="Replay Delivery" onClose={() => setReplayTarget(null)} size="sm"
        footer={<><Button variant="outline" onClick={() => setReplayTarget(null)}>Cancel</Button><Button onClick={confirmReplay}>Replay</Button></>}>
        <p className="text-sm text-secondary-600">Replay delivery for event <code className="font-mono text-xs">{replayTarget?.event_type}</code>?</p>
      </Modal>
    </div>
  );
}
