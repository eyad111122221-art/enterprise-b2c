import { useEffect, useState, useCallback } from "react";
import type { Shipment, ShipmentStatus, ShipmentEvent, ShippingProvider } from "@/lib/types";
import {
  fetchShipments, fetchShipmentEvents, updateShipmentStatus,
  bulkUpdateShipmentStatus, bulkAssignProvider, exportShipmentsCsv, downloadCsv,
} from "@/lib/services/shippingLogisticsService";
import { supabase } from "@/lib/supabase";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Input, Field, Select, Textarea } from "@/components/ui/Field";
import { PageHeader, EmptyState, TableSkeleton } from "@/components/ui/states";
import { formatCurrency } from "@/lib/orderUtils";
import { formatDateTime } from "@/lib/formatUtils";
import { Search, Download, Truck, Package, CheckCircle2, Clock, MapPin, ChevronRight, ArrowLeft, RefreshCw } from "lucide-react";

const STATUS_TONES: Record<string, "neutral" | "primary" | "success" | "warning" | "error" | "accent"> = {
  pending: "neutral", ready: "primary", picked_up: "accent", in_transit: "accent",
  out_for_delivery: "primary", delivered: "success", cancelled: "neutral",
  returned: "warning", failed: "error", preparing: "neutral", shipped: "accent",
};

export default function ShipmentsPage() {
  const [shipments, setShipments] = useState<Shipment[]>([]);
  const [providers, setProviders] = useState<ShippingProvider[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [newStatus, setNewStatus] = useState<ShipmentStatus>("ready");
  const [providerFilter, setProviderFilter] = useState<string>("");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [detailShipment, setDetailShipment] = useState<Shipment | null>(null);
  const [events, setEvents] = useState<ShipmentEvent[]>([]);
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [statusDesc, setStatusDesc] = useState("");
  const [updating, setUpdating] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [data, { data: provs }] = await Promise.all([
        fetchShipments({ status: (statusFilter || undefined) as ShipmentStatus | undefined, providerId: providerFilter || undefined, search: search || undefined }),
        supabase.from("shipping_providers").select("*").order("name"),
      ]);
      setShipments(data);
      setProviders((provs as ShippingProvider[]) ?? []);
    } catch { setShipments([]); }
    setLoading(false);
  }, [search, statusFilter, providerFilter]);

  useEffect(() => { load(); }, [load]);

  const toggleSelect = (id: string) => {
    const next = new Set(selected);
    next.has(id) ? next.delete(id) : next.add(id);
    setSelected(next);
  };
  const toggleAll = () => {
    if (selected.size === shipments.length) setSelected(new Set());
    else setSelected(new Set(shipments.map((s) => s.id)));
  };

  const openDetail = async (s: Shipment) => {
    setDetailShipment(s);
    const evs = await fetchShipmentEvents(s.id);
    setEvents(evs);
  };

  const updateStatus = async () => {
    if (!detailShipment) return;
    setUpdating(true);
    await updateShipmentStatus({ shipmentId: detailShipment.id, newStatus, description: statusDesc, source: "manual" });
    setUpdating(false);
    setStatusModalOpen(false);
    setStatusDesc("");
    const refreshed = await fetchShipments({ status: (statusFilter || undefined) as ShipmentStatus | undefined, providerId: providerFilter || undefined, search: search || undefined });
    setShipments(refreshed);
    const updated = refreshed.find((s) => s.id === detailShipment.id);
    if (updated) { setDetailShipment(updated); setEvents(await fetchShipmentEvents(updated.id)); }
  };

  const handleBulkStatus = async (status: ShipmentStatus) => {
    if (selected.size === 0) return;
    await bulkUpdateShipmentStatus(Array.from(selected), status);
    setSelected(new Set());
    load();
  };

  const handleBulkAssign = async (providerId: string) => {
    if (selected.size === 0 || !providerId) return;
    await bulkAssignProvider(Array.from(selected), providerId);
    setSelected(new Set());
    load();
  };

  const handleExport = () => {
    downloadCsv(`shipments-${Date.now()}.csv`, exportShipmentsCsv(shipments));
  };

  if (detailShipment) {
    return (
      <div>
        <PageHeader
          title={detailShipment.shipment_number}
          description={`Order ${detailShipment.order_type} · ${detailShipment.tracking_number ?? "No tracking"}`}
          action={<div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => setDetailShipment(null)}><ArrowLeft className="w-4 h-4" /> Back</Button>
            <Button onClick={() => { setNewStatus(detailShipment.status); setStatusModalOpen(true); }}><RefreshCw className="w-4 h-4" /> Update status</Button>
          </div>}
        />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 bg-white rounded-xl border border-secondary-200 p-5">
            <h3 className="font-semibold text-secondary-900 mb-4">Tracking Timeline</h3>
            {events.length === 0 ? (
              <EmptyState title="No events yet" message="Status updates will appear here." />
            ) : (
              <div className="space-y-3">
                {events.map((e) => (
                  <div key={e.id} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${e.status === "delivered" ? "bg-success-50 text-success-600" : e.status === "failed" ? "bg-error-50 text-error-600" : "bg-primary-50 text-primary-600"}`}>
                        {e.status === "delivered" ? <CheckCircle2 className="w-4 h-4" /> : e.status === "failed" ? <Clock className="w-4 h-4" /> : <Package className="w-4 h-4" />}
                      </div>
                      {events.indexOf(e) < events.length - 1 && <div className="w-0.5 flex-1 bg-secondary-200 mt-1" />}
                    </div>
                    <div className="flex-1 pb-4">
                      <div className="flex items-center gap-2">
                        <Badge tone={STATUS_TONES[e.status] ?? "neutral"}>{e.status.replace(/_/g, " ")}</Badge>
                        <span className="text-xs text-secondary-400">{formatDateTime(e.created_at)}</span>
                      </div>
                      {e.description && <p className="text-sm text-secondary-600 mt-1">{e.description}</p>}
                      {e.location && <p className="text-xs text-secondary-400 mt-0.5 flex items-center gap-1"><MapPin className="w-3 h-3" /> {e.location}</p>}
                      <p className="text-xs text-secondary-300 mt-0.5">Source: {e.source}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="bg-white rounded-xl border border-secondary-200 p-5 space-y-4">
            <h3 className="font-semibold text-secondary-900">Shipment Details</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between"><span className="text-secondary-400">Status</span><Badge tone={STATUS_TONES[detailShipment.status] ?? "neutral"}>{detailShipment.status.replace(/_/g, " ")}</Badge></div>
              <div className="flex justify-between"><span className="text-secondary-400">Provider</span><span className="font-600 text-secondary-900">{detailShipment.shipping_provider?.name ?? detailShipment.carrier ?? "—"}</span></div>
              <div className="flex justify-between"><span className="text-secondary-400">Weight</span><span className="font-600 text-secondary-900">{detailShipment.weight_kg} kg</span></div>
              <div className="flex justify-between"><span className="text-secondary-400">COD</span><span className="font-600 text-secondary-900">{formatCurrency(detailShipment.cod_amount)}</span></div>
              <div className="flex justify-between"><span className="text-secondary-400">Shipping fee</span><span className="font-600 text-secondary-900">{formatCurrency(detailShipment.shipping_fee)}</span></div>
              <div className="flex justify-between"><span className="text-secondary-400">Attempts</span><span className="font-600 text-secondary-900">{detailShipment.delivery_attempts}</span></div>
              {detailShipment.pickup_address && <div><span className="text-secondary-400">Pickup</span><p className="text-secondary-700 mt-1">{detailShipment.pickup_address}</p></div>}
              {detailShipment.delivery_address && <div><span className="text-secondary-400">Delivery</span><p className="text-secondary-700 mt-1">{detailShipment.delivery_address}</p></div>}
              {detailShipment.failure_reason && <div><span className="text-secondary-400">Failure reason</span><p className="text-error-600 mt-1">{detailShipment.failure_reason}</p></div>}
            </div>
          </div>
        </div>

        <Modal open={statusModalOpen} title="Update shipment status" onClose={() => setStatusModalOpen(false)} size="md"
          footer={<><Button variant="outline" onClick={() => setStatusModalOpen(false)}>Cancel</Button><Button onClick={updateStatus} loading={updating}>Update</Button></>}>
          <div className="space-y-4">
            <Field label="New status" required>
              <Select value={newStatus} onChange={(e) => setNewStatus(e.target.value as ShipmentStatus)} options={[
                { value: "pending", label: "Pending" }, { value: "ready", label: "Ready" }, { value: "picked_up", label: "Picked up" },
                { value: "in_transit", label: "In transit" }, { value: "out_for_delivery", label: "Out for delivery" },
                { value: "delivered", label: "Delivered" }, { value: "cancelled", label: "Cancelled" },
                { value: "returned", label: "Returned" }, { value: "failed", label: "Failed" },
              ]} />
            </Field>
            <Field label="Description / notes">
              <Textarea value={statusDesc} onChange={(e) => setStatusDesc(e.target.value)} placeholder="Optional notes about this status change" />
            </Field>
          </div>
        </Modal>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Shipments" description="All shipments across orders, factories, and merchants"
        action={<Button variant="outline" onClick={handleExport}><Download className="w-4 h-4" /> Export CSV</Button>} />

      <div className="bg-white rounded-xl border border-secondary-200 p-4 mb-4">
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary-400" />
            <Input className="ps-10" placeholder="Search by shipment or tracking number..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <Select className="sm:w-40" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} placeholder="All statuses"
            options={[{ value: "", label: "All statuses" }, ...["pending","ready","picked_up","in_transit","out_for_delivery","delivered","cancelled","returned","failed"].map((s) => ({ value: s, label: s.replace(/_/g, " ") }))]} />
          <Select className="sm:w-48" value={providerFilter} onChange={(e) => setProviderFilter(e.target.value)} placeholder="All providers"
            options={[{ value: "", label: "All providers" }, ...providers.map((p) => ({ value: p.id, label: p.name }))]} />
        </div>
        {selected.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 mt-3 pt-3 border-t border-secondary-100">
            <span className="text-sm font-600 text-secondary-700">{selected.size} selected</span>
            <Select className="w-40" placeholder="Bulk status..." options={[{ value: "", label: "Set status..." }, ...["ready","picked_up","in_transit","delivered","cancelled","failed"].map((s) => ({ value: s, label: s.replace(/_/g, " ") }))]}
              onChange={(e) => { if (e.target.value) handleBulkStatus(e.target.value as ShipmentStatus); }} />
            <Select className="w-40" placeholder="Assign provider..." options={[{ value: "", label: "Assign..." }, ...providers.map((p) => ({ value: p.id, label: p.name }))]}
              onChange={(e) => { if (e.target.value) handleBulkAssign(e.target.value); }} />
            <Button size="sm" variant="outline" onClick={() => setSelected(new Set())}>Clear</Button>
          </div>
        )}
      </div>

      {loading ? (
        <TableSkeleton rows={8} cols={7} />
      ) : shipments.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No shipments" message="Shipments will appear here once orders are processed." /></div>
      ) : (
        <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-200 bg-secondary-50/60 text-left">
                  <th className="px-4 py-3 w-10"><input type="checkbox" checked={selected.size === shipments.length && shipments.length > 0} onChange={toggleAll} className="rounded" /></th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Shipment</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Order Type</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Status</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Provider</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">COD</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Created</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {shipments.map((s) => (
                  <tr key={s.id} className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50">
                    <td className="px-4 py-3"><input type="checkbox" checked={selected.has(s.id)} onChange={() => toggleSelect(s.id)} className="rounded" /></td>
                    <td className="px-4 py-3">
                      <p className="font-600 text-secondary-900">{s.shipment_number}</p>
                      {s.tracking_number && <p className="text-xs text-secondary-400 font-mono">{s.tracking_number}</p>}
                    </td>
                    <td className="px-4 py-3"><Badge tone="neutral">{s.order_type}</Badge></td>
                    <td className="px-4 py-3"><Badge tone={STATUS_TONES[s.status] ?? "neutral"}>{s.status.replace(/_/g, " ")}</Badge></td>
                    <td className="px-4 py-3 text-secondary-600">{s.shipping_provider?.name ?? s.carrier ?? "—"}</td>
                    <td className="px-4 py-3 font-600 text-secondary-900">{s.cod_amount > 0 ? formatCurrency(s.cod_amount) : "—"}</td>
                    <td className="px-4 py-3 text-secondary-500 text-xs">{formatDateTime(s.created_at)}</td>
                    <td className="px-4 py-3 text-right">
                      <button onClick={() => openDetail(s)} className="p-1.5 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50"><ChevronRight className="w-4 h-4" /></button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
