import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, ErrorState, EmptyState } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input, Select } from "@/components/ui/Field";
import { Key, Plus, Trash2, RotateCw, Copy, Check } from "lucide-react";
import type { DevAPIKeyRow } from "@/lib/types";
import { getAPIKeys, createAPIKey, revokeAPIKey, deleteAPIKey } from "@/lib/services/devPlatformService";

const SCOPES = ["products:read", "products:write", "orders:read", "orders:write", "inventory:read", "inventory:write", "customers:read", "customers:write", "wallet:read", "wallet:write", "payments:read", "shipping:read", "crm:read", "crm:write", "marketing:read", "marketing:write", "erp:read", "erp:write", "ai:read", "bi:read"];

export default function DevAPIKeysPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const { notify } = useToast();
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [keys, setKeys] = useState<DevAPIKeyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ name: "", scopes: [] as string[], expiresInDays: "365" });
  const [saving, setSaving] = useState(false);
  const [newKeyPlaintext, setNewKeyPlaintext] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<DevAPIKeyRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DevAPIKeyRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setKeys(await getAPIKeys());
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  const save = async () => {
    if (!form.name.trim() || !effectiveProfile?.id) { notify("Name is required", "error"); return; }
    setSaving(true);
    const { key, plaintext } = await createAPIKey({
      name: form.name.trim(),
      owner_id: effectiveProfile.id,
      owner_type: "personal",
      scopes: form.scopes,
      expires_at: form.expiresInDays ? new Date(Date.now() + Number(form.expiresInDays) * 86400000).toISOString() : null,
    });
    setSaving(false);
    if (key) {
      notify("API key created", "success");
      setNewKeyPlaintext(plaintext);
      setForm({ name: "", scopes: [] as string[], expiresInDays: "365" });
      void load();
    } else {
      notify("Failed to create key", "error");
    }
  };

  const toggleScope = (scope: string) => {
    setForm((f) => ({ ...f, scopes: f.scopes.includes(scope) ? f.scopes.filter((s) => s !== scope) : [...f.scopes, scope] }));
  };

  const copyKey = () => {
    if (newKeyPlaintext) {
      navigator.clipboard.writeText(newKeyPlaintext);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const confirmRevoke = async () => {
    if (!revokeTarget) return;
    await revokeAPIKey(revokeTarget.id, "Revoked by admin");
    notify("API key revoked", "success");
    setRevokeTarget(null);
    void load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    await deleteAPIKey(deleteTarget.id);
    notify("API key deleted", "success");
    setDeleteTarget(null);
    void load();
  };

  if (!isAdmin) return <ErrorState message="Access denied" />;

  return (
    <div>
      <PageHeader title="API Keys" description="Personal and organization API keys with scopes, expiration, IP restrictions, and rotation."
        action={<Button size="sm" onClick={() => { setForm({ name: "", scopes: [], expiresInDays: "365" }); setModalOpen(true); }}><Plus className="w-4 h-4" /> New Key</Button>} />

      {loading ? <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton h-20 rounded-xl" />)}</div> :
       keys.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No API keys" message="Create an API key to start using the public REST API." /></div> : (
        <div className="space-y-3">
          {keys.map((k) => (
            <div key={k.id} className="bg-white rounded-xl border border-secondary-200 p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-lg bg-primary-50 flex items-center justify-center shrink-0">
                    <Key className="w-5 h-5 text-primary-600" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-secondary-900 truncate">{k.name}</span>
                      <Badge tone={k.is_active ? "success" : "error"}>{k.is_active ? "Active" : "Revoked"}</Badge>
                      <Badge tone="neutral">{k.owner_type}</Badge>
                    </div>
                    <p className="text-xs text-secondary-400 mt-1 font-mono">{k.key_prefix}••••••••</p>
                    <div className="flex items-center gap-3 mt-2 text-xs text-secondary-400">
                      {k.scopes.length > 0 && <span>{k.scopes.length} scopes</span>}
                      {k.expires_at && <span>Expires: {new Date(k.expires_at).toLocaleDateString()}</span>}
                      {k.last_used_at && <span>Last used: {new Date(k.last_used_at).toLocaleString()}</span>}
                      {k.ip_restrictions.length > 0 && <span>IP restrict: {k.ip_restrictions.length}</span>}
                    </div>
                  </div>
                </div>
                <div className="shrink-0 flex items-center gap-1">
                  {k.is_active && <Button size="sm" variant="outline" onClick={() => setRevokeTarget(k)}><RotateCw className="w-3.5 h-3.5" /> Revoke</Button>}
                  <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(k)}><Trash2 className="w-3.5 h-3.5 text-error-500" /></Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Modal */}
      <Modal open={modalOpen} title="New API Key" onClose={() => setModalOpen(false)} size="md"
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button onClick={save} loading={saving}>Create Key</Button></>}>
        <div className="space-y-4">
          <Field label="Key Name" required><Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="Production Server Key" /></Field>
          <Field label="Expires In (days, 0 = never)"><Input type="number" value={form.expiresInDays} onChange={(e) => setForm((f) => ({ ...f, expiresInDays: e.target.value }))} /></Field>
          <div>
            <p className="text-sm font-medium text-secondary-700 mb-2">Scopes</p>
            <div className="flex flex-wrap gap-2">
              {SCOPES.map((s) => (
                <button key={s} onClick={() => toggleScope(s)} className={`px-2.5 py-1 rounded-lg text-xs font-medium ${form.scopes.includes(s) ? "bg-primary-600 text-white" : "bg-secondary-100 text-secondary-600"}`}>{s}</button>
              ))}
            </div>
          </div>
        </div>
      </Modal>

      {/* New Key Display Modal */}
      <Modal open={!!newKeyPlaintext} title="API Key Created" onClose={() => setNewKeyPlaintext(null)} size="md"
        footer={<Button onClick={() => setNewKeyPlaintext(null)}>Done</Button>}>
        <div className="space-y-3">
          <p className="text-sm text-error-600 font-semibold">Copy your API key now. It will not be shown again.</p>
          <div className="flex items-center gap-2 bg-secondary-50 rounded-lg p-3">
            <code className="text-xs text-secondary-700 flex-1 break-all font-mono">{newKeyPlaintext}</code>
            <Button size="sm" variant="outline" onClick={copyKey}>{copied ? <><Check className="w-3.5 h-3.5" /> Copied</> : <><Copy className="w-3.5 h-3.5" /> Copy</>}</Button>
          </div>
        </div>
      </Modal>

      {/* Revoke Modal */}
      <Modal open={!!revokeTarget} title="Revoke API Key" onClose={() => setRevokeTarget(null)} size="sm"
        footer={<><Button variant="outline" onClick={() => setRevokeTarget(null)}>Cancel</Button><Button variant="danger" onClick={confirmRevoke}>Revoke</Button></>}>
        <p className="text-sm text-secondary-600">Revoke key <span className="font-semibold">{revokeTarget?.name}</span>? This action cannot be undone.</p>
      </Modal>

      {/* Delete Modal */}
      <Modal open={!!deleteTarget} title="Delete API Key" onClose={() => setDeleteTarget(null)} size="sm"
        footer={<><Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button><Button variant="danger" onClick={confirmDelete}>Delete</Button></>}>
        <p className="text-sm text-secondary-600">Permanently delete key <span className="font-semibold">{deleteTarget?.name}</span>?</p>
      </Modal>
    </div>
  );
}
