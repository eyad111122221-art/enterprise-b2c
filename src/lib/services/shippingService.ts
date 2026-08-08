import { supabase } from "@/lib/supabase";
import type { ShippingAdapter, ShipmentRate, ShippingCarrier } from "@/lib/types";
import { BostaAdapter } from "@/lib/adapters/BostaAdapter";
import { AramexAdapter } from "@/lib/adapters/AramexAdapter";
import { DhlAdapter } from "@/lib/adapters/DhlAdapter";
import { MockShippingProvider } from "@/lib/adapters/MockShippingProvider";
import { logActivity } from "@/lib/activityFeed";

const adapterRegistry: Record<string, ShippingAdapter> = {
  bosta: new BostaAdapter(),
  aramex: new AramexAdapter(),
  dhl: new DhlAdapter(),
  mock: new MockShippingProvider(),
};

export async function getEnabledShippingCarriers(): Promise<ShippingCarrier[]> {
  const { data, error } = await supabase
    .from("shipping_carriers")
    .select("*")
    .eq("is_enabled", true)
    .order("display_order", { ascending: true });
  if (error) return [];
  return data as ShippingCarrier[];
}

export function getShippingAdapter(carrierKey: string): ShippingAdapter | null {
  return adapterRegistry[carrierKey] ?? null;
}

export async function calculateShippingRate(params: {
  carrierKey: string;
  weightKg: number;
  distanceKm?: number;
  service?: string;
  destinationCity?: string;
}): Promise<{ rate?: ShipmentRate; error?: string }> {
  const adapter = getShippingAdapter(params.carrierKey);
  if (!adapter) return { error: `Unknown shipping carrier: ${params.carrierKey}` };

  const { data: carrier } = await supabase
    .from("shipping_carriers")
    .select("*")
    .eq("key", params.carrierKey)
    .maybeSingle();

  if (!carrier || !carrier.is_enabled) {
    return { error: `Shipping carrier ${params.carrierKey} is not enabled` };
  }

  return adapter.calculateRate({
    weightKg: params.weightKg,
    distanceKm: params.distanceKm,
    service: params.service,
    destinationCity: params.destinationCity,
  });
}

export async function calculateAllShippingRates(params: {
  weightKg: number;
  distanceKm?: number;
  service?: string;
  destinationCity?: string;
}): Promise<ShipmentRate[]> {
  const carriers = await getEnabledShippingCarriers();
  const rates: ShipmentRate[] = [];
  for (const carrier of carriers) {
    const { rate } = await calculateShippingRate({
      carrierKey: carrier.key,
      weightKg: params.weightKg,
      distanceKm: params.distanceKm,
      service: params.service,
      destinationCity: params.destinationCity,
    });
    if (rate) rates.push(rate);
  }
  return rates;
}

export async function createShipment(params: {
  carrierKey: string;
  orderId: string;
  carrierService: string;
  senderAddress: Record<string, string>;
  receiverAddress: Record<string, string>;
  weightKg: number;
}): Promise<{ trackingNumber?: string; error?: string }> {
  const adapter = getShippingAdapter(params.carrierKey);
  if (!adapter) return { error: `Unknown shipping carrier: ${params.carrierKey}` };

  const result = await adapter.createShipment({
    orderId: params.orderId,
    carrierService: params.carrierService,
    senderAddress: params.senderAddress,
    receiverAddress: params.receiverAddress,
    weightKg: params.weightKg,
  });

  if (result.trackingNumber) {
    await logActivity("shipment.created", `Shipment created for order ${params.orderId} via ${params.carrierKey}`, {
      entityType: "order",
      entityId: params.orderId,
      metadata: { carrier: params.carrierKey, trackingNumber: result.trackingNumber },
    });
  }

  return result;
}

export async function trackShipment(
  carrierKey: string,
  trackingNumber: string,
): Promise<{ status?: string; events?: Array<{ timestamp: string; description: string }>; error?: string }> {
  const adapter = getShippingAdapter(carrierKey);
  if (!adapter) return { error: `Unknown shipping carrier: ${carrierKey}` };
  return adapter.trackShipment(trackingNumber);
}
