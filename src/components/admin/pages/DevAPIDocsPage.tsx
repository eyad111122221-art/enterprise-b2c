import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, ErrorState } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import { FileText, Download, Code2, Copy, Check } from "lucide-react";

const API_ENDPOINTS = [
  { method: "GET", path: "/api/v1/products", desc: "List products with pagination" },
  { method: "GET", path: "/api/v1/products/{id}", desc: "Get a single product" },
  { method: "POST", path: "/api/v1/products", desc: "Create a product (write scope)" },
  { method: "PUT", path: "/api/v1/products/{id}", desc: "Update a product" },
  { method: "GET", path: "/api/v1/orders", desc: "List orders" },
  { method: "GET", path: "/api/v1/orders/{id}", desc: "Get a single order" },
  { method: "POST", path: "/api/v1/orders", desc: "Create an order" },
  { method: "GET", path: "/api/v1/inventory", desc: "List inventory items" },
  { method: "GET", path: "/api/v1/warehouses", desc: "List warehouses" },
  { method: "GET", path: "/api/v1/customers", desc: "List customers" },
  { method: "GET", path: "/api/v1/customers/{id}", desc: "Get a customer" },
  { method: "GET", path: "/api/v1/merchants", desc: "List merchants" },
  { method: "GET", path: "/api/v1/factories", desc: "List factories" },
  { method: "GET", path: "/api/v1/crm/contacts", desc: "List CRM contacts" },
  { method: "GET", path: "/api/v1/crm/leads", desc: "List CRM leads" },
  { method: "GET", path: "/api/v1/erp/inventory", desc: "ERP inventory" },
  { method: "GET", path: "/api/v1/erp/manufacturing", desc: "ERP manufacturing orders" },
  { method: "GET", path: "/api/v1/marketing/campaigns", desc: "List marketing campaigns" },
  { method: "GET", path: "/api/v1/marketing/coupons", desc: "List coupons" },
  { method: "POST", path: "/api/v1/ai/chat", desc: "AI chat completion" },
  { method: "GET", path: "/api/v1/ai/recommendations", desc: "AI product recommendations" },
  { method: "GET", path: "/api/v1/wallet/balance", desc: "Get wallet balance" },
  { method: "POST", path: "/api/v1/wallet/transfer", desc: "Wallet transfer" },
  { method: "GET", path: "/api/v1/payments", desc: "List payments" },
  { method: "GET", path: "/api/v1/shipping/rates", desc: "Get shipping rates" },
  { method: "GET", path: "/api/v1/bi/summaries", desc: "BI daily summaries" },
  { method: "GET", path: "/api/v1/bi/forecasts", desc: "BI forecasts" },
];

const SDK_LANGUAGES = [
  { key: "javascript", label: "JavaScript", icon: "JS", install: "npm install @easyshopping/sdk", example: `import { EasyShopping } from '@easyshopping/sdk';

const client = new EasyShopping({
  apiKey: 'esk_your_api_key',
  // OR oauthClientId: 'cli_your_client_id'
});

// List products
const products = await client.products.list({ limit: 20 });

// Get a single product
const product = await client.products.get('prod_123');

// Create an order
const order = await client.orders.create({
  items: [{ productId: 'prod_123', quantity: 2 }],
  shippingAddress: { city: 'Cairo' },
});` },
  { key: "typescript", label: "TypeScript", icon: "TS", install: "npm install @easyshopping/sdk", example: `import { EasyShopping, Product, Order } from '@easyshopping/sdk';

const client = new EasyShopping({
  apiKey: process.env.EASYSHOPPING_API_KEY!,
});

const products: Product[] = await client.products.list({ limit: 20 });
const order: Order = await client.orders.create({
  items: [{ productId: 'prod_123', quantity: 2 }],
});` },
  { key: "python", label: "Python", icon: "PY", install: "pip install easyshopping", example: `from easyshopping import EasyShopping

client = EasyShopping(api_key='esk_your_api_key')

# List products
products = client.products.list(limit=20)

# Create an order
order = client.orders.create(
    items=[{'product_id': 'prod_123', 'quantity': 2}],
    shipping_address={'city': 'Cairo'},
)` },
  { key: "php", label: "PHP", icon: "PHP", install: "composer require easyshopping/sdk", example: `<?php
require 'vendor/autoload.php';

use EasyShopping\\Client;

$client = new Client('esk_your_api_key');

// List products
$products = $client->products->list(['limit' => 20]);

// Create an order
$order = $client->orders->create([
    'items' => [['product_id' => 'prod_123', 'quantity' => 2]],
]);` },
];

const METHOD_TONE: Record<string, "primary" | "success" | "warning" | "error"> = {
  GET: "primary", POST: "success", PUT: "warning", DELETE: "error", PATCH: "warning",
};

export default function DevAPIDocsPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const { notify } = useToast();
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";
  const [activeLang, setActiveLang] = useState("javascript");
  const [copied, setCopied] = useState(false);

  if (!isAdmin) return <ErrorState message="Access denied" />;

  const sdk = SDK_LANGUAGES.find((l) => l.key === activeLang) ?? SDK_LANGUAGES[0];

  const copyExample = () => {
    navigator.clipboard.writeText(sdk.example);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div>
      <PageHeader title="API Documentation" description="OpenAPI 3 specification, Swagger-ready interactive docs, code examples, and SDK downloads." />

      {/* API Info Bar */}
      <div className="bg-white rounded-xl border border-secondary-200 p-5 mb-5">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary-50 flex items-center justify-center"><FileText className="w-5 h-5 text-primary-600" /></div>
            <div>
              <p className="font-semibold text-secondary-900">Easy Shopping EG REST API</p>
              <p className="text-xs text-secondary-400">Base URL: https://api.easyshopping.eg &nbsp;|&nbsp; Version: v1 &nbsp;|&nbsp; Format: JSON</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge tone="success">Stable</Badge>
            <Badge tone="primary">OpenAPI 3.1</Badge>
            <Button size="sm" variant="outline" onClick={() => notify("OpenAPI spec downloaded", "success")}><Download className="w-3.5 h-3.5" /> Spec</Button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mb-6">
        {/* Endpoint Reference */}
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <h3 className="font-semibold text-secondary-900 mb-4">Endpoints ({API_ENDPOINTS.length})</h3>
          <div className="space-y-2 max-h-[400px] overflow-y-auto">
            {API_ENDPOINTS.map((ep) => (
              <div key={`${ep.method}-${ep.path}`} className="flex items-center gap-3 py-2 border-b border-secondary-50 last:border-0">
                <Badge tone={METHOD_TONE[ep.method] ?? "neutral"}>{ep.method}</Badge>
                <code className="text-xs font-mono text-secondary-700 flex-1 truncate">{ep.path}</code>
                <span className="text-xs text-secondary-400 truncate max-w-[180px]">{ep.desc}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Authentication */}
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <h3 className="font-semibold text-secondary-900 mb-4">Authentication</h3>
          <div className="space-y-4">
            <div>
              <p className="text-sm font-medium text-secondary-700 mb-2">API Key (Header)</p>
              <div className="bg-secondary-900 rounded-lg p-3">
                <code className="text-xs text-success-400 font-mono">Authorization: Bearer esk_your_api_key</code>
              </div>
            </div>
            <div>
              <p className="text-sm font-medium text-secondary-700 mb-2">OAuth 2.0 Flow</p>
              <div className="bg-secondary-900 rounded-lg p-3 space-y-1">
                <code className="text-xs text-primary-400 font-mono block">GET /oauth/authorize?response_type=code&client_id=cli_xxx</code>
                <code className="text-xs text-accent-400 font-mono block">POST /oauth/token (exchange code for token)</code>
                <code className="text-xs text-warning-400 font-mono block">POST /oauth/token (refresh token)</code>
              </div>
            </div>
            <div>
              <p className="text-sm font-medium text-secondary-700 mb-2">Rate Limiting</p>
              <div className="bg-secondary-50 rounded-lg p-3 text-xs text-secondary-600">
                <p>Default: 60 req/min, 1,000 req/hr, 10,000 req/day</p>
                <p className="mt-1">Burst limit: 10 requests</p>
                <p className="mt-1">Headers: X-RateLimit-Limit, X-RateLimit-Remaining, X-RateLimit-Reset</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* SDK Section */}
      <div className="bg-white rounded-xl border border-secondary-200 p-5">
        <h3 className="font-semibold text-secondary-900 mb-4 flex items-center gap-2">
          <Code2 className="w-4 h-4 text-accent-500" /> SDK & Code Examples
        </h3>

        {/* Language Tabs */}
        <div className="flex gap-2 mb-4 flex-wrap">
          {SDK_LANGUAGES.map((l) => (
            <button key={l.key} onClick={() => setActiveLang(l.key)}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-medium ${activeLang === l.key ? "bg-primary-600 text-white" : "bg-secondary-100 text-secondary-600"}`}>
              <span className="text-xs font-bold">{l.icon}</span> {l.label}
            </button>
          ))}
        </div>

        {/* Install Command */}
        <div className="mb-3">
          <p className="text-xs text-secondary-400 mb-1">Install</p>
          <div className="flex items-center gap-2 bg-secondary-900 rounded-lg p-3">
            <code className="text-xs text-success-400 font-mono flex-1">{sdk.install}</code>
            <Button size="sm" variant="ghost" onClick={() => { navigator.clipboard.writeText(sdk.install); notify("Copied", "success"); }}><Copy className="w-3.5 h-3.5 text-secondary-300" /></Button>
          </div>
        </div>

        {/* Code Example */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <p className="text-xs text-secondary-400">Example</p>
            <Button size="sm" variant="ghost" onClick={copyExample}>{copied ? <><Check className="w-3.5 h-3.5" /> Copied</> : <><Copy className="w-3.5 h-3.5" /> Copy</>}</Button>
          </div>
          <pre className="bg-secondary-900 rounded-lg p-4 overflow-x-auto max-h-[300px]">
            <code className="text-xs text-secondary-100 font-mono whitespace-pre">{sdk.example}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
