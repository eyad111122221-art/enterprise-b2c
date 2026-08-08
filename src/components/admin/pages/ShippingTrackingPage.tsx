import { useState } from "react";
import type { Shipment, ShipmentEvent } from "@/lib/types";
import { trackByTrackingNumber, trackByShipmentNumber } from "@/lib/services/shippingLogisticsService";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import { Input } from "@/components/ui/Field";
import { PageHeader, EmptyState } from "@/components/ui/states";
import { formatDateTime } from "@/lib/formatUtils";
import { Search, Package, CheckCircle2, Clock, MapPin, Truck } from "lucide-react";

const STATUS_TONES: Record<string, "neutral" | "primary" | "success" | "warning" | "error" | "accent"> = {
  pending: "neutral", ready: "primary", picked_up: "accent", in_transit: "accent",
  out_for_delivery: "primary", delivered: "success", cancelled: "neutral",
  returned: "warning", failed: "error", preparing: "neutral", shipped: "accent",
};

export default function ShippingTrackingPage() {
  const [query, setQuery] = useState("");
  const [shipment, setShipment] = useState<Shipment | null>(null);
  const [events, setEvents] = useState<ShipmentEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleTrack = async () => {
    if (!query.trim()) return;
    setLoading(true);
    setError(null);
    setShipment(null);
    setEvents([]);
    const result = query.toUpperCase().startsWith("SHP-")
      ? await trackByShipmentNumber(query.trim())
      : await trackByTrackingNumber(query.trim());
    if (result.error) { setError(result.error); }
    else { setShipment(result.shipment ?? null); setEvents(result.events ?? []); }
    setLoading(false);
  };

  return (
    <div>
      <PageHeader title="Shipment Tracking" description="Track any shipment by tracking or shipment number" />

      <div className="bg-white rounded-xl border border-secondary-200 p-5 mb-4">
        <div className="flex gap-3">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary-400" />
            <Input className="ps-10" placeholder="Enter tracking or shipment number..." value={query}
              onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === "Enter" && handleTrack()} />
          </div>
          <Button onClick={handleTrack} loading={loading}><Search className="w-4 h-4" /> Track</Button>
        </div>
        {error && <p className="text-sm text-error-600 mt-3">{error}</p>}
      </div>

      {shipment && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 bg-white rounded-xl border border-secondary-200 p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-semibold text-secondary-900">Tracking Timeline</h3>
              <Badge tone={STATUS_TONES[shipment.status] ?? "neutral"} dot>{shipment.status.replace(/_/g, " ")}</Badge>
            </div>
            {events.length === 0 ? (
              <EmptyState title="No events" message="No tracking events recorded yet." />
            ) : (
              <div className="space-y-3">
                {events.map((e, i) => (
                  <div key={e.id} className="flex gap-3">
                    <div className="flex flex-col items-center">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center ${e.status === "delivered" ? "bg-success-50 text-success-600" : e.status === "failed" ? "bg-error-50 text-error-600" : "bg-primary-50 text-primary-600"}`}>
                        {e.status === "delivered" ? <CheckCircle2 className="w-4 h-4" /> : e.status === "failed" ? <Clock className="w-4 h-4" /> : <Package className="w-4 h-4" />}
                      </div>
                      {i < events.length - 1 && <div className="w-0.5 flex-1 bg-secondary-200 mt-1" />}
                    </div>
                    <div className="flex-1 pb-4">
                      <div className="flex items-center gap-2">
                        <Badge tone={STATUS_TONES[e.status] ?? "neutral"}>{e.status.replace(/_/g, " ")}</Badge>
                        <span className="text-xs text-secondary-400">{formatDateTime(e.created_at)}</span>
                      </div>
                      {e.description && <p className="text-sm text-secondary-600 mt-1">{e.description}</p>}
                      {e.location && <p className="text-xs text-secondary-400 mt-0.5 flex items-center gap-1"><MapPin className="w-3 h-3" /> {e.location}</p>}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="bg-white rounded-xl border border-secondary-200 p-5 space-y-3">
            <h3 className="font-semibold text-secondary-900">Shipment Info</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between"><span className="text-secondary-400">Number</span><span className="font-600 font-mono text-secondary-900">{shipment.shipment_number}</span></div>
              {shipment.tracking_number && <div className="flex justify-between"><span className="text-secondary-400">Tracking</span><span className="font-600 font-mono text-secondary-900">{shipment.tracking_number}</span></div>}
              <div className="flex justify-between"><span className="text-secondary-400">Order type</span><span className="font-600 text-secondary-900">{shipment.order_type}</span></div>
              <div className="flex justify-between"><span className="text-secondary-400">Provider</span><span className="font-600 text-secondary-900 flex items-center gap-1"><Truck className="w-3.5 h-3.5" /> {shipment.shipping_provider?.name ?? shipment.carrier ?? "—"}</span></div>
              <div className="flex justify-between"><span className="text-secondary-400">Weight</span><span className="font-600 text-secondary-900">{shipment.weight_kg} kg</span></div>
              {shipment.estimated_delivery_date && <div className="flex justify-between"><span className="text-secondary-400">Est. delivery</span><span className="font-600 text-secondary-900">{shipment.estimated_delivery_date}</span></div>}
              {shipment.delivery_address && <div><span className="text-secondary-400">Delivery address</span><p className="text-secondary-700 mt-1">{shipment.delivery_address}</p></div>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
