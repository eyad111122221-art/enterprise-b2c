import { useEffect, useState } from "react";
import { useCountry } from "@/context/CountryContext";
import type { ShippingZone, ShippingRateRule, ShippingRuleType, Governorate, ShippingProvider } from "@/lib/types";
import {
  fetchShippingZones, createShippingZone, updateShippingZone, deleteShippingZone,
  fetchShippingRateRules, createShippingRateRule, updateShippingRateRule, deleteShippingRateRule,
} from "@/lib/services/shippingLogisticsService";
import { supabase } from "@/lib/supabase";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Input, Field, Select, Toggle } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { PageHeader, EmptyState } from "@/components/ui/states";
import { Plus, Pencil, Trash2, MapPin, Layers, DollarSign, ChevronRight, ArrowLeft } from "lucide-react";
import { formatCurrency } from "@/lib/orderUtils";

export default function ShippingRatesPage() {
  const { activeCountry } = useCountry();
  const [zones, setZones] = useState<ShippingZone[]>([]);
  const [rules, setRules] = useState<ShippingRateRule[]>([]);
  const [governorates, setGovernorates] = useState<Governorate[]>([]);
  const [providers, setProviders] = useState<ShippingProvider[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedZone, setSelectedZone] = useState<ShippingZone | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ShippingZone | ShippingRateRule | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [ruleMode, setRuleMode] = useState(false);

  useEffect(() => {
    if (!activeCountry) return;
    setLoading(true);
    Promise.all([
      fetchShippingZones(activeCountry.id),
      supabase.from("governorates").select("*").eq("country_id", activeCountry.id).order("name"),
      supabase.from("shipping_providers").select("*").eq("country_id", activeCountry.id).order("name"),
    ]).then(async ([z, g, p]) => {
      setZones(z);
      setGovernorates((g.data as Governorate[]) ?? []);
      setProviders((p.data as ShippingProvider[]) ?? []);
      setLoading(false);
    });
  }, [activeCountry]);

  useEffect(() => {
    fetchShippingRateRules().then(setRules).catch(() => setRules([]));
  }, []);

  if (!activeCountry) return <div><PageHeader title="Shipping Rates" /><div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="Select a country" message="Choose a market to manage shipping rates." /></div></div>;

  const zoneRules = selectedZone ? rules.filter((r) => r.shipping_zone_id === selectedZone.id) : rules;

  const openCreateZone = () => { setEditing(null); setRuleMode(false); setForm({ is_active: true, governorate_ids: [] }); setModalOpen(true); };
  const openEditZone = (z: ShippingZone) => { setEditing(z); setRuleMode(false); setForm(z as unknown as Record<string, unknown>); setModalOpen(true); };
  const openCreateRule = () => { setEditing(null); setRuleMode(true); setForm({ rule_type: "flat", is_active: true, priority: 0, base_cost: 0, cost_per_unit: 0, cod_fee: 0, min_value: 0 }); setModalOpen(true); };
  const openEditRule = (r: ShippingRateRule) => { setEditing(r); setRuleMode(true); setForm(r as unknown as Record<string, unknown>); setModalOpen(true); };

  const saveZone = async () => {
    setSaving(true);
    const payload = { name: form.name as string, name_ar: (form.name_ar as string) || null, country_id: activeCountry.id, governorate_ids: (form.governorate_ids as string[]) ?? [], is_active: (form.is_active as boolean) ?? true };
    if (editing) { await updateShippingZone((editing as ShippingZone).id, payload); }
    else { await createShippingZone(payload as { name: string; country_id: string; governorate_ids: string[] }); }
    setSaving(false); setModalOpen(false);
    setZones(await fetchShippingZones(activeCountry.id));
  };

  const saveRule = async () => {
    setSaving(true);
    const payload = {
      name: form.name as string, shipping_provider_id: (form.shipping_provider_id as string) || null,
      shipping_zone_id: selectedZone?.id ?? (form.shipping_zone_id as string) ?? null,
      governorate_id: (form.governorate_id as string) || null,
      rule_type: (form.rule_type as ShippingRuleType) ?? "flat", min_value: (form.min_value as number) ?? 0, max_value: (form.max_value as number) || null,
      base_cost: (form.base_cost as number) ?? 0, cost_per_unit: (form.cost_per_unit as number) ?? 0, cod_fee: (form.cod_fee as number) ?? 0,
      is_active: (form.is_active as boolean) ?? true, priority: (form.priority as number) ?? 0,
    };
    if (editing) { await updateShippingRateRule((editing as ShippingRateRule).id, payload); }
    else { await createShippingRateRule(payload); }
    setSaving(false); setModalOpen(false);
    setRules(await fetchShippingRateRules());
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    setDeleting(true);
    if (ruleMode) { await deleteShippingRateRule(deleteId); setRules(await fetchShippingRateRules()); }
    else { await deleteShippingZone(deleteId); setZones(await fetchShippingZones(activeCountry.id)); }
    setDeleting(false); setDeleteId(null);
  };

  const toggleGov = (id: string) => {
    const current = new Set((form.governorate_ids as string[]) ?? []);
    current.has(id) ? current.delete(id) : current.add(id);
    setForm({ ...form, governorate_ids: Array.from(current) });
  };

  return (
    <div>
      <PageHeader
        title={selectedZone ? `Rate Rules · ${selectedZone.name}` : "Shipping Zones & Rates"}
        description={selectedZone ? `Dynamic rate rules for ${selectedZone.name}` : `${activeCountry.name} — zones and dynamic shipping rate rules`}
        action={selectedZone ? (
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setSelectedZone(null)}><ArrowLeft className="w-4 h-4" /> Back</Button>
            <Button onClick={openCreateRule}><Plus className="w-4 h-4" /> Add rule</Button>
          </div>
        ) : <Button onClick={openCreateZone}><Plus className="w-4 h-4" /> Add zone</Button>}
      />

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 3 }).map((_, i) => <div key={i} className="skeleton h-40 rounded-xl" />)}
        </div>
      ) : selectedZone ? (
        <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
          {zoneRules.length === 0 ? (
            <EmptyState title="No rate rules" message={`Add rate rules for ${selectedZone.name}.`} action={<Button onClick={openCreateRule}><Plus className="w-4 h-4" /> Add rule</Button>} />
          ) : (
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-secondary-200 bg-secondary-50/60 text-left">
                    <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Rule</th>
                    <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Type</th>
                    <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Base</th>
                    <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Per unit</th>
                    <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">COD fee</th>
                    <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Priority</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {zoneRules.map((r) => (
                    <tr key={r.id} className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50">
                      <td className="px-4 py-3 font-600 text-secondary-900">{r.name}</td>
                      <td className="px-4 py-3"><Badge tone="primary">{r.rule_type}</Badge></td>
                      <td className="px-4 py-3 text-secondary-700">{formatCurrency(r.base_cost)}</td>
                      <td className="px-4 py-3 text-secondary-500">{r.cost_per_unit > 0 ? formatCurrency(r.cost_per_unit) : "—"}</td>
                      <td className="px-4 py-3 text-secondary-500">{r.cod_fee > 0 ? formatCurrency(r.cod_fee) : "—"}</td>
                      <td className="px-4 py-3 text-secondary-500">{r.priority}</td>
                      <td className="px-4 py-3 text-right">
                        <button onClick={() => openEditRule(r)} className="p-1.5 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50"><Pencil className="w-4 h-4" /></button>
                        <button onClick={() => { setRuleMode(true); setDeleteId(r.id); }} className="p-1.5 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50"><Trash2 className="w-4 h-4" /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : zones.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No shipping zones" message={`Create zones for ${activeCountry.name}.`} action={<Button onClick={openCreateZone}><Plus className="w-4 h-4" /> Add zone</Button>} /></div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {zones.map((z) => (
            <div key={z.id} className="bg-white rounded-xl border border-secondary-200 p-5 hover:shadow-card transition-all">
              <div className="flex items-start justify-between">
                <div className="w-11 h-11 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center"><MapPin className="w-5 h-5" /></div>
                <Badge tone={z.is_active ? "success" : "neutral"} dot>{z.is_active ? "Active" : "Inactive"}</Badge>
              </div>
              <p className="font-700 text-secondary-900 mt-3">{z.name}</p>
              {z.name_ar && <p className="text-sm text-secondary-400 mt-0.5">{z.name_ar}</p>}
              <p className="text-xs text-secondary-400 mt-1">{z.governorate_ids.length} governorates</p>
              <div className="flex items-center gap-2 mt-4 pt-4 border-t border-secondary-100">
                <Button size="sm" variant="secondary" onClick={() => setSelectedZone(z)}><DollarSign className="w-3.5 h-3.5" /> Rules <ChevronRight className="w-3.5 h-3.5" /></Button>
                <div className="flex-1" />
                <button onClick={() => openEditZone(z)} className="p-2 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50"><Pencil className="w-4 h-4" /></button>
                <button onClick={() => { setRuleMode(false); setDeleteId(z.id); }} className="p-2 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50"><Trash2 className="w-4 h-4" /></button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} title={editing ? (ruleMode ? "Edit rate rule" : "Edit zone") : (ruleMode ? "Add rate rule" : "Add zone")} onClose={() => setModalOpen(false)} size={ruleMode ? "lg" : "md"}
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button onClick={ruleMode ? saveRule : saveZone} loading={saving} disabled={ruleMode ? !form.name : !form.name}>{editing ? "Save" : "Create"}</Button></>}>
        {ruleMode ? (
          <div className="grid grid-cols-2 gap-4">
            <Field label="Rule name" required><Input value={(form.name as string) ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Standard delivery" /></Field>
            <Field label="Rule type" required>
              <Select value={(form.rule_type as string) ?? "flat"} onChange={(e) => setForm({ ...form, rule_type: e.target.value as ShippingRuleType })}
                options={[{ value: "flat", label: "Flat rate" }, { value: "weight", label: "By weight" }, { value: "quantity", label: "By quantity" }, { value: "order_value", label: "By order value" }, { value: "free", label: "Free shipping" }]} />
            </Field>
            <Field label="Provider"><Select value={(form.shipping_provider_id as string) ?? ""} onChange={(e) => setForm({ ...form, shipping_provider_id: e.target.value })} placeholder="Any provider"
              options={[{ value: "", label: "Any provider" }, ...providers.map((p) => ({ value: p.id, label: p.name }))]} /></Field>
            <Field label="Governorate"><Select value={(form.governorate_id as string) ?? ""} onChange={(e) => setForm({ ...form, governorate_id: e.target.value })} placeholder="Any governorate"
              options={[{ value: "", label: "Any governorate" }, ...governorates.map((g) => ({ value: g.id, label: g.name }))]} /></Field>
            <Field label="Min value"><Input type="number" step="0.01" value={(form.min_value as number) ?? 0} onChange={(e) => setForm({ ...form, min_value: Number(e.target.value) })} /></Field>
            <Field label="Max value"><Input type="number" step="0.01" value={(form.max_value as number) ?? ""} onChange={(e) => setForm({ ...form, max_value: e.target.value ? Number(e.target.value) : null })} /></Field>
            <Field label="Base cost"><Input type="number" step="0.01" value={(form.base_cost as number) ?? 0} onChange={(e) => setForm({ ...form, base_cost: Number(e.target.value) })} /></Field>
            <Field label="Cost per unit" hint="Per kg / per item / per currency"><Input type="number" step="0.01" value={(form.cost_per_unit as number) ?? 0} onChange={(e) => setForm({ ...form, cost_per_unit: Number(e.target.value) })} /></Field>
            <Field label="COD fee"><Input type="number" step="0.01" value={(form.cod_fee as number) ?? 0} onChange={(e) => setForm({ ...form, cod_fee: Number(e.target.value) })} /></Field>
            <Field label="Priority"><Input type="number" value={(form.priority as number) ?? 0} onChange={(e) => setForm({ ...form, priority: Number(e.target.value) })} /></Field>
            <div className="col-span-2 flex items-center justify-between bg-secondary-50 rounded-lg px-4 py-3">
              <p className="text-sm font-600 text-secondary-700">Active</p>
              <Toggle checked={(form.is_active as boolean) ?? true} onChange={(v) => setForm({ ...form, is_active: v })} />
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Field label="Name (EN)" required><Input value={(form.name as string) ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="Cairo Metro" /></Field>
              <Field label="Name (AR)"><Input value={(form.name_ar as string) ?? ""} onChange={(e) => setForm({ ...form, name_ar: e.target.value })} placeholder="القاهرة الكبرى" dir="rtl" /></Field>
            </div>
            <Field label="Governorates" hint="Select governorates included in this zone">
              <div className="border border-secondary-200 rounded-lg p-3 max-h-48 overflow-y-auto space-y-2">
                {governorates.map((g) => (
                  <label key={g.id} className="flex items-center gap-2 text-sm cursor-pointer">
                    <input type="checkbox" checked={((form.governorate_ids as string[]) ?? []).includes(g.id)} onChange={() => toggleGov(g.id)} className="rounded" />
                    <span className="text-secondary-700">{g.name}</span>
                  </label>
                ))}
              </div>
            </Field>
            <div className="flex items-center justify-between bg-secondary-50 rounded-lg px-4 py-3">
              <p className="text-sm font-600 text-secondary-700">Active</p>
              <Toggle checked={(form.is_active as boolean) ?? true} onChange={(v) => setForm({ ...form, is_active: v })} />
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog open={!!deleteId} title={ruleMode ? "Delete rate rule?" : "Delete zone?"} message={ruleMode ? "This cannot be undone." : "Deleting a zone removes all its rate rules. This cannot be undone."} destructive confirmLabel="Delete" loading={deleting} onConfirm={confirmDelete} onCancel={() => setDeleteId(null)} />
    </div>
  );
}
