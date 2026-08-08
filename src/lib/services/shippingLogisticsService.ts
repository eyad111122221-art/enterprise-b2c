import { supabase } from "@/lib/supabase";
import { logActivity } from "@/lib/activityFeed";
import type {
  Shipment, ShipmentStatus, ShipmentEvent, ShippingLabel, Pickup,
  CodSettlement, CodSettlementItem, ShippingZone, ShippingRateRule,
  ShippingDashboardStats, ShippingProvider,
} from "@/lib/types";

// ---- Shipments ----

export async function fetchShipments(filters?: {
  status?: ShipmentStatus;
  providerId?: string;
  orderType?: string;
  search?: string;
}): Promise<Shipment[]> {
  let q = supabase
    .from("shipments")
    .select("*, shipping_provider:shipping_providers(*), delivery_city:cities(*), delivery_governorate:governorates(*)")
    .order("created_at", { ascending: false });
  if (filters?.status) q = q.eq("status", filters.status);
  if (filters?.providerId) q = q.eq("shipping_provider_id", filters.providerId);
  if (filters?.orderType) q = q.eq("order_type", filters.orderType);
  if (filters?.search) q = q.or(`shipment_number.ilike.%${filters.search}%,tracking_number.ilike.%${filters.search}%`);
  const { data, error } = await q;
  if (error) throw error;
  return (data as Shipment[]) ?? [];
}

export async function fetchShipmentById(id: string): Promise<Shipment | null> {
  const { data, error } = await supabase
    .from("shipments")
    .select("*, shipping_provider:shipping_providers(*), delivery_city:cities(*), delivery_governorate:governorates(*)")
    .eq("id", id)
    .maybeSingle();
  if (error) throw error;
  return data as Shipment | null;
}

export async function fetchShipmentEvents(shipmentId: string): Promise<ShipmentEvent[]> {
  const { data, error } = await supabase
    .from("shipment_events")
    .select("*")
    .eq("shipment_id", shipmentId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data as ShipmentEvent[]) ?? [];
}

export async function createShipmentRecord(params: {
  order_type: string;
  order_id: string;
  shipping_provider_id?: string | null;
  tracking_number?: string | null;
  pickup_address?: string | null;
  delivery_address?: string | null;
  delivery_city_id?: string | null;
  delivery_governorate_id?: string | null;
  weight_kg?: number;
  length_cm?: number | null;
  width_cm?: number | null;
  height_cm?: number | null;
  cod_amount?: number;
  shipping_fee?: number;
  provider_fee?: number;
  estimated_delivery_date?: string | null;
  notes?: string | null;
}): Promise<{ shipment?: Shipment; error?: string }> {
  const shipmentNumber = `SHP-${Date.now().toString(36).toUpperCase()}`;
  const payload = {
    ...params,
    shipment_number: shipmentNumber,
    status: "pending" as ShipmentStatus,
  };
  const { data, error } = await supabase.from("shipments").insert(payload).select().maybeSingle();
  if (error) return { error: error.message };
  await logActivity("shipment.created", `Shipment ${shipmentNumber} created`, {
    entityType: "shipment", entityId: data?.id, metadata: { shipment_number: shipmentNumber },
  });
  return { shipment: data as Shipment };
}

export async function updateShipmentStatus(params: {
  shipmentId: string;
  newStatus: ShipmentStatus;
  description?: string | null;
  location?: string | null;
  source?: "manual" | "webhook" | "system";
  actorRole?: string | null;
  metadata?: Record<string, unknown>;
}): Promise<{ success: boolean; error?: string }> {
  const { data, error } = await supabase.rpc("update_shipment_status", {
    p_shipment_id: params.shipmentId,
    p_new_status: params.newStatus,
    p_description: params.description ?? null,
    p_location: params.location ?? null,
    p_source: params.source ?? "manual",
    p_actor_role: params.actorRole ?? null,
    p_metadata: (params.metadata ?? {}) as Record<string, unknown>,
  });
  if (error) return { success: false, error: error.message };
  const result = data as { success: boolean; error?: string };
  return { success: result.success, error: result.error };
}

export async function bulkUpdateShipmentStatus(shipmentIds: string[], newStatus: ShipmentStatus): Promise<{ updated: number; errors: string[] }> {
  let updated = 0;
  const errors: string[] = [];
  for (const id of shipmentIds) {
    const res = await updateShipmentStatus({ shipmentId: id, newStatus, source: "manual" });
    if (res.success) updated++;
    else errors.push(`${id}: ${res.error}`);
  }
  return { updated, errors };
}

export async function bulkAssignProvider(shipmentIds: string[], providerId: string): Promise<{ updated: number; error?: string }> {
  const { data, error } = await supabase
    .from("shipments")
    .update({ shipping_provider_id: providerId, updated_at: new Date().toISOString() })
    .in("id", shipmentIds);
  if (error) return { updated: 0, error: error.message };
  return { updated: shipmentIds.length };
}

// ---- Shipping Labels ----

export async function fetchLabels(shipmentId: string): Promise<ShippingLabel[]> {
  const { data, error } = await supabase
    .from("shipping_labels")
    .select("*")
    .eq("shipment_id", shipmentId)
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data as ShippingLabel[]) ?? [];
}

export async function createShippingLabel(shipmentId: string, shipment: Shipment): Promise<{ label?: ShippingLabel; error?: string }> {
  const labelNumber = `LBL-${Date.now().toString(36).toUpperCase()}`;
  const barcode = shipment.tracking_number ?? shipment.shipment_number;
  const qrPayload = JSON.stringify({ shipment_id: shipment.id, tracking: shipment.tracking_number, shipment_number: shipment.shipment_number });
  const { data, error } = await supabase
    .from("shipping_labels")
    .insert({
      shipment_id: shipmentId,
      label_number: labelNumber,
      barcode,
      qr_payload: qrPayload,
      format: "pdf",
      printed_by: (await supabase.auth.getUser()).data.user?.id ?? null,
      printed_at: new Date().toISOString(),
    })
    .select()
    .maybeSingle();
  if (error) return { error: error.message };
  return { label: data as ShippingLabel };
}

export async function reprintLabel(labelId: string): Promise<{ error?: string }> {
  const { error } = await supabase
    .from("shipping_labels")
    .update({ reprint_count: supabase.rpc("increment", { x: 1 }), printed_at: new Date().toISOString() })
    .eq("id", labelId);
  // Fallback: read current count then update
  if (error) {
    const { data: existing } = await supabase.from("shipping_labels").select("reprint_count").eq("id", labelId).maybeSingle();
    const next = (existing?.reprint_count ?? 0) + 1;
    const { error: err2 } = await supabase.from("shipping_labels").update({ reprint_count: next, printed_at: new Date().toISOString() }).eq("id", labelId);
    if (err2) return { error: err2.message };
  }
  return {};
}

// ---- Pickups ----

export async function fetchPickups(filters?: { status?: string; factoryId?: string }): Promise<Pickup[]> {
  let q = supabase
    .from("pickups")
    .select("*, shipping_provider:shipping_providers(*), pickup_city:cities(*)")
    .order("created_at", { ascending: false });
  if (filters?.status) q = q.eq("status", filters.status);
  if (filters?.factoryId) q = q.eq("factory_id", filters.factoryId);
  const { data, error } = await q;
  if (error) throw error;
  return (data as Pickup[]) ?? [];
}

export async function createPickup(params: {
  shipping_provider_id?: string | null;
  factory_id?: string | null;
  merchant_id?: string | null;
  pickup_address: string;
  pickup_city_id?: string | null;
  scheduled_date: string;
  time_window_start?: string | null;
  time_window_end?: string | null;
  driver_name?: string | null;
  driver_phone?: string | null;
  vehicle_plate?: string | null;
  shipment_ids?: string[];
  notes?: string | null;
}): Promise<{ pickup?: Pickup; error?: string }> {
  const pickupNumber = `PKP-${Date.now().toString(36).toUpperCase()}`;
  const { data, error } = await supabase
    .from("pickups")
    .insert({ ...params, pickup_number: pickupNumber, status: "requested" })
    .select()
    .maybeSingle();
  if (error) return { error: error.message };
  return { pickup: data as Pickup };
}

export async function updatePickupStatus(pickupId: string, status: Pickup["status"]): Promise<{ error?: string }> {
  const { error } = await supabase.from("pickups").update({ status, updated_at: new Date().toISOString() }).eq("id", pickupId);
  if (error) return { error: error.message };
  return {};
}

export async function bulkCreatePickupsForFactory(factoryId: string, shipmentIds: string[], scheduledDate: string, pickupAddress: string): Promise<{ created: number; error?: string }> {
  const pickupNumber = `PKP-${Date.now().toString(36).toUpperCase()}`;
  const { data, error } = await supabase
    .from("pickups")
    .insert({
      pickup_number: pickupNumber,
      factory_id: factoryId,
      pickup_address: pickupAddress,
      scheduled_date: scheduledDate,
      shipment_ids: shipmentIds,
      status: "requested",
    })
    .select()
    .maybeSingle();
  if (error) return { created: 0, error: error.message };
  // Link shipments to pickup
  await supabase.from("shipments").update({ pickup_id: data?.id }).in("id", shipmentIds);
  return { created: 1 };
}

// ---- COD Settlements ----

export async function fetchCodSettlements(): Promise<CodSettlement[]> {
  const { data, error } = await supabase
    .from("cod_settlements")
    .select("*, shipping_provider:shipping_providers(*), items:cod_settlement_items(*)")
    .order("created_at", { ascending: false });
  if (error) throw error;
  return (data as CodSettlement[]) ?? [];
}

export async function createCodSettlement(params: {
  shipment_ids: string[];
  shipping_provider_id?: string | null;
  factory_id?: string | null;
  merchant_id?: string | null;
  period_start?: string;
  period_end?: string;
  notes?: string | null;
}): Promise<{ success: boolean; settlement_id?: string; settlement_number?: string; error?: string }> {
  const { data, error } = await supabase.rpc("create_cod_settlement", {
    p_shipment_ids: params.shipment_ids,
    p_shipping_provider_id: params.shipping_provider_id ?? null,
    p_factory_id: params.factory_id ?? null,
    p_merchant_id: params.merchant_id ?? null,
    p_period_start: params.period_start ?? null,
    p_period_end: params.period_end ?? null,
    p_notes: params.notes ?? null,
  });
  if (error) return { success: false, error: error.message };
  const result = data as { success: boolean; settlement_id?: string; settlement_number?: string; error?: string };
  return result;
}

export async function settleCodItem(itemId: string, status: CodSettlementItem["status"]): Promise<{ success: boolean; error?: string }> {
  const { data, error } = await supabase.rpc("settle_cod_item", {
    p_item_id: itemId,
    p_status: status,
  });
  if (error) return { success: false, error: error.message };
  return data as { success: boolean; error?: string };
}

// ---- Shipping Zones & Rate Rules ----

export async function fetchShippingZones(countryId?: string): Promise<ShippingZone[]> {
  let q = supabase.from("shipping_zones").select("*, country:countries(*)").order("name");
  if (countryId) q = q.eq("country_id", countryId);
  const { data, error } = await q;
  if (error) throw error;
  return (data as ShippingZone[]) ?? [];
}

export async function createShippingZone(params: { name: string; name_ar?: string | null; country_id: string; governorate_ids: string[]; is_active?: boolean }): Promise<{ zone?: ShippingZone; error?: string }> {
  const { data, error } = await supabase.from("shipping_zones").insert(params).select().maybeSingle();
  if (error) return { error: error.message };
  return { zone: data as ShippingZone };
}

export async function updateShippingZone(id: string, updates: Partial<ShippingZone>): Promise<{ error?: string }> {
  const { error } = await supabase.from("shipping_zones").update({ ...updates, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return { error: error.message };
  return {};
}

export async function deleteShippingZone(id: string): Promise<{ error?: string }> {
  const { error } = await supabase.from("shipping_zones").delete().eq("id", id);
  if (error) return { error: error.message };
  return {};
}

export async function fetchShippingRateRules(): Promise<ShippingRateRule[]> {
  const { data, error } = await supabase
    .from("shipping_rate_rules")
    .select("*, shipping_provider:shipping_providers(*), shipping_zone:shipping_zones(*), governorate:governorates(*)")
    .order("priority", { ascending: false });
  if (error) throw error;
  return (data as ShippingRateRule[]) ?? [];
}

export async function createShippingRateRule(params: Partial<ShippingRateRule>): Promise<{ rule?: ShippingRateRule; error?: string }> {
  const { data, error } = await supabase.from("shipping_rate_rules").insert(params).select().maybeSingle();
  if (error) return { error: error.message };
  return { rule: data as ShippingRateRule };
}

export async function updateShippingRateRule(id: string, updates: Partial<ShippingRateRule>): Promise<{ error?: string }> {
  const { error } = await supabase.from("shipping_rate_rules").update({ ...updates, updated_at: new Date().toISOString() }).eq("id", id);
  if (error) return { error: error.message };
  return {};
}

export async function deleteShippingRateRule(id: string): Promise<{ error?: string }> {
  const { error } = await supabase.from("shipping_rate_rules").delete().eq("id", id);
  if (error) return { error: error.message };
  return {};
}

// ---- Dashboard ----

export async function fetchShippingDashboardStats(): Promise<ShippingDashboardStats> {
  const { data: shipments } = await supabase
    .from("shipments")
    .select("id, status, shipping_fee, provider_fee, cod_amount, cod_settlement_id, created_at, delivered_at, shipping_provider_id, shipping_provider:shipping_providers(name)")
    .order("created_at", { ascending: false })
    .limit(5000);

  const list = (shipments ?? []) as unknown as Array<Shipment & { shipping_provider?: { name: string } | null }>;
  const total = list.length;
  const inTransit = list.filter((s) => ["in_transit", "out_for_delivery", "picked_up", "shipped"].includes(s.status)).length;
  const delivered = list.filter((s) => s.status === "delivered").length;
  const failed = list.filter((s) => s.status === "failed").length;
  const returned = list.filter((s) => s.status === "returned").length;
  const codPending = list.filter((s) => s.cod_amount > 0 && !s.cod_settlement_id).length;
  const shippingRevenue = list.reduce((sum, s) => sum + Number(s.shipping_fee ?? 0), 0);
  const shippingCost = list.reduce((sum, s) => sum + Number(s.provider_fee ?? 0), 0);
  const successRate = total > 0 ? (delivered / (delivered + failed || 1)) * 100 : 0;

  // Average delivery time
  const deliveredWithDates = list.filter((s) => s.status === "delivered" && s.delivered_at && s.created_at);
  const avgDeliveryMs = deliveredWithDates.length > 0
    ? deliveredWithDates.reduce((sum, s) => sum + (new Date(s.delivered_at!).getTime() - new Date(s.created_at).getTime()), 0) / deliveredWithDates.length
    : 0;
  const avgDeliveryHours = avgDeliveryMs / (1000 * 60 * 60);

  // Provider performance
  const providerMap = new Map<string, { name: string; total: number; delivered: number; failed: number; totalTimeMs: number; count: number }>();
  for (const s of list) {
    const key = s.shipping_provider_id ?? "unknown";
    const name = s.shipping_provider?.name ?? "Unknown";
    const entry = providerMap.get(key) ?? { name, total: 0, delivered: 0, failed: 0, totalTimeMs: 0, count: 0 };
    entry.total++;
    if (s.status === "delivered") {
      entry.delivered++;
      if (s.delivered_at && s.created_at) {
        entry.totalTimeMs += new Date(s.delivered_at).getTime() - new Date(s.created_at).getTime();
        entry.count++;
      }
    }
    if (s.status === "failed") entry.failed++;
    providerMap.set(key, entry);
  }

  const providerPerformance = Array.from(providerMap.entries()).map(([provider_id, e]) => ({
    provider_id,
    provider_name: e.name,
    total: e.total,
    delivered: e.delivered,
    failed: e.failed,
    success_rate: e.total > 0 ? (e.delivered / e.total) * 100 : 0,
    avg_time_hours: e.count > 0 ? (e.totalTimeMs / e.count) / (1000 * 60 * 60) : 0,
  }));

  return {
    total_shipments: total,
    in_transit: inTransit,
    delivered,
    failed,
    returned,
    cod_pending: codPending,
    shipping_revenue: shippingRevenue,
    shipping_cost: shippingCost,
    delivery_success_rate: successRate,
    avg_delivery_time_hours: avgDeliveryHours,
    provider_performance: providerPerformance,
  };
}

// ---- CSV Export ----

export function exportShipmentsCsv(shipments: Shipment[]): string {
  const headers = ["Shipment Number", "Tracking Number", "Order Type", "Status", "Provider", "Weight (kg)", "COD Amount", "Shipping Fee", "Created At", "Delivered At"];
  const rows = shipments.map((s) => [
    s.shipment_number,
    s.tracking_number ?? "",
    s.order_type,
    s.status,
    s.shipping_provider?.name ?? s.carrier ?? "",
    s.weight_kg,
    s.cod_amount,
    s.shipping_fee,
    s.created_at,
    s.delivered_at ?? "",
  ]);
  return [headers, ...rows].map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
}

export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

// ---- Tracking (public) ----

export async function trackByTrackingNumber(trackingNumber: string): Promise<{ shipment?: Shipment; events?: ShipmentEvent[]; error?: string }> {
  const { data: shipment, error } = await supabase
    .from("shipments")
    .select("*, shipping_provider:shipping_providers(*), delivery_city:cities(*), delivery_governorate:governorates(*)")
    .eq("tracking_number", trackingNumber)
    .maybeSingle();
  if (error) return { error: error.message };
  if (!shipment) return { error: "No shipment found with that tracking number" };
  const events = await fetchShipmentEvents(shipment.id);
  return { shipment: shipment as Shipment, events };
}

export async function trackByShipmentNumber(shipmentNumber: string): Promise<{ shipment?: Shipment; events?: ShipmentEvent[]; error?: string }> {
  const { data: shipment, error } = await supabase
    .from("shipments")
    .select("*, shipping_provider:shipping_providers(*), delivery_city:cities(*), delivery_governorate:governorates(*)")
    .eq("shipment_number", shipmentNumber)
    .maybeSingle();
  if (error) return { error: error.message };
  if (!shipment) return { error: "No shipment found with that shipment number" };
  const events = await fetchShipmentEvents(shipment.id);
  return { shipment: shipment as Shipment, events };
}
