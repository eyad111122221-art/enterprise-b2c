import type { ShippingAdapter, ShipmentRate } from "@/lib/types";

export class AramexAdapter implements ShippingAdapter {
  readonly key = "aramex";

  async calculateRate(params: {
    weightKg: number;
    distanceKm?: number;
    service?: string;
    destinationCity?: string;
  }): Promise<{ rate?: ShipmentRate; error?: string }> {
    const baseCost = 50;
    const perKg = 10;
    const expressMultiplier = params.service === "express" ? 1.8 : 1;
    const internationalExtra = params.service === "international" ? 40 : 0;
    const cost = (baseCost + perKg * params.weightKg) * expressMultiplier + internationalExtra;
    return {
      rate: {
        carrier: this.key,
        service: params.service ?? "standard",
        cost: Math.round(cost * 100) / 100,
        currency: "EGP",
        estimated_days: params.service === "international" ? 7 : params.service === "express" ? 1 : 3,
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
    return { trackingNumber: `ARAMEX-${params.orderId}-${Date.now().toString(36).toUpperCase()}` };
  }

  async trackShipment(trackingNumber: string): Promise<{ status?: string; events?: Array<{ timestamp: string; description: string }>; error?: string }> {
    return {
      status: "in_transit",
      events: [
        { timestamp: new Date().toISOString(), description: "Shipment picked up from origin" },
      ],
    };
  }
}
