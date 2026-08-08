import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Client-Info, Apikey",
};

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let result = 0;
  for (let i = 0; i < a.length; i++) {
    result |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return result === 0;
}

async function verifyHMACSignature(payload: string, signature: string, secret: string): Promise<boolean> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    "raw",
    enc.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const expected = await crypto.subtle.sign("HMAC", key, enc.encode(payload));
  const expectedHex = Array.from(new Uint8Array(expected))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return constantTimeEqual(signature, expectedHex);
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 200, headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const url = new URL(req.url);
  const pathSegments = url.pathname.split("/").filter(Boolean);
  const providerKey = pathSegments[pathSegments.length - 1] ?? "";

  if (!providerKey) {
    return jsonResponse({ error: "Missing provider key in URL path" }, 400);
  }

  const rawBody = await req.text();
  let body: Record<string, unknown> = {};
  try {
    body = JSON.parse(rawBody);
  } catch {
    body = { raw: rawBody };
  }

  const signature =
    req.headers.get("X-Signature") ??
    req.headers.get("X-Webhook-Signature") ??
    req.headers.get("X-Bosta-Signature") ??
    req.headers.get("X-Aramex-Signature") ??
    "";

  // Look up the shipping provider by code to get its webhook secret
  const { data: provider } = await supabase
    .from("shipping_providers")
    .select("id, code, name, api_base_url")
    .eq("code", providerKey)
    .eq("is_active", true)
    .maybeSingle();

  if (!provider) {
    return jsonResponse({ error: "Shipping provider not found or inactive" }, 404);
  }

  // The webhook secret is stored as an edge function secret named like SHIPPING_SECRET_{CODE}
  const secretName = `SHIPPING_SECRET_${(provider.code ?? providerKey).toUpperCase().replace(/[^A-Z0-9]/g, "_")}`;
  const webhookSecret = Deno.env.get(secretName) ?? "";

  const isVerified = webhookSecret ? await verifyHMACSignature(rawBody, signature, webhookSecret) : true;

  if (!isVerified) {
    return jsonResponse({ error: "Invalid signature" }, 401);
  }

  // Extract tracking number and new status from the webhook payload
  const trackingNumber = String(
    body.tracking_number ?? body.trackingNumber ?? body.tracking ?? body.order_id ?? body.reference ?? ""
  );
  const newStatus = String(body.status ?? body.event ?? body.orderStatus ?? body.state ?? "").toLowerCase();
  const description = String(body.description ?? body.message ?? body.note ?? "");
  const location = String(body.location ?? body.city ?? body.hub ?? "");
  const eventType = String(body.type ?? body.event_type ?? newStatus ?? "update");

  // Map provider status to our internal status
  const statusMap: Record<string, string> = {
    "pending": "pending",
    "ready": "ready",
    "picked_up": "picked_up",
    "picked": "picked_up",
    "pickup": "picked_up",
    "in_transit": "in_transit",
    "intransit": "in_transit",
    "transit": "in_transit",
    "out_for_delivery": "out_for_delivery",
    "out for delivery": "out_for_delivery",
    "ofd": "out_for_delivery",
    "delivered": "delivered",
    "deliver": "delivered",
    "cancelled": "cancelled",
    "canceled": "cancelled",
    "cancel": "cancelled",
    "returned": "returned",
    "return": "returned",
    "return_to_sender": "returned",
    "failed": "failed",
    "fail": "failed",
    "undelivered": "failed",
    "preparing": "preparing",
    "shipped": "shipped",
  };

  const mappedStatus = statusMap[newStatus] ?? newStatus;

  let result = { received: true, provider: providerKey, event: eventType, tracking: trackingNumber, status: mappedStatus };

  if (trackingNumber && mappedStatus) {
    // Find the shipment by tracking number
    const { data: shipment } = await supabase
      .from("shipments")
      .select("id, status")
      .eq("tracking_number", trackingNumber)
      .maybeSingle();

    if (shipment) {
      // Call the atomic status update RPC
      const { data: rpcResult, error: rpcError } = await supabase.rpc("update_shipment_status", {
        p_shipment_id: shipment.id,
        p_new_status: mappedStatus,
        p_description: description || `Provider update: ${mappedStatus}`,
        p_location: location,
        p_source: "webhook",
        p_actor_role: "system",
        p_metadata: { provider: providerKey, raw_event: eventType } as Record<string, unknown>,
      });

      result = { ...result, updated: rpcError ? false : (rpcResult as { success: boolean })?.success ?? false, error: rpcError?.message };
    } else {
      result = { ...result, updated: false, error: "Shipment not found for tracking number" };
    }
  }

  return jsonResponse(result, 200);

  function jsonResponse(data: Record<string, unknown>, status: number) {
    return new Response(JSON.stringify(data), {
      status,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }
});
