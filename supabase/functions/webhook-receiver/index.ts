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

  const url = new URL(req.url);
  const pathSegments = url.pathname.split("/").filter(Boolean);
  const providerKey = pathSegments[pathSegments.length - 1] ?? pathSegments[0] ?? "";

  if (!providerKey) {
    return jsonResponse({ error: "Missing provider key in URL path" }, 400);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const rawBody = await req.text();
  let body: Record<string, unknown> = {};
  try {
    body = JSON.parse(rawBody);
  } catch {
    body = { raw: rawBody };
  }

  const eventType = String(body.type ?? body.event ?? body.orderStatus ?? body.event_type ?? "");

  const signature =
    req.headers.get("X-Signature") ??
    req.headers.get("X-Paymob-Signature") ??
    req.headers.get("Stripe-Signature") ??
    req.headers.get("X-Fawry-Signature") ??
    "";

  const { data: endpoint } = await supabase
    .from("webhook_endpoints")
    .select("*")
    .eq("url_path", providerKey)
    .eq("is_active", true)
    .maybeSingle();

  if (!endpoint) {
    return jsonResponse({ error: "Webhook endpoint not found or inactive" }, 404);
  }

  const isVerified = endpoint.secret
    ? await verifyHMACSignature(rawBody, signature, endpoint.secret)
    : true;

  if (!isVerified) {
    await supabase.from("webhook_logs").insert({
      endpoint_id: endpoint.id,
      provider_key: providerKey,
      event_type: eventType,
      payload: body,
      status: "ignored",
      error_message: "Invalid signature",
      processed_at: new Date().toISOString(),
    });
    return jsonResponse({ error: "Invalid signature" }, 401);
  }

  await supabase.from("webhook_logs").insert({
    endpoint_id: endpoint.id,
    provider_key: providerKey,
    event_type: eventType,
    payload: body,
    status: "processed",
    processed_at: new Date().toISOString(),
  });

  if (eventType) {
    await supabase.from("activity_feed").insert({
      action: `webhook.${providerKey}.${eventType}`,
      description: `Webhook received from ${providerKey}: ${eventType}`,
      metadata: body,
    });
  }

  return jsonResponse({ received: true, provider: providerKey, event: eventType }, 200);

  function jsonResponse(data: Record<string, unknown>, status: number) {
    return new Response(JSON.stringify(data), {
      status,
      headers: { "Content-Type": "application/json", ...corsHeaders },
    });
  }
});
