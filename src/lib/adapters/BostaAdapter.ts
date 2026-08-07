import type { ShippingAdapter, ShipmentRate } from "@/lib/types";

export class BostaAdapter implements ShippingAdapter {
  readonly key = "bosta";

  async calculateRate(params: {
    weightKg: number;
    distanceKm?: number;
    service?: string;
    destinationCity?: string;
  }): Promise<{ rate?: ShipmentRate; error?: string }> {
    const baseCost = 30;
    const perKg = 5;
    const expressMultiplier = params.service === "express" ? 1.5 : 1;
    const sameDayExtra = params.service === "same_day" ? 20 : 0;
    const cost = (baseCost + perKg * params.weightKg) * expressMultiplier + sameDayExtra;
    return {
      rate: {
        carrier: this.key,
        service: params.service ?? "standard",
        cost: Math.round(cost * 100) / 100,
        currency: "EGP",
        estimated_days: params.service === "same_day" ? 0 : params.service === "express" ? 1 : 2,
      },
    };
  }

  async createShipment(params: {
    orderId: string;
    carrierService: string;
    senderAddress: Record<string, string>;
    receiverAddress: Record<string, string>;
    weightKg: number;
  }): Promise<{ trackingNumber?: string; error?: string }> {
    return { trackingNumber: `BOSTA-${params.orderId}-${Date.now().toString(36).toUpperCase()}` };
  }

  async trackShipment(trackingNumber: string): Promise<{ status?: string; events?: Array<{ timestamp: string; description: string }>; error?: string }> {
    return {
      status: "in_transit",
      events: [
        { timestamp: new Date().toISOString(), description: "Shipment picked up" },
      ],
    };
  }
}
