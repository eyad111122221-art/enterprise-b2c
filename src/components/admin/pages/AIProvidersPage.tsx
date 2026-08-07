import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input, Select, Toggle } from "@/components/ui/Field";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import type { AIProviderRow, AIProviderType } from "@/lib/types";
import { Plus, Pencil, Trash2, Bot } from "lucide-react";

interface FormState {
  provider_type: AIProviderType;
  display_name: string;
  model: string;
  priority: number;
  is_active: boolean;
  temperature: number;
  max_tokens: number;
}

const emptyForm: FormState = {
  provider_type: "mock",
  display_name: "",
  model: "gpt-4o-mini",
  priority: 10,
  is_active: false,
  temperature: 0.7,
  max_tokens: 2048,
};

export default function AIProvidersPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const { notify } = useToast();
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [providers, setProviders] = useState<AIProviderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AIProviderRow | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AIProviderRow | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase.from("ai_providers").select("*").order("priority", { ascending: true });
    if (err) setError(err.message);
    else setProviders((data as AIProviderRow[]) ?? []);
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

  const openEdit = (p: AIProviderRow) => {
    setEditing(p);
    setForm({
      provider_type: p.provider_type,
      display_name: p.display_name,
      model: p.model,
      priority: p.priority,
      is_active: p.is_active,
      temperature: p.config.temperature,
      max_tokens: p.config.max_tokens,
    });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.display_name.trim()) {
      notify("Display name is required", "error");
      return;
    }
    setSaving(true);
    const payload = {
      provider_type: form.provider_type,
      display_name: form.display_name.trim(),
      model: form.model.trim(),
      priority: form.priority,
      is_active: form.is_active,
      config: { temperature: form.temperature, max_tokens: form.max_tokens, top_p: 1 },
    };
    let res;
    if (editing) {
      res = await supabase.from("ai_providers").update(payload).eq("id", editing.id).select().maybeSingle();
    } else {
      res = await supabase.from("ai_providers").insert(payload).select().maybeSingle();
    }
    setSaving(false);
    if (res.error) {
      notify(res.error.message, "error");
      return;
    }
    if (form.is_active) {
      await supabase.from("ai_providers").update({ is_active: false }).neq("id", res.data?.id ?? editing?.id ?? "");
    }
    notify("Provider saved", "success");
    setModalOpen(false);
    void load();
  };

  const toggleActive = async (p: AIProviderRow) => {
    if (!p.is_active) {
      await supabase.from("ai_providers").update({ is_active: false }).neq("id", p.id);
    }
    const { error: err } = await supabase.from("ai_providers").update({ is_active: !p.is_active }).eq("id", p.id);
    if (err) { notify(err.message, "error"); return; }
    notify("Provider updated", "success");
    void load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const { error: err } = await supabase.from("ai_providers").delete().eq("id", deleteTarget.id);
    setDeleting(false);
    if (err) { notify(err.message, "error"); return; }
    notify("Provider deleted", "success");
    setDeleteTarget(null);
    void load();
  };

  if (!isAdmin) return <ErrorState message="Access denied" />;
  if (error) return <ErrorState message={error} />;

  return (
    <div>
      <PageHeader
        title="AI Providers"
        description="Manage AI provider configurations. API keys are stored server-side only."
        action={<Button onClick={openAdd} size="sm"><Plus className="w-4 h-4" /> Add Provider</Button>}
      />

      {loading ? (
        <div className="bg-white rounded-xl border border-secondary-200 p-4">
          <TableSkeleton rows={3} cols={4} />
        </div>
      ) : providers.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200">
          <EmptyState title="No providers configured" message="Add an AI provider to get started." />
        </div>
      ) : (
        <div className="space-y-3">
          {providers.map((p) => (
            <div key={p.id} className="bg-white rounded-xl border border-secondary-200 p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-lg bg-primary-50 flex items-center justify-center shrink-0">
                    <Bot className="w-5 h-5 text-primary-600" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-secondary-900">{p.display_name}</span>
                      <Badge tone="accent">{p.provider_type}</Badge>
                      <Badge tone={p.is_active ? "success" : "neutral"} dot>{p.is_active ? "Active" : "Inactive"}</Badge>
                    </div>
                    <p className="text-sm text-secondary-400 mt-0.5">Model: {p.model} · Priority: {p.priority}</p>
                    <p className="text-xs text-secondary-400 mt-1">
                      Temperature: {p.config.temperature} · Max tokens: {p.config.max_tokens}
                    </p>
                  </div>
                </div>
                <div className="shrink-0 flex items-center gap-1">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={p.is_active}
                    onClick={() => toggleActive(p)}
                    className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${p.is_active ? "bg-success-600" : "bg-secondary-300"}`}
                  >
                    <span className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${p.is_active ? "translate-x-6" : "translate-x-1"}`} />
                  </button>
                  <Button variant="ghost" size="sm" onClick={() => openEdit(p)}><Pencil className="w-3.5 h-3.5" /></Button>
                  <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(p)}><Trash2 className="w-3.5 h-3.5 text-error-500" /></Button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? "Edit Provider" : "Add Provider"}
        onClose={() => setModalOpen(false)}
        size="md"
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button onClick={save} loading={saving}>Save</Button></>}
      >
        <div className="space-y-4">
          <Field label="Provider Type" required>
            <Select value={form.provider_type} onChange={(e) => setForm((f) => ({ ...f, provider_type: e.target.value as AIProviderType }))}
              options={[{ value: "mock", label: "Mock (Development)" }, { value: "openai", label: "OpenAI" }, { value: "gemini", label: "Google Gemini" }]} />
          </Field>
          <Field label="Display Name" required>
            <Input value={form.display_name} onChange={(e) => setForm((f) => ({ ...f, display_name: e.target.value }))} />
          </Field>
          <Field label="Model" required>
            <Input value={form.model} onChange={(e) => setForm((f) => ({ ...f, model: e.target.value }))} placeholder="gpt-4o-mini" />
          </Field>
          <Field label="Priority" hint="Lower number = higher priority">
            <Input type="number" value={form.priority} onChange={(e) => setForm((f) => ({ ...f, priority: Number(e.target.value) }))} />
          </Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Temperature">
              <Input type="number" step="0.1" min="0" max="2" value={form.temperature} onChange={(e) => setForm((f) => ({ ...f, temperature: Number(e.target.value) }))} />
            </Field>
            <Field label="Max Tokens">
              <Input type="number" value={form.max_tokens} onChange={(e) => setForm((f) => ({ ...f, max_tokens: Number(e.target.value) }))} />
            </Field>
          </div>
          <div className="flex items-center gap-2">
            <Toggle checked={form.is_active} onChange={(c) => setForm((f) => ({ ...f, is_active: c }))} />
            <span className="text-sm text-secondary-700">Set as active provider</span>
          </div>
          {form.provider_type !== "mock" && (
            <p className="text-xs text-warning-600 bg-warning-50 rounded-lg p-3">
              API keys are stored securely as edge function secrets — never in the database. Configure them in your Supabase project settings.
            </p>
          )}
        </div>
      </Modal>

      <Modal
        open={!!deleteTarget}
        title="Delete Provider"
        onClose={() => setDeleteTarget(null)}
        size="sm"
        footer={<><Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button><Button variant="danger" onClick={confirmDelete} loading={deleting}>Delete</Button></>}
      >
        <p className="text-sm text-secondary-600">Delete <span className="font-semibold">{deleteTarget?.display_name}</span>?</p>
      </Modal>
    </div>
  );
}
