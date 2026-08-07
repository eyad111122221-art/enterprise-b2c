import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, ErrorState, EmptyState } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input, Textarea } from "@/components/ui/Field";
import { Code, Plus, Trash2, Copy, Check, Shield } from "lucide-react";
import type { DevOAuthAppRow, DevOAuthTokenRow } from "@/lib/types";
import { getOAuthApps, createOAuthApp, deleteOAuthApp, getOAuthTokens, revokeOAuthToken } from "@/lib/services/devPlatformService";

export default function DevOAuthAppsPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const { notify } = useToast();
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [apps, setApps] = useState<DevOAuthAppRow[]>([]);
  const [tokens, setTokens] = useState<DevOAuthTokenRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"apps" | "tokens">("apps");
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ name: "", description: "", redirectUris: "", scopes: "products:read orders:read", pkce: false });
  const [saving, setSaving] = useState(false);
  const [newSecret, setNewSecret] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DevOAuthAppRow | null>(null);
  const [revokeToken, setRevokeToken] = useState<DevOAuthTokenRow | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    const [a, t] = await Promise.all([getOAuthApps(), getOAuthTokens()]);
    setApps(a); setTokens(t);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  const save = async () => {
    if (!form.name.trim() || !effectiveProfile?.id) { notify("App name is required", "error"); return; }
    setSaving(true);
    const uris = form.redirectUris.split("\n").map((u) => u.trim()).filter(Boolean);
    const scopes = form.scopes.split(/\s+/).filter(Boolean);
    const { app, clientSecret } = await createOAuthApp({
      name: form.name.trim(), description: form.description.trim() || undefined,
      redirect_uris: uris, scopes, owner_id: effectiveProfile.id, pkce_required: form.pkce,
    });
    setSaving(false);
    if (app) {
      notify("OAuth app created", "success");
      setNewSecret(clientSecret);
      setForm({ name: "", description: "", redirectUris: "", scopes: "products:read orders:read", pkce: false });
      void load();
    } else {
      notify("Failed to create app", "error");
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
    await deleteOAuthApp(deleteTarget.id);
    notify("App deleted", "success");
    setDeleteTarget(null);
    void load();
  };

  const confirmRevokeToken = async () => {
    if (!revokeToken) return;
    await revokeOAuthToken(revokeToken.id);
    notify("Token revoked", "success");
    setRevokeToken(null);
    void load();
  };

  if (!isAdmin) return <ErrorState message="Access denied" />;

  return (
    <div>
      <PageHeader title="OAuth Applications" description="OAuth 2.0 applications with authorization code flow, refresh tokens, and PKCE support."
        action={tab === "apps" ? <Button size="sm" onClick={() => setModalOpen(true)}><Plus className="w-4 h-4" /> New App</Button> : undefined} />

      <div className="flex gap-2 mb-4">
        <button onClick={() => setTab("apps")} className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === "apps" ? "bg-primary-600 text-white" : "bg-white border border-secondary-200 text-secondary-600"}`}>Applications ({apps.length})</button>
        <button onClick={() => setTab("tokens")} className={`px-4 py-2 rounded-lg text-sm font-medium ${tab === "tokens" ? "bg-primary-600 text-white" : "bg-white border border-secondary-200 text-secondary-600"}`}>Access Tokens ({tokens.length})</button>
      </div>

      {loading ? <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton h-24 rounded-xl" />)}</div> : (
        <>
          {tab === "apps" && (apps.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No OAuth applications" message="Register an application to use OAuth 2.0 authentication." /></div> : (
            <div className="space-y-3">
              {apps.map((a) => (
                <div key={a.id} className="bg-white rounded-xl border border-secondary-200 p-5">
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3 min-w-0 flex-1">
                      <div className="w-10 h-10 rounded-lg bg-accent-50 flex items-center justify-center shrink-0">
                        <Code className="w-5 h-5 text-accent-600" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-semibold text-secondary-900 truncate">{a.name}</span>
                          {a.pkce_required && <Badge tone="primary"><Shield className="w-3 h-3" /> PKCE</Badge>}
                          <Badge tone={a.is_active ? "success" : "neutral"}>{a.is_active ? "Active" : "Inactive"}</Badge>
                        </div>
                        <p className="text-xs text-secondary-400 mt-1 font-mono">Client ID: {a.client_id}</p>
                        {a.redirect_uris.length > 0 && <p className="text-xs text-secondary-400 mt-1">{a.redirect_uris.length} redirect URI(s)</p>}
                        {a.scopes.length > 0 && <div className="flex flex-wrap gap-1 mt-2">{a.scopes.slice(0, 5).map((s) => <Badge key={s} tone="neutral">{s}</Badge>)}{a.scopes.length > 5 && <Badge tone="neutral">+{a.scopes.length - 5}</Badge>}</div>}
                      </div>
                    </div>
                    <div className="shrink-0">
                      <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(a)}><Trash2 className="w-3.5 h-3.5 text-error-500" /></Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ))}

          {tab === "tokens" && (tokens.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No access tokens" /></div> : (
            <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-secondary-200 text-left text-xs text-secondary-400 uppercase">
                      <th className="px-4 py-3 font-semibold">Token</th>
                      <th className="px-4 py-3 font-semibold">Scopes</th>
                      <th className="px-4 py-3 font-semibold">Expires</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="px-4 py-3"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {tokens.map((t) => (
                      <tr key={t.id} className="border-b border-secondary-50 last:border-0 hover:bg-secondary-50">
                        <td className="px-4 py-3 font-mono text-secondary-700">{t.token_hash.slice(0, 16)}••••</td>
                        <td className="px-4 py-3 text-secondary-400">{t.scopes.length} scopes</td>
                        <td className="px-4 py-3 text-secondary-400">{new Date(t.expires_at).toLocaleDateString()}</td>
                        <td className="px-4 py-3"><Badge tone={t.is_revoked ? "error" : "success"}>{t.is_revoked ? "Revoked" : "Active"}</Badge></td>
                        <td className="px-4 py-3">{!t.is_revoked && <Button size="sm" variant="ghost" onClick={() => setRevokeToken(t)}>Revoke</Button>}</td>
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
      <Modal open={modalOpen} title="New OAuth Application" onClose={() => setModalOpen(false)} size="md"
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button onClick={save} loading={saving}>Create</Button></>}>
        <div className="space-y-4">
          <Field label="Application Name" required><Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="My Store App" /></Field>
          <Field label="Description"><Input value={form.description} onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))} /></Field>
          <Field label="Redirect URIs (one per line)"><Textarea rows={3} value={form.redirectUris} onChange={(e) => setForm((f) => ({ ...f, redirectUris: e.target.value }))} placeholder="https://example.com/callback" /></Field>
          <Field label="Scopes (space-separated)"><Input value={form.scopes} onChange={(e) => setForm((f) => ({ ...f, scopes: e.target.value }))} /></Field>
          <label className="flex items-center gap-2 text-sm text-secondary-700">
            <input type="checkbox" checked={form.pkce} onChange={(e) => setForm((f) => ({ ...f, pkce: e.target.checked }))} className="rounded border-secondary-300" />
            Require PKCE
          </label>
        </div>
      </Modal>

      {/* Secret Display */}
      <Modal open={!!newSecret} title="Client Secret Created" onClose={() => setNewSecret(null)} size="md"
        footer={<Button onClick={() => setNewSecret(null)}>Done</Button>}>
        <div className="space-y-3">
          <p className="text-sm text-error-600 font-semibold">Copy your client secret now. It will not be shown again.</p>
          <div className="flex items-center gap-2 bg-secondary-50 rounded-lg p-3">
            <code className="text-xs text-secondary-700 flex-1 break-all font-mono">{newSecret}</code>
            <Button size="sm" variant="outline" onClick={copySecret}>{copied ? <><Check className="w-3.5 h-3.5" /> Copied</> : <><Copy className="w-3.5 h-3.5" /> Copy</>}</Button>
          </div>
        </div>
      </Modal>

      {/* Delete Modal */}
      <Modal open={!!deleteTarget} title="Delete OAuth App" onClose={() => setDeleteTarget(null)} size="sm"
        footer={<><Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button><Button variant="danger" onClick={confirmDelete}>Delete</Button></>}>
        <p className="text-sm text-secondary-600">Delete app <span className="font-semibold">{deleteTarget?.name}</span> and all its tokens?</p>
      </Modal>

      {/* Revoke Token Modal */}
      <Modal open={!!revokeToken} title="Revoke Token" onClose={() => setRevokeToken(null)} size="sm"
        footer={<><Button variant="outline" onClick={() => setRevokeToken(null)}>Cancel</Button><Button variant="danger" onClick={confirmRevokeToken}>Revoke</Button></>}>
        <p className="text-sm text-secondary-600">Revoke this access token? The application will lose access immediately.</p>
      </Modal>
    </div>
  );
}
