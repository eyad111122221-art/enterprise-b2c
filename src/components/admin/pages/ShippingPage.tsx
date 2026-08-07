import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useCountry } from "@/context/CountryContext";
import type { ShippingProvider, ShippingRate, Governorate } from "@/lib/types";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Input, Field, Select, Toggle } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { PageHeader, EmptyState, TableSkeleton } from "@/components/ui/states";
import { Plus, Pencil, Trash2, Truck, ChevronRight, ArrowLeft, DollarSign } from "lucide-react";

export default function ShippingPage() {
  const { activeCountry } = useCountry();
  const [providers, setProviders] = useState<ShippingProvider[]>([]);
  const [rates, setRates] = useState<ShippingRate[]>([]);
  const [governorates, setGovernorates] = useState<Governorate[]>([]);
  const [selectedProvider, setSelectedProvider] = useState<ShippingProvider | null>(null);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ShippingProvider | ShippingRate | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [rateMode, setRateMode] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!activeCountry) return;
    setLoading(true);
    Promise.all([
      supabase.from("shipping_providers").select("*").eq("country_id", activeCountry.id).order("display_order"),
      supabase.from("governorates").select("*").eq("country_id", activeCountry.id).order("name"),
    ]).then(([p, g]) => {
      setProviders((p.data as ShippingProvider[]) ?? []);
      setGovernorates((g.data as Governorate[]) ?? []);
      setLoading(false);
    });
  }, [activeCountry]);

  useEffect(() => {
    if (!selectedProvider) {
      setRates([]);
      return;
    }
    supabase
      .from("shipping_rates")
      .select("*, governorate:governorates(*)")
      .eq("shipping_provider_id", selectedProvider.id)
      .order("created_at")
      .then(({ data }) => setRates((data as ShippingRate[]) ?? []));
  }, [selectedProvider]);

  if (!activeCountry) return <div><PageHeader title="Shipping" /><div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="Select a country" message="Choose a market to manage shipping." /></div></div>;

  const openCreateProvider = () => {
    setEditing(null);
    setRateMode(false);
    setForm({ supports_cod: false, is_active: true, display_order: providers.length + 1 });
    setModalOpen(true);
  };
  const openEditProvider = (p: ShippingProvider) => {
    setEditing(p);
    setRateMode(false);
    setForm(p as unknown as Record<string, unknown>);
    setModalOpen(true);
  };
  const openCreateRate = () => {
    setEditing(null);
    setRateMode(true);
    setForm({ base_cost: 0, cost_per_kg: 0, is_active: true });
    setModalOpen(true);
  };
  const openEditRate = (r: ShippingRate) => {
    setEditing(r);
    setRateMode(true);
    setForm(r as unknown as Record<string, unknown>);
    setModalOpen(true);
  };

  const saveProvider = async () => {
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
    if (editing) await supabase.from("shipping_providers").update(payload).eq("id", (editing as ShippingProvider).id);
    else await supabase.from("shipping_providers").insert(payload);
    setSaving(false);
    setModalOpen(false);
    const { data } = await supabase.from("shipping_providers").select("*").eq("country_id", activeCountry.id).order("display_order");
    setProviders((data as ShippingProvider[]) ?? []);
  };

  const saveRate = async () => {
    if (!selectedProvider) return;
    setSaving(true);
    const payload = {
      shipping_provider_id: selectedProvider.id,
      governorate_id: form.governorate_id,
      name: form.name || null,
      base_cost: form.base_cost ?? 0,
      cost_per_kg: form.cost_per_kg ?? 0,
      estimated_days_min: form.estimated_days_min ? Number(form.estimated_days_min) : null,
      estimated_days_max: form.estimated_days_max ? Number(form.estimated_days_max) : null,
      is_active: form.is_active ?? true,
    };
    if (editing) await supabase.from("shipping_rates").update(payload).eq("id", (editing as ShippingRate).id);
    else await supabase.from("shipping_rates").insert(payload);
    setSaving(false);
    setModalOpen(false);
    const { data } = await supabase.from("shipping_rates").select("*, governorate:governorates(*)").eq("shipping_provider_id", selectedProvider.id).order("created_at");
    setRates((data as ShippingRate[]) ?? []);
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    setDeleting(true);
    if (rateMode) {
      await supabase.from("shipping_rates").delete().eq("id", deleteId);
      if (selectedProvider) {
        const { data } = await supabase.from("shipping_rates").select("*, governorate:governorates(*)").eq("shipping_provider_id", selectedProvider.id).order("created_at");
        setRates((data as ShippingRate[]) ?? []);
      }
    } else {
      await supabase.from("shipping_providers").delete().eq("id", deleteId);
      const { data } = await supabase.from("shipping_providers").select("*").eq("country_id", activeCountry.id).order("display_order");
      setProviders((data as ShippingProvider[]) ?? []);
    }
    setDeleting(false);
    setDeleteId(null);
  };

  return (
    <div>
      <PageHeader
        title={selectedProvider ? `Rates · ${selectedProvider.name}` : "Shipping Providers"}
        description={selectedProvider ? `${activeCountry.name} · per-governorate delivery costs` : `${activeCountry.name} — carriers and delivery rates`}
        action={selectedProvider ? (
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setSelectedProvider(null)}><ArrowLeft className="w-4 h-4" /> Back</Button>
            <Button onClick={openCreateRate}><Plus className="w-4 h-4" /> Add rate</Button>
          </div>
        ) : <Button onClick={openCreateProvider}><Plus className="w-4 h-4" /> Add provider</Button>}
      />

      {selectedProvider ? (
        <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
          {rates.length === 0 ? (
            <EmptyState title="No rates" message={`Add delivery rates for ${selectedProvider.name}.`} action={<Button onClick={openCreateRate}><Plus className="w-4 h-4" /> Add rate</Button>} />
          ) : (
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-secondary-200 bg-secondary-50/60 text-left">
                    <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Governorate</th>
                    <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Tier</th>
                    <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Base cost</th>
                    <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Per kg</th>
                    <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Est. days</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {rates.map((r) => (
                    <tr key={r.id} className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50">
                      <td className="px-4 py-3 font-600 text-secondary-900">{r.governorate?.name ?? "—"}</td>
                      <td className="px-4 py-3"><Badge tone="primary">{r.name ?? "Standard"}</Badge></td>
                      <td className="px-4 py-3 font-700 text-secondary-900">{r.base_cost.toFixed(2)}</td>
                      <td className="px-4 py-3 text-secondary-500">{r.cost_per_kg.toFixed(2)}</td>
                      <td className="px-4 py-3 text-secondary-500">{r.estimated_days_min && r.estimated_days_max ? `${r.estimated_days_min}-${r.estimated_days_max}` : "—"}</td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button onClick={() => openEditRate(r)} className="p-1.5 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50"><Pencil className="w-4 h-4" /></button>
                          <button onClick={() => { setRateMode(true); setDeleteId(r.id); }} className="p-1.5 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {loading ? (
            Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton h-40 rounded-xl" />)
          ) : providers.length === 0 ? (
            <div className="sm:col-span-2 lg:col-span-3 bg-white rounded-xl border border-secondary-200">
              <EmptyState title="No shipping providers" message={`Add carriers serving ${activeCountry.name}.`} action={<Button onClick={openCreateProvider}><Plus className="w-4 h-4" /> Add provider</Button>} />
            </div>
          ) : (
            providers.map((p) => (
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
                </div>
                <div className="flex items-center gap-2 mt-4 pt-4 border-t border-secondary-100">
                  <Button size="sm" variant="secondary" onClick={() => setSelectedProvider(p)}><DollarSign className="w-3.5 h-3.5" /> Rates <ChevronRight className="w-3.5 h-3.5" /></Button>
                  <div className="flex-1" />
                  <button onClick={() => openEditProvider(p)} className="p-2 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50"><Pencil className="w-4 h-4" /></button>
                  <button onClick={() => { setRateMode(false); setDeleteId(p.id); }} className="p-2 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50"><Trash2 className="w-4 h-4" /></button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      <Modal
        open={modalOpen}
        title={editing ? (rateMode ? "Edit rate" : "Edit provider") : (rateMode ? "Add rate" : "Add provider")}
        onClose={() => setModalOpen(false)}
        size={rateMode ? "lg" : "md"}
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button onClick={rateMode ? saveRate : saveProvider} loading={saving} disabled={rateMode ? !form.governorate_id : !form.name}>{editing ? "Save changes" : "Create"}</Button></>}
      >
        {rateMode ? (
          <div className="grid grid-cols-2 gap-4">
            <Field label="Governorate" required>
              <Select value={(form.governorate_id as string) ?? ""} onChange={(e) => setForm({ ...form, governorate_id: e.target.value })} placeholder="Select" options={governorates.map((g) => ({ value: g.id, label: g.name }))} />
            </Field>
            <Field label="Tier name">
              <Input value={(form.name as string) ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Standard" />
            </Field>
            <Field label="Base cost" required hint={activeCountry.default_currency?.code}>
              <Input type="number" step="0.01" min={0} value={(form.base_cost as number) ?? 0} onChange={(e) => setForm({ ...form, base_cost: Number(e.target.value) })} />
            </Field>
            <Field label="Cost per kg">
              <Input type="number" step="0.01" min={0} value={(form.cost_per_kg as number) ?? 0} onChange={(e) => setForm({ ...form, cost_per_kg: Number(e.target.value) })} />
            </Field>
            <Field label="Est. days (min)">
              <Input type="number" min={0} value={(form.estimated_days_min as number) ?? ""} onChange={(e) => setForm({ ...form, estimated_days_min: e.target.value })} />
            </Field>
            <Field label="Est. days (max)">
              <Input type="number" min={0} value={(form.estimated_days_max as number) ?? ""} onChange={(e) => setForm({ ...form, estimated_days_max: e.target.value })} />
            </Field>
            <div className="col-span-2 flex items-center justify-between bg-secondary-50 rounded-lg px-4 py-3">
              <p className="text-sm font-600 text-secondary-700">Active</p>
              <Toggle checked={(form.is_active as boolean) ?? true} onChange={(v) => setForm({ ...form, is_active: v })} />
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-4">
            <Field label="Name" required>
              <Input value={(form.name as string) ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Bosta" />
            </Field>
            <Field label="Code">
              <Input value={(form.code as string) ?? ""} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="bosta" />
            </Field>
            <div className="col-span-2">
              <Field label="Tracking URL template" hint="Use {tracking_number} as placeholder">
                <Input value={(form.tracking_url_template as string) ?? ""} onChange={(e) => setForm({ ...form, tracking_url_template: e.target.value })} placeholder="https://bosta.co/track/{tracking_number}" />
              </Field>
            </div>
            <Field label="API base URL">
              <Input value={(form.api_base_url as string) ?? ""} onChange={(e) => setForm({ ...form, api_base_url: e.target.value })} placeholder="https://api.bosta.co" />
            </Field>
            <Field label="Display order">
              <Input type="number" value={(form.display_order as number) ?? 0} onChange={(e) => setForm({ ...form, display_order: Number(e.target.value) })} />
            </Field>
            <div className="flex items-center justify-between bg-secondary-50 rounded-lg px-4 py-3">
              <p className="text-sm font-600 text-secondary-700">Supports COD</p>
              <Toggle checked={(form.supports_cod as boolean) ?? false} onChange={(v) => setForm({ ...form, supports_cod: v })} />
            </div>
            <div className="flex items-center justify-between bg-secondary-50 rounded-lg px-4 py-3">
              <p className="text-sm font-600 text-secondary-700">Active</p>
              <Toggle checked={(form.is_active as boolean) ?? true} onChange={(v) => setForm({ ...form, is_active: v })} />
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog open={!!deleteId} title={rateMode ? "Delete rate?" : "Delete provider?"} message={rateMode ? "This cannot be undone." : "Deleting a provider removes all its rates. This cannot be undone."} destructive confirmLabel="Delete" loading={deleting} onConfirm={confirmDelete} onCancel={() => setDeleteId(null)} />
    </div>
  );
}
