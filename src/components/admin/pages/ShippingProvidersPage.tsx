import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useCountry } from "@/context/CountryContext";
import type { ShippingProvider } from "@/lib/types";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Input, Field, Select, Toggle } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { PageHeader, EmptyState } from "@/components/ui/states";
import { Plus, Pencil, Trash2, Truck, Key, Eye, EyeOff, Shield } from "lucide-react";

interface ProviderSecrets {
  api_key?: string;
  api_secret?: string;
  webhook_secret?: string;
}

export default function ShippingProvidersPage() {
  const { activeCountry } = useCountry();
  const [providers, setProviders] = useState<ShippingProvider[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ShippingProvider | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [secrets, setSecrets] = useState<ProviderSecrets>({});
  const [showSecrets, setShowSecrets] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (!activeCountry) return;
    setLoading(true);
    supabase
      .from("shipping_providers")
      .select("*")
      .eq("country_id", activeCountry.id)
      .order("display_order")
      .then(({ data }) => {
        setProviders((data as ShippingProvider[]) ?? []);
        setLoading(false);
      });
  }, [activeCountry]);

  if (!activeCountry) return <div><PageHeader title="Shipping Providers" /><div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="Select a country" message="Choose a market to manage shipping providers." /></div></div>;

  const openCreate = () => {
    setEditing(null);
    setForm({ supports_cod: false, is_active: true, display_order: providers.length + 1 });
    setSecrets({});
    setModalOpen(true);
  };

  const openEdit = (p: ShippingProvider) => {
    setEditing(p);
    setForm(p as unknown as Record<string, unknown>);
    setSecrets({});
    setModalOpen(true);
  };

  const save = async () => {
    setSaving(true);
    const payload = {
      country_id: activeCountry.id,
      name: form.name,
      code: form.code || null,
      tracking_url_template: form.tracking_url_template || null,
      supports_cod: form.supports_cod ?? false,
      api_base_url: form.api_base_url || null,
      is_active: form.is_active ?? true,
      display_order: form.display_order ?? 0,
    };
    if (editing) {
      await supabase.from("shipping_providers").update(payload).eq("id", editing.id);
    } else {
      const { data } = await supabase.from("shipping_providers").insert(payload).select().maybeSingle();
      if (data && (secrets.api_key || secrets.api_secret || secrets.webhook_secret)) {
        await supabase.from("shipping_carriers").upsert({
          key: data.code ?? form.code,
          name: data.name,
          is_enabled: true,
          config: {
            api_key: secrets.api_key,
            api_secret: secrets.api_secret,
            webhook_secret: secrets.webhook_secret,
          },
          display_order: data.display_order,
        });
      }
    }
    setSaving(false);
    setModalOpen(false);
    const { data } = await supabase.from("shipping_providers").select("*").eq("country_id", activeCountry.id).order("display_order");
    setProviders((data as ShippingProvider[]) ?? []);
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    setDeleting(true);
    await supabase.from("shipping_providers").delete().eq("id", deleteId);
    const { data } = await supabase.from("shipping_providers").select("*").eq("country_id", activeCountry.id).order("display_order");
    setProviders((data as ShippingProvider[]) ?? []);
    setDeleting(false);
    setDeleteId(null);
  };

  return (
    <div>
      <PageHeader
        title="Shipping Providers"
        description={`${activeCountry.name} — carriers, API credentials, and COD support`}
        action={<Button onClick={openCreate}><Plus className="w-4 h-4" /> Add provider</Button>}
      />

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton h-44 rounded-xl" />)}
        </div>
      ) : providers.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200">
          <EmptyState title="No shipping providers" message={`Add carriers serving ${activeCountry.name}.`} action={<Button onClick={openCreate}><Plus className="w-4 h-4" /> Add provider</Button>} />
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {providers.map((p) => (
            <div key={p.id} className="bg-white rounded-xl border border-secondary-200 p-5 hover:shadow-card transition-all">
              <div className="flex items-start justify-between">
                <div className="w-11 h-11 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center"><Truck className="w-5 h-5" /></div>
                <Badge tone={p.is_active ? "success" : "neutral"} dot>{p.is_active ? "Active" : "Inactive"}</Badge>
              </div>
              <p className="font-700 text-secondary-900 mt-3">{p.name}</p>
              <p className="text-xs text-secondary-400 font-mono mt-0.5">{p.code ?? "—"}</p>
              <div className="flex flex-wrap gap-1.5 mt-3">
                {p.supports_cod && <Badge tone="accent">COD</Badge>}
                {p.tracking_url_template && <Badge tone="neutral">Tracking</Badge>}
                {p.api_base_url && <Badge tone="primary"><Shield className="w-3 h-3" /> API</Badge>}
              </div>
              <div className="flex items-center gap-2 mt-4 pt-4 border-t border-secondary-100">
                <Button size="sm" variant="secondary" onClick={() => openEdit(p)}><Pencil className="w-3.5 h-3.5" /> Edit</Button>
                <div className="flex-1" />
                <button onClick={() => setDeleteId(p.id)} className="p-2 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50"><Trash2 className="w-4 h-4" /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? "Edit provider" : "Add provider"}
        onClose={() => setModalOpen(false)}
        size="lg"
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button onClick={save} loading={saving} disabled={!form.name}>{editing ? "Save changes" : "Create"}</Button></>}
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Name" required>
              <Input value={(form.name as string) ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Bosta" />
            </Field>
            <Field label="Code" hint="Unique identifier for webhooks">
              <Input value={(form.code as string) ?? ""} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="bosta" />
            </Field>
          </div>
          <Field label="Tracking URL template" hint="Use {tracking_number} as placeholder">
            <Input value={(form.tracking_url_template as string) ?? ""} onChange={(e) => setForm({ ...form, tracking_url_template: e.target.value })} placeholder="https://bosta.co/track/{tracking_number}" />
          </Field>
          <Field label="API base URL">
            <Input value={(form.api_base_url as string) ?? ""} onChange={(e) => setForm({ ...form, api_base_url: e.target.value })} placeholder="https://api.bosta.co" />
          </Field>

          {!editing && (
            <div className="border border-secondary-200 rounded-lg p-4 space-y-3">
              <div className="flex items-center gap-2">
                <Key className="w-4 h-4 text-secondary-500" />
                <p className="text-sm font-600 text-secondary-700">API Credentials (encrypted)</p>
              </div>
              <Field label="API Key">
                <Input type={showSecrets.api_key ? "text" : "password"} value={secrets.api_key ?? ""} onChange={(e) => setSecrets({ ...secrets, api_key: e.target.value })} placeholder="pk_live_..." />
              </Field>
              <Field label="API Secret">
                <Input type={showSecrets.api_secret ? "text" : "password"} value={secrets.api_secret ?? ""} onChange={(e) => setSecrets({ ...secrets, api_secret: e.target.value })} placeholder="sk_live_..." />
              </Field>
              <Field label="Webhook Secret" hint="HMAC-SHA256 signature secret for verifying provider webhooks">
                <Input type={showSecrets.webhook_secret ? "text" : "password"} value={secrets.webhook_secret ?? ""} onChange={(e) => setSecrets({ ...secrets, webhook_secret: e.target.value })} placeholder="whsec_..." />
              </Field>
              <div className="flex gap-2">
                <Button size="sm" variant="outline" onClick={() => setShowSecrets({ ...showSecrets, api_key: !showSecrets.api_key })}>
                  {showSecrets.api_key ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />} Toggle visibility
                </Button>
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <Field label="Display order">
              <Input type="number" value={(form.display_order as number) ?? 0} onChange={(e) => setForm({ ...form, display_order: Number(e.target.value) })} />
            </Field>
            <div className="flex items-center justify-between bg-secondary-50 rounded-lg px-4 py-3">
              <p className="text-sm font-600 text-secondary-700">Supports COD</p>
              <Toggle checked={(form.supports_cod as boolean) ?? false} onChange={(v) => setForm({ ...form, supports_cod: v })} />
            </div>
          </div>
          <div className="flex items-center justify-between bg-secondary-50 rounded-lg px-4 py-3">
            <p className="text-sm font-600 text-secondary-700">Active</p>
            <Toggle checked={(form.is_active as boolean) ?? true} onChange={(v) => setForm({ ...form, is_active: v })} />
          </div>
        </div>
      </Modal>

      <ConfirmDialog open={!!deleteId} title="Delete provider?" message="This removes all associated rates and shipments. This cannot be undone." destructive confirmLabel="Delete" loading={deleting} onConfirm={confirmDelete} onCancel={() => setDeleteId(null)} />
    </div>
  );
}
