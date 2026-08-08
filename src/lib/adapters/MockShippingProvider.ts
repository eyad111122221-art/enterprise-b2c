import type { ShippingAdapter, ShipmentRate } from "@/lib/types";

/**
 * Mock shipping provider for development and testing.
 * Generates deterministic tracking numbers and simulated tracking events.
 * Real Egyptian providers (Bosta, Aramex, Mylerz, etc.) can be added later
 * by implementing the ShippingAdapter interface without changing core logic.
 */
export class MockShippingProvider implements ShippingAdapter {
  readonly key = "mock";

  async calculateRate(params: {
    weightKg: number;
    distanceKm?: number;
    service?: string;
    destinationCity?: string;
  }): Promise<{ rate?: ShipmentRate; error?: string }> {
    const baseCost = 25;
    const perKg = 4;
    const expressMultiplier = params.service === "express" ? 1.4 : 1;
    const sameDayExtra = params.service === "same_day" ? 15 : 0;
    const cost = (baseCost + perKg * params.weightKg) * expressMultiplier + sameDayExtra;
    return {
      rate: {
        carrier: this.key,
        service: params.service ?? "standard",
        cost: Math.round(cost * 100) / 100,
        currency: "EGP",
        estimated_days: params.service === "same_day" ? 0 : params.service === "express" ? 1 : 3,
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
    return {
      trackingNumber: `MOCK-${params.orderId.slice(0, 8).toUpperCase()}-${Date.now().toString(36).toUpperCase()}`,
    };
  }

  async trackShipment(trackingNumber: string): Promise<{ status?: string; events?: Array<{ timestamp: string; description: string }>; error?: string }> {
    const now = new Date();
    return {
      status: "in_transit",
      events: [
        { timestamp: new Date(now.getTime() - 86400000).toISOString(), description: "Shipment created" },
        { timestamp: new Date(now.getTime() - 43200000).toISOString(), description: "Picked up from sender" },
        { timestamp: new Date(now.getTime() - 21600000).toISOString(), description: "Arrived at sorting facility" },
        { timestamp: now.toISOString(), description: `In transit — tracking ${trackingNumber}` },
      ],
    };
  }
}
