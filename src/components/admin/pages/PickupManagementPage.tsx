import { useEffect, useState } from "react";
import type { Pickup, PickupStatus, ShippingProvider, City } from "@/lib/types";
import { fetchPickups, createPickup, updatePickupStatus, bulkCreatePickupsForFactory } from "@/lib/services/shippingLogisticsService";
import { supabase } from "@/lib/supabase";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Input, Field, Select, Textarea } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { PageHeader, EmptyState, TableSkeleton } from "@/components/ui/states";
import { formatDateTime, formatDate } from "@/lib/formatUtils";
import { Plus, Pencil, Truck, Calendar, User, Phone, RefreshCw } from "lucide-react";

const STATUS_TONES: Record<PickupStatus, "neutral" | "primary" | "success" | "warning" | "error" | "accent"> = {
  requested: "neutral", scheduled: "primary", driver_assigned: "accent", picked_up: "success", cancelled: "warning", failed: "error",
};

export default function PickupManagementPage() {
  const [pickups, setPickups] = useState<Pickup[]>([]);
  const [providers, setProviders] = useState<ShippingProvider[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);
  const [statusModal, setStatusModal] = useState<Pickup | null>(null);
  const [newStatus, setNewStatus] = useState<PickupStatus>("scheduled");
  const [updating, setUpdating] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const [data, { data: provs }, { data: cs }] = await Promise.all([
        fetchPickups(), supabase.from("shipping_providers").select("*").order("name"), supabase.from("cities").select("*").order("name").limit(100),
      ]);
      setPickups(data); setProviders((provs as ShippingProvider[]) ?? []); setCities((cs as City[]) ?? []);
    } catch { setPickups([]); }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const openCreate = () => {
    setForm({ scheduled_date: new Date().toISOString().slice(0, 10), status: "requested" });
    setModalOpen(true);
  };

  const save = async () => {
    setSaving(true);
    await createPickup({
      shipping_provider_id: (form.shipping_provider_id as string) || null,
      factory_id: (form.factory_id as string) || null,
      merchant_id: (form.merchant_id as string) || null,
      pickup_address: form.pickup_address as string,
      pickup_city_id: (form.pickup_city_id as string) || null,
      scheduled_date: form.scheduled_date as string,
      time_window_start: (form.time_window_start as string) || null,
      time_window_end: (form.time_window_end as string) || null,
      driver_name: (form.driver_name as string) || null,
      driver_phone: (form.driver_phone as string) || null,
      vehicle_plate: (form.vehicle_plate as string) || null,
      notes: (form.notes as string) || null,
    });
    setSaving(false); setModalOpen(false);
    load();
  };

  const updateStatus = async () => {
    if (!statusModal) return;
    setUpdating(true);
    await updatePickupStatus(statusModal.id, newStatus);
    setUpdating(false); setStatusModal(null);
    load();
  };

  return (
    <div>
      <PageHeader title="Pickup Management" description="Schedule pickups, assign drivers, and track dispatch"
        action={<Button onClick={openCreate}><Plus className="w-4 h-4" /> Schedule pickup</Button>} />

      {loading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : pickups.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No pickups" message="Schedule pickups to collect shipments from factories and merchants." action={<Button onClick={openCreate}><Plus className="w-4 h-4" /> Schedule pickup</Button>} /></div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {pickups.map((p) => (
            <div key={p.id} className="bg-white rounded-xl border border-secondary-200 p-5 hover:shadow-card transition-all">
              <div className="flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-primary-50 text-primary-600 flex items-center justify-center"><Truck className="w-5 h-5" /></div>
                  <div>
                    <p className="font-700 text-secondary-900">{p.pickup_number}</p>
                    <p className="text-xs text-secondary-400">{formatDate(p.scheduled_date)} {p.time_window_start && `· ${p.time_window_start}-${p.time_window_end}`}</p>
                  </div>
                </div>
                <Badge tone={STATUS_TONES[p.status]} dot>{p.status.replace(/_/g, " ")}</Badge>
              </div>
              <div className="mt-3 space-y-1.5 text-sm">
                <p className="text-secondary-600 flex items-start gap-2"><Calendar className="w-3.5 h-3.5 text-secondary-400 mt-0.5" /> {p.pickup_address}</p>
                {p.driver_name && <p className="text-secondary-600 flex items-center gap-2"><User className="w-3.5 h-3.5 text-secondary-400" /> {p.driver_name}</p>}
                {p.driver_phone && <p className="text-secondary-600 flex items-center gap-2"><Phone className="w-3.5 h-3.5 text-secondary-400" /> {p.driver_phone}</p>}
                {p.vehicle_plate && <p className="text-secondary-500 text-xs">Vehicle: {p.vehicle_plate}</p>}
                <p className="text-secondary-400 text-xs">{p.shipment_ids.length} shipments</p>
              </div>
              <div className="flex items-center gap-2 mt-4 pt-4 border-t border-secondary-100">
                <Button size="sm" variant="secondary" onClick={() => { setStatusModal(p); setNewStatus(p.status); }}><RefreshCw className="w-3.5 h-3.5" /> Update status</Button>
                {p.shipping_provider && <Badge tone="neutral">{p.shipping_provider.name}</Badge>}
              </div>
            </div>
          ))}
        </div>
      )}

      <Modal open={modalOpen} title="Schedule pickup" onClose={() => setModalOpen(false)} size="lg"
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button onClick={save} loading={saving} disabled={!form.pickup_address || !form.scheduled_date}>Schedule</Button></>}>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Pickup address" required><Input value={(form.pickup_address as string) ?? ""} onChange={(e) => setForm({ ...form, pickup_address: e.target.value })} placeholder="Factory warehouse, Cairo" /></Field>
          <Field label="City"><Select value={(form.pickup_city_id as string) ?? ""} onChange={(e) => setForm({ ...form, pickup_city_id: e.target.value })} placeholder="Select city"
            options={cities.map((c) => ({ value: c.id, label: c.name }))} /></Field>
          <Field label="Scheduled date" required><Input type="date" value={(form.scheduled_date as string) ?? ""} onChange={(e) => setForm({ ...form, scheduled_date: e.target.value })} /></Field>
          <Field label="Shipping provider"><Select value={(form.shipping_provider_id as string) ?? ""} onChange={(e) => setForm({ ...form, shipping_provider_id: e.target.value })} placeholder="Select provider"
            options={providers.map((p) => ({ value: p.id, label: p.name }))} /></Field>
          <Field label="Time window start"><Input type="time" value={(form.time_window_start as string) ?? ""} onChange={(e) => setForm({ ...form, time_window_start: e.target.value })} /></Field>
          <Field label="Time window end"><Input type="time" value={(form.time_window_end as string) ?? ""} onChange={(e) => setForm({ ...form, time_window_end: e.target.value })} /></Field>
          <Field label="Driver name"><Input value={(form.driver_name as string) ?? ""} onChange={(e) => setForm({ ...form, driver_name: e.target.value })} /></Field>
          <Field label="Driver phone"><Input value={(form.driver_phone as string) ?? ""} onChange={(e) => setForm({ ...form, driver_phone: e.target.value })} /></Field>
          <Field label="Vehicle plate"><Input value={(form.vehicle_plate as string) ?? ""} onChange={(e) => setForm({ ...form, vehicle_plate: e.target.value })} /></Field>
          <div className="col-span-2"><Field label="Notes"><Textarea value={(form.notes as string) ?? ""} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field></div>
        </div>
      </Modal>

      <Modal open={!!statusModal} title="Update pickup status" onClose={() => setStatusModal(null)} size="md"
        footer={<><Button variant="outline" onClick={() => setStatusModal(null)}>Cancel</Button><Button onClick={updateStatus} loading={updating}>Update</Button></>}>
        <Field label="New status" required>
          <Select value={newStatus} onChange={(e) => setNewStatus(e.target.value as PickupStatus)}
            options={[{ value: "requested", label: "Requested" }, { value: "scheduled", label: "Scheduled" }, { value: "driver_assigned", label: "Driver assigned" }, { value: "picked_up", label: "Picked up" }, { value: "cancelled", label: "Cancelled" }, { value: "failed", label: "Failed" }]} />
        </Field>
      </Modal>
    </div>
  );
}
