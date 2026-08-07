import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input, Textarea, Select, Toggle } from "@/components/ui/Field";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import type { AIPromptRow, AIFeature } from "@/lib/types";
import { Plus, Pencil, Trash2, MessageSquareText } from "lucide-react";

const FEATURES: AIFeature[] = [
  "assistant", "product_search", "recommendations", "order_assistant",
  "customer_support", "merchant_assistant", "factory_assistant",
  "dropshipper_assistant", "admin_assistant", "super_admin_assistant",
];

interface FormState {
  feature: AIFeature;
  role_scope: string;
  language: "en" | "ar";
  system_prompt: string;
  variables: string;
  is_active: boolean;
}

const emptyForm: FormState = {
  feature: "assistant",
  role_scope: "all",
  language: "en",
  system_prompt: "",
  variables: "",
  is_active: true,
};

export default function AIPromptsPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const { notify } = useToast();
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [prompts, setPrompts] = useState<AIPromptRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AIPromptRow | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<AIPromptRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [filterFeature, setFilterFeature] = useState<string>("all");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const { data, error: err } = await supabase.from("ai_prompts").select("*").order("feature", { ascending: true }).order("language", { ascending: true });
    if (err) setError(err.message);
    else setPrompts((data as AIPromptRow[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  const openAdd = () => { setEditing(null); setForm(emptyForm); setModalOpen(true); };

  const openEdit = (p: AIPromptRow) => {
    setEditing(p);
    setForm({
      feature: p.feature,
      role_scope: p.role_scope,
      language: p.language as "en" | "ar",
      system_prompt: p.system_prompt,
      variables: p.variables.join(", "),
      is_active: p.is_active,
    });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.system_prompt.trim()) { notify("System prompt is required", "error"); return; }
    setSaving(true);
    const payload = {
      feature: form.feature,
      role_scope: form.role_scope,
      language: form.language,
      system_prompt: form.system_prompt,
      variables: form.variables.split(",").map((v) => v.trim()).filter(Boolean),
      is_active: form.is_active,
    };
    let res;
    if (editing) {
      res = await supabase.from("ai_prompts").update(payload).eq("id", editing.id).select().maybeSingle();
    } else {
      res = await supabase.from("ai_prompts").insert(payload).select().maybeSingle();
    }
    setSaving(false);
    if (res.error) { notify(res.error.message, "error"); return; }
    notify("Prompt saved", "success");
    setModalOpen(false);
    void load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const { error: err } = await supabase.from("ai_prompts").delete().eq("id", deleteTarget.id);
    setDeleting(false);
    if (err) { notify(err.message, "error"); return; }
    notify("Prompt deleted", "success");
    setDeleteTarget(null);
    void load();
  };

  const filtered = filterFeature === "all" ? prompts : prompts.filter((p) => p.feature === filterFeature);

  if (!isAdmin) return <ErrorState message="Access denied" />;
  if (error) return <ErrorState message={error} />;

  return (
    <div>
      <PageHeader
        title="Prompt Management"
        description="Manage role-based system prompts for each AI feature."
        action={<Button onClick={openAdd} size="sm"><Plus className="w-4 h-4" /> Add Prompt</Button>}
      />

      <div className="mb-4">
        <Select value={filterFeature} onChange={(e) => setFilterFeature(e.target.value)} className="max-w-xs"
          options={[{ value: "all", label: "All Features" }, ...FEATURES.map((f) => ({ value: f, label: f.replace(/_/g, " ") }))]} />
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-secondary-200 p-4"><TableSkeleton rows={5} cols={3} /></div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No prompts found" /></div>
      ) : (
        <div className="space-y-3">
          {filtered.map((p) => (
            <div key={p.id} className="bg-white rounded-xl border border-secondary-200 p-5">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="w-10 h-10 rounded-lg bg-accent-50 flex items-center justify-center shrink-0">
                    <MessageSquareText className="w-5 h-5 text-accent-600" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-mono text-sm font-semibold text-secondary-800">{p.feature.replace(/_/g, " ")}</span>
                      <Badge tone="neutral">{p.role_scope}</Badge>
                      <Badge tone={p.language === "ar" ? "accent" : "neutral"}>{p.language === "ar" ? "Arabic" : "English"}</Badge>
                      <Badge tone={p.is_active ? "success" : "neutral"} dot>{p.is_active ? "Active" : "Inactive"}</Badge>
                    </div>
                    <p className="text-sm text-secondary-500 mt-1.5 line-clamp-2">{p.system_prompt}</p>
                    {p.variables.length > 0 && (
                      <div className="flex gap-1 mt-2 flex-wrap">
                        {p.variables.map((v) => <Badge key={v} tone="neutral">{`{${v}}`}</Badge>)}
                      </div>
                    )}
                  </div>
                </div>
                <div className="shrink-0 flex items-center gap-1">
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
        title={editing ? "Edit Prompt" : "Add Prompt"}
        onClose={() => setModalOpen(false)}
        size="lg"
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button onClick={save} loading={saving}>Save</Button></>}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Feature" required>
              <Select value={form.feature} onChange={(e) => setForm((f) => ({ ...f, feature: e.target.value as AIFeature }))}
                options={FEATURES.map((f) => ({ value: f, label: f.replace(/_/g, " ") }))} />
            </Field>
            <Field label="Role Scope">
              <Select value={form.role_scope} onChange={(e) => setForm((f) => ({ ...f, role_scope: e.target.value }))}
                options={[{ value: "all", label: "All Roles" }, { value: "customer", label: "Customer" }, { value: "merchant", label: "Merchant" }, { value: "factory", label: "Factory" }, { value: "dropshipper", label: "Dropshipper" }, { value: "admin", label: "Admin" }, { value: "super_admin", label: "Super Admin" }]} />
            </Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Language" required>
              <Select value={form.language} onChange={(e) => setForm((f) => ({ ...f, language: e.target.value as "en" | "ar" }))}
                options={[{ value: "en", label: "English" }, { value: "ar", label: "Arabic" }]} />
            </Field>
            <Field label="Variables" hint="Comma-separated, e.g. orderId, status">
              <Input value={form.variables} onChange={(e) => setForm((f) => ({ ...f, variables: e.target.value }))} />
            </Field>
          </div>
          <Field label="System Prompt" required>
            <Textarea rows={6} value={form.system_prompt} onChange={(e) => setForm((f) => ({ ...f, system_prompt: e.target.value }))} />
          </Field>
          <div className="flex items-center gap-2">
            <Toggle checked={form.is_active} onChange={(c) => setForm((f) => ({ ...f, is_active: c }))} />
            <span className="text-sm text-secondary-700">Active</span>
          </div>
        </div>
      </Modal>

      <Modal
        open={!!deleteTarget}
        title="Delete Prompt"
        onClose={() => setDeleteTarget(null)}
        size="sm"
        footer={<><Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button><Button variant="danger" onClick={confirmDelete} loading={deleting}>Delete</Button></>}
      >
        <p className="text-sm text-secondary-600">Delete this prompt for <span className="font-semibold">{deleteTarget?.feature.replace(/_/g, " ")}</span>?</p>
      </Modal>
    </div>
  );
}
