import { useEffect, useState, useCallback, useMemo } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { OrderStatusBadge, ORDER_STATUSES } from "@/components/orders/OrderStatusBadge";
import OrderTimeline from "@/components/orders/OrderTimeline";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import Modal from "@/components/ui/Modal";
import { Input, Select } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import type { Shipment, OrderModuleType } from "@/lib/types";
import {
  ShoppingBag,
  Banknote,
  Clock,
  Truck,
  PackageCheck,
  XCircle,
  Search,
  Eye,
  RefreshCw,
  User,
  Store,
  Factory,
  PackageOpen,
  BarChart3,
  Inbox,
  type LucideIcon,
} from "lucide-react";

/* ------------------------------------------------------------------ */
/*  Types                                                             */
/* ------------------------------------------------------------------ */

type ModuleFilter = "all" | OrderModuleType;

interface UnifiedOrderRow {
  id: string;
  order_number: string;
  module: OrderModuleType;
  status: string;
  total: number;
  created_at: string;
  buyer: string;
  seller?: string;
  currency_code?: string;
  currency_symbol?: string;
}

interface UnifiedOrderItem {
  id: string;
  product_name: string;
  quantity: number;
  unit_price: number;
  line_total: number;
}

interface OrderDetail {
  subtotal: number;
  tax_amount: number;
  shipping_amount: number;
  total: number;
  discount_amount?: number;
  earnings?: number;
  notes?: string | null;
  payment_method?: string | null;
  payment_status?: string | null;
  shipping_address?: string | null;
}

interface Stats {
  totalOrders: number;
  totalRevenue: number;
  pending: number;
  shipped: number;
  delivered: number;
  cancelled: number;
  revenueByModule: Record<OrderModuleType, number>;
  countByModule: Record<OrderModuleType, number>;
}

/* ------------------------------------------------------------------ */
/*  Raw row shapes returned by each module query (joins included)     */
/* ------------------------------------------------------------------ */

interface CustomerRawRow {
  id: string;
  order_number: string;
  status: string;
  total: number;
  created_at: string;
  customer: { email: string; full_name: string | null } | null;
  currency: { code: string; symbol: string } | null;
}

interface FactoryRawRow {
  id: string;
  order_number: string;
  buyer_name: string | null;
  status: string;
  total: number;
  created_at: string;
  factory: { company_name: string | null } | null;
}

interface MerchantRawRow {
  id: string;
  order_number: string;
  status: string;
  total: number;
  created_at: string;
  merchant: { company_name: string | null } | null;
  factory: { company_name: string | null } | null;
}

interface DropshipperRawRow {
  id: string;
  order_number: string;
  customer_name: string;
  status: string;
  total: number;
  created_at: string;
  dropshipper: { company_name: string | null } | null;
}

/* ------------------------------------------------------------------ */
/*  Constants & helpers                                               */
/* ------------------------------------------------------------------ */

const MODULES: OrderModuleType[] = ["customer", "factory", "merchant", "dropshipper"];

const TABLE_FOR_MODULE: Record<OrderModuleType, string> = {
  customer: "customer_orders",
  factory: "factory_orders",
  merchant: "merchant_orders",
  dropshipper: "dropshipper_orders",
};

const ITEMS_TABLE_FOR_MODULE: Record<OrderModuleType, string> = {
  customer: "customer_order_items",
  factory: "factory_order_items",
  merchant: "merchant_order_items",
  dropshipper: "dropshipper_order_items",
};

const STATUS_LABEL_KEY: Record<string, string> = {
  pending: "order.statusPending",
  confirmed: "order.statusConfirmed",
  processing: "order.statusProcessing",
  shipped: "order.statusShipped",
  delivered: "order.statusDelivered",
  cancelled: "order.statusCancelled",
  returned: "order.statusReturned",
};

const SHIPMENT_STATUS_KEY: Record<string, string> = {
  preparing: "order.shipmentPreparing",
  shipped: "order.shipmentShipped",
  in_transit: "order.shipmentInTransit",
  delivered: "order.shipmentDelivered",
  failed: "order.shipmentFailed",
};

const SHIPMENT_STATUS_TONE: Record<string, "neutral" | "primary" | "success" | "warning" | "error" | "accent"> = {
  preparing: "warning",
  shipped: "primary",
  in_transit: "accent",
  delivered: "success",
  failed: "error",
};

interface ModuleConfig {
  tone: "primary" | "accent" | "success" | "warning";
  icon: LucideIcon;
  tabKey: string;
  shortEn: string;
  shortAr: string;
}

const MODULE_CONFIG: Record<OrderModuleType, ModuleConfig> = {
  customer: { tone: "primary", icon: User, tabKey: "order.customerOrders", shortEn: "Customer", shortAr: "عميل" },
  factory: { tone: "accent", icon: Factory, tabKey: "order.factoryOrders", shortEn: "Factory", shortAr: "مصنع" },
  merchant: { tone: "success", icon: Store, tabKey: "order.merchantOrders", shortEn: "Merchant", shortAr: "تاجر" },
  dropshipper: { tone: "warning", icon: PackageOpen, tabKey: "order.dropshipperOrders", shortEn: "Dropshipper", shortAr: "موزع" },
};

const PER_MODULE_LIMIT = 200;

/* ------------------------------------------------------------------ */
/*  Row mappers                                                       */
/* ------------------------------------------------------------------ */

const mapCustomer = (r: CustomerRawRow): UnifiedOrderRow => ({
  id: r.id,
  order_number: r.order_number,
  module: "customer",
  status: r.status,
  total: Number(r.total ?? 0),
  created_at: r.created_at,
  buyer: r.customer?.email ?? "—",
  seller: undefined,
  currency_code: r.currency?.code ?? undefined,
  currency_symbol: r.currency?.symbol ?? undefined,
});

const mapFactory = (r: FactoryRawRow): UnifiedOrderRow => ({
  id: r.id,
  order_number: r.order_number,
  module: "factory",
  status: r.status,
  total: Number(r.total ?? 0),
  created_at: r.created_at,
  buyer: r.buyer_name ?? "—",
  seller: r.factory?.company_name ?? undefined,
});

const mapMerchant = (r: MerchantRawRow): UnifiedOrderRow => ({
  id: r.id,
  order_number: r.order_number,
  module: "merchant",
  status: r.status,
  total: Number(r.total ?? 0),
  created_at: r.created_at,
  buyer: r.merchant?.company_name ?? "—",
  seller: r.factory?.company_name ?? undefined,
});

const mapDropshipper = (r: DropshipperRawRow): UnifiedOrderRow => ({
  id: r.id,
  order_number: r.order_number,
  module: "dropshipper",
  status: r.status,
  total: Number(r.total ?? 0),
  created_at: r.created_at,
  buyer: r.customer_name ?? "—",
  seller: r.dropshipper?.company_name ?? undefined,
});

/* ================================================================== */
/*  Component                                                         */
/* ================================================================== */

export default function OrderMonitoringPage() {
  const { profile } = useAuth();
  const { t, lang, dir } = useLang();
  const { notify } = useToast();

  const [rows, setRows] = useState<UnifiedOrderRow[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const [moduleFilter, setModuleFilter] = useState<ModuleFilter>("all");
  const [statusFilter, setStatusFilter] = useState<string>("");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");

  const [viewOrder, setViewOrder] = useState<UnifiedOrderRow | null>(null);
  const [detail, setDetail] = useState<{
    loading: boolean;
    order: OrderDetail | null;
    items: UnifiedOrderItem[];
    shipments: Shipment[];
  }>({ loading: false, order: null, items: [], shipments: [] });

  /* ----------------------------- helpers ---------------------------- */

  const L = useCallback((en: string, ar: string) => (lang === "ar" ? ar : en), [lang]);
  const numFmt = useCallback(
    (v: number) => new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US").format(v),
    [lang],
  );
  const money = useCallback(
    (v: number, symbol?: string) => `${numFmt(v)}${symbol ? ` ${symbol}` : ""}`,
    [numFmt],
  );
  const dateFmt = useCallback(
    (d: string) =>
      new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-US", {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(d)),
    [lang],
  );

  /* ------------------------------ load ------------------------------ */

  const load = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      // Parallel queries across all four module order tables (with joins).
      const [cRes, fRes, mRes, dRes] = await Promise.all([
        supabase
          .from("customer_orders")
          .select("*, customer:profiles!customer_id(email, full_name), currency:currencies(code, symbol)")
          .order("created_at", { ascending: false })
          .limit(PER_MODULE_LIMIT),
        supabase
          .from("factory_orders")
          .select("*, factory:profiles!factory_id(company_name)")
          .order("created_at", { ascending: false })
          .limit(PER_MODULE_LIMIT),
        supabase
          .from("merchant_orders")
          .select("*, merchant:profiles!merchant_id(company_name), factory:profiles!factory_id(company_name)")
          .order("created_at", { ascending: false })
          .limit(PER_MODULE_LIMIT),
        supabase
          .from("dropshipper_orders")
          .select("*, dropshipper:profiles!dropshipper_id(company_name)")
          .order("created_at", { ascending: false })
          .limit(PER_MODULE_LIMIT),
      ]);

      const results = [cRes, fRes, mRes, dRes];
      const errs = results.filter((r) => r.error).map((r) => r.error!.message);

      if (errs.length && results.every((r) => r.error)) {
        setError(errs[0]);
        setRows([]);
        setStats(null);
        setLoading(false);
        setRefreshing(false);
        return;
      }
      if (errs.length) notify(errs[0], "error");

      const customerRows = ((cRes.data as CustomerRawRow[] | null) ?? []).map(mapCustomer);
      const factoryRows = ((fRes.data as FactoryRawRow[] | null) ?? []).map(mapFactory);
      const merchantRows = ((mRes.data as MerchantRawRow[] | null) ?? []).map(mapMerchant);
      const dropshipperRows = ((dRes.data as DropshipperRawRow[] | null) ?? []).map(mapDropshipper);

      const merged = [...customerRows, ...factoryRows, ...merchantRows, ...dropshipperRows].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime(),
      );
      setRows(merged);

      const sum = (arr: UnifiedOrderRow[]) => arr.reduce((acc, r) => acc + r.total, 0);
      setStats({
        totalOrders: merged.length,
        totalRevenue: sum(merged),
        pending: merged.filter((r) => r.status === "pending").length,
        shipped: merged.filter((r) => r.status === "shipped").length,
        delivered: merged.filter((r) => r.status === "delivered").length,
        cancelled: merged.filter((r) => r.status === "cancelled").length,
        revenueByModule: {
          customer: sum(customerRows),
          factory: sum(factoryRows),
          merchant: sum(merchantRows),
          dropshipper: sum(dropshipperRows),
        },
        countByModule: {
          customer: customerRows.length,
          factory: factoryRows.length,
          merchant: merchantRows.length,
          dropshipper: dropshipperRows.length,
        },
      });

      setLoading(false);
      setRefreshing(false);
    },
    [notify],
  );

  useEffect(() => {
    load();
  }, [load]);

  /* --------------------- search debounce (300ms) -------------------- */

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(timer);
  }, [search]);

  /* --------------------------- filtered rows ------------------------ */

  const filtered = useMemo(() => {
    let r = rows;
    if (moduleFilter !== "all") r = r.filter((o) => o.module === moduleFilter);
    if (statusFilter) r = r.filter((o) => o.status === statusFilter);
    const q = debouncedSearch.trim().toLowerCase();
    if (q) {
      r = r.filter(
        (o) =>
          o.order_number.toLowerCase().includes(q) ||
          o.buyer.toLowerCase().includes(q) ||
          (o.seller ?? "").toLowerCase().includes(q),
      );
    }
    return r;
  }, [rows, moduleFilter, statusFilter, debouncedSearch]);

  /* --------------------------- open order --------------------------- */

  const openOrder = useCallback(
    async (row: UnifiedOrderRow) => {
      setViewOrder(row);
      setDetail({ loading: true, order: null, items: [], shipments: [] });

      const table = TABLE_FOR_MODULE[row.module];
      const itemsTable = ITEMS_TABLE_FOR_MODULE[row.module];

      const [orderRes, itemsRes, shipRes] = await Promise.all([
        supabase.from(table).select("*").eq("id", row.id).maybeSingle(),
        supabase
          .from(itemsTable)
          .select("*")
          .eq("order_id", row.id)
          .order("created_at", { ascending: true }),
        supabase
          .from("shipments")
          .select("*")
          .eq("order_type", row.module)
          .eq("order_id", row.id)
          .order("created_at", { ascending: false }),
      ]);

      if (orderRes.error) notify(orderRes.error.message, "error");
      if (itemsRes.error) notify(itemsRes.error.message, "error");
      if (shipRes.error) notify(shipRes.error.message, "error");

      const ord = orderRes.data as Record<string, unknown> | null;
      const orderDetail: OrderDetail | null = ord
        ? {
            subtotal: Number(ord.subtotal ?? 0),
            tax_amount: Number(ord.tax_amount ?? 0),
            shipping_amount: Number(ord.shipping_amount ?? 0),
            total: Number(ord.total ?? 0),
            discount_amount:
              ord.discount_amount != null ? Number(ord.discount_amount) : undefined,
            earnings: ord.earnings != null ? Number(ord.earnings) : undefined,
            notes: (ord.notes as string | null) ?? null,
            payment_method: (ord.payment_method as string | null) ?? null,
            payment_status: (ord.payment_status as string | null) ?? null,
            shipping_address: (ord.shipping_address as string | null) ?? null,
          }
        : null;

      const items: UnifiedOrderItem[] = ((itemsRes.data as Record<string, unknown>[] | null) ?? []).map(
        (it) => ({
          id: String(it.id),
          product_name: String(it.product_name ?? ""),
          quantity: Number(it.quantity ?? 0),
          unit_price: Number(
            (it.unit_price as number | undefined) ??
              (it.retail_price as number | undefined) ??
              0,
          ),
          line_total: Number(it.line_total ?? 0),
        }),
      );

      setDetail({
        loading: false,
        order: orderDetail,
        items,
        shipments: (shipRes.data as Shipment[] | null) ?? [],
      });
    },
    [notify],
  );

  const closeOrder = useCallback(() => {
    setViewOrder(null);
    setDetail({ loading: false, order: null, items: [], shipments: [] });
  }, []);

  /* ------------------------------ guard ----------------------------- */

  if (profile && profile.role !== "admin" && profile.role !== "super_admin") {
    return (
      <div>
        <PageHeader title={t("order.adminMonitoring")} description={t("order.adminMonitoringSub")} />
        <ErrorState message={t("error.generic")} />
      </div>
    );
  }

  /* ----------------------------- derived ---------------------------- */

  const statCards: {
    label: string;
    value: string;
    icon: LucideIcon;
    tone: "primary" | "success" | "warning" | "error";
  }[] = [
    {
      label: t("order.totalOrdersAll"),
      value: stats ? numFmt(stats.totalOrders) : "0",
      icon: ShoppingBag,
      tone: "primary",
    },
    {
      label: t("order.totalRevenue"),
      value: stats ? numFmt(stats.totalRevenue) : "0",
      icon: Banknote,
      tone: "success",
    },
    {
      label: t("order.pendingCount"),
      value: stats ? numFmt(stats.pending) : "0",
      icon: Clock,
      tone: "warning",
    },
    {
      label: t("order.shippedCount"),
      value: stats ? numFmt(stats.shipped) : "0",
      icon: Truck,
      tone: "primary",
    },
    {
      label: t("order.deliveredCount"),
      value: stats ? numFmt(stats.delivered) : "0",
      icon: PackageCheck,
      tone: "success",
    },
    {
      label: t("order.cancelledCount"),
      value: stats ? numFmt(stats.cancelled) : "0",
      icon: XCircle,
      tone: "error",
    },
  ];

  const tabs: { id: ModuleFilter; label: string; count: number }[] = [
    { id: "all", label: t("order.allOrders"), count: rows.length },
    ...MODULES.map((m) => ({
      id: m as ModuleFilter,
      label: t(MODULE_CONFIG[m].tabKey),
      count: rows.filter((r) => r.module === m).length,
    })),
  ];

  const statusOptions = [
    { value: "", label: t("common.all") },
    ...ORDER_STATUSES.map((s) => ({
      value: s,
      label: t(STATUS_LABEL_KEY[s] ?? "order.statusPending"),
    })),
  ];

  const maxRevenue = Math.max(
    ...(stats ? Object.values(stats.revenueByModule) : [0]),
    1,
  );

  const moduleBadge = (m: OrderModuleType) => {
    const cfg = MODULE_CONFIG[m];
    const Icon = cfg.icon;
    return (
      <Badge tone={cfg.tone} className="whitespace-nowrap capitalize">
        <Icon className="w-3 h-3" />
        {L(cfg.shortEn, cfg.shortAr)}
      </Badge>
    );
  };

  const shipmentBadge = (status: string) => {
    const key = SHIPMENT_STATUS_KEY[status] ?? "order.shipmentPreparing";
    const tone = SHIPMENT_STATUS_TONE[status] ?? "neutral";
    return <Badge tone={tone}>{t(key)}</Badge>;
  };

  /* ------------------------------ render ---------------------------- */

  return (
    <div className="space-y-6">
      <PageHeader
        title={t("order.adminMonitoring")}
        description={t("order.adminMonitoringSub")}
        action={
          <Button
            variant="outline"
            size="sm"
            onClick={() => load(true)}
            loading={refreshing}
          >
            <RefreshCw className="w-4 h-4" />
            {t("common.retry")}
          </Button>
        }
      />

      {/* ----------------------- Stat cards ----------------------- */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        {statCards.map((c) => {
          const toneBg =
            c.tone === "warning"
              ? "bg-warning-50 text-warning-600"
              : c.tone === "success"
                ? "bg-success-50 text-success-600"
                : c.tone === "error"
                  ? "bg-error-50 text-error-600"
                  : "bg-primary-50 text-primary-600";
          return (
            <div
              key={c.label}
              className="bg-white rounded-xl border border-secondary-200 p-4 animate-fade-in"
            >
              <div className="flex items-center justify-between">
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center ${toneBg}`}>
                  <c.icon className="w-4.5 h-4.5" />
                </div>
              </div>
              <p className="text-2xl font-700 text-secondary-900 mt-3">
                {loading ? <span className="skeleton inline-block w-12 h-7" /> : c.value}
              </p>
              <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide mt-0.5">
                {c.label}
              </p>
            </div>
          );
        })}
      </div>

      {/* --------------------- Revenue by module ------------------- */}
      <div className="bg-white rounded-xl border border-secondary-200 p-5">
        <div className="flex items-center gap-2 mb-4">
          <BarChart3 className="w-4.5 h-4.5 text-primary-600" />
          <h2 className="font-700 text-secondary-900">{t("order.revenueByModule")}</h2>
        </div>
        <div className="space-y-3">
          {MODULES.map((m) => {
            const cfg = MODULE_CONFIG[m];
            const Icon = cfg.icon;
            const rev = stats?.revenueByModule[m] ?? 0;
            const pct = Math.round((rev / maxRevenue) * 100);
            const barColor =
              cfg.tone === "warning"
                ? "bg-warning-500"
                : cfg.tone === "success"
                  ? "bg-success-500"
                  : cfg.tone === "accent"
                    ? "bg-accent-500"
                    : "bg-primary-500";
            return (
              <div key={m} className="flex items-center gap-3">
                <div className="flex items-center gap-2 w-32 shrink-0">
                  <Icon className="w-4 h-4 text-secondary-500" />
                  <span className="text-sm font-600 text-secondary-700 truncate">
                    {t(cfg.tabKey)}
                  </span>
                </div>
                <div className="flex-1 h-7 bg-secondary-100 rounded-lg overflow-hidden">
                  <div
                    className={`h-full ${barColor} rounded-lg transition-all duration-500 ${
                      dir === "rtl" ? "mr-auto" : ""
                    }`}
                    style={{ width: `${Math.max(pct, rev > 0 ? 4 : 0)}%` }}
                  />
                </div>
                <span className="text-sm font-700 text-secondary-900 w-28 text-end shrink-0 tabular-nums">
                  {loading ? <span className="skeleton inline-block w-16 h-4" /> : numFmt(rev)}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* ----------------------- Module tabs ---------------------- */}
      <div className="flex flex-wrap gap-2">
        {tabs.map((tab) => {
          const active = moduleFilter === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setModuleFilter(tab.id)}
              className={`inline-flex items-center gap-2 px-3.5 h-9 rounded-lg text-sm font-600 transition-all ${
                active
                  ? "bg-primary-600 text-white shadow-sm"
                  : "bg-white border border-secondary-200 text-secondary-700 hover:border-primary-300 hover:bg-primary-50"
              }`}
            >
              {tab.label}
              <span
                className={`text-xs px-1.5 py-0.5 rounded-full ${
                  active ? "bg-white/20" : "bg-secondary-100 text-secondary-500"
                }`}
              >
                {tab.count}
              </span>
            </button>
          );
        })}
      </div>

      {/* ------------------------ Filters -------------------------- */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search
            className={`absolute top-1/2 -translate-y-1/2 w-4 h-4 text-secondary-400 ${
              dir === "rtl" ? "right-3" : "left-3"
            }`}
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("order.searchOrders")}
            className={dir === "rtl" ? "pr-10 pl-3" : "pl-10 pr-3"}
          />
        </div>
        <div className="sm:w-56">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            options={statusOptions}
          />
        </div>
      </div>

      {/* ------------------------- Table --------------------------- */}
      <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
        {loading ? (
          <div className="p-4">
            <TableSkeleton rows={6} cols={7} />
          </div>
        ) : error ? (
          <ErrorState message={error} />
        ) : filtered.length === 0 ? (
          <EmptyState
            title={t("order.noOrdersFound")}
            message={
              debouncedSearch || statusFilter || moduleFilter !== "all"
                ? L("Try adjusting your filters.", "جرّب تعديل عوامل التصفية.")
                : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-200 bg-secondary-50/60 text-start">
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("order.orderModule")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {L("Order #", "رقم الطلب")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("order.orderBuyer")} / {t("order.orderSeller")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("common.status")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {t("order.orderValue")}
                  </th>
                  <th className="px-4 py-3 font-600 text-secondary-500 uppercase text-xs tracking-wide whitespace-nowrap">
                    {L("Date", "التاريخ")}
                  </th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((o) => (
                  <tr
                    key={`${o.module}-${o.id}`}
                    className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50"
                  >
                    <td className="px-4 py-3">{moduleBadge(o.module)}</td>
                    <td className="px-4 py-3">
                      <span className="font-600 text-secondary-900">{o.order_number}</span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-600 text-secondary-900 truncate max-w-[180px]">
                        {o.buyer}
                      </p>
                      {o.seller && (
                        <p className="text-xs text-secondary-400 truncate max-w-[180px]">
                          {o.seller}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <OrderStatusBadge status={o.status} />
                    </td>
                    <td className="px-4 py-3 font-600 text-secondary-900 tabular-nums whitespace-nowrap">
                      {money(o.total, o.currency_symbol)}
                    </td>
                    <td className="px-4 py-3 text-secondary-500 whitespace-nowrap">
                      {dateFmt(o.created_at)}
                    </td>
                    <td className="px-4 py-3 text-end">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => openOrder(o)}
                        className="text-primary-600 hover:bg-primary-50"
                      >
                        <Eye className="w-4 h-4" />
                        {t("order.viewOrder")}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ----------------------- Order modal ---------------------- */}
      <Modal
        open={!!viewOrder}
        title={viewOrder ? viewOrder.order_number : ""}
        description={viewOrder ? t(MODULE_CONFIG[viewOrder.module].tabKey) : undefined}
        onClose={closeOrder}
        size="xl"
        footer={
          <Button variant="outline" onClick={closeOrder}>
            {t("common.close")}
          </Button>
        }
      >
        {viewOrder && (
          <div className="space-y-6">
            {/* Order details */}
            <section>
              <h3 className="font-700 text-secondary-900 mb-3">
                {L("Order Details", "تفاصيل الطلب")}
              </h3>
              {detail.loading ? (
                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="skeleton h-16 rounded-lg" />
                  ))}
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                    <DetailCell
                      label={L("Order #", "رقم الطلب")}
                      value={viewOrder.order_number}
                    />
                    <DetailCell label={t("common.status")}>
                      <OrderStatusBadge status={viewOrder.status} />
                    </DetailCell>
                    <DetailCell
                      label={L("Date", "التاريخ")}
                      value={dateFmt(viewOrder.created_at)}
                    />
                    <DetailCell
                      label={t("order.orderModule")}
                    >
                      {moduleBadge(viewOrder.module)}
                    </DetailCell>
                    <DetailCell label={t("order.orderBuyer")} value={viewOrder.buyer} />
                    <DetailCell
                      label={t("order.orderSeller")}
                      value={viewOrder.seller ?? "—"}
                    />
                    {detail.order?.payment_method && (
                      <DetailCell
                        label={L("Payment Method", "طريقة الدفع")}
                        value={String(detail.order.payment_method).toUpperCase()}
                      />
                    )}
                    {detail.order?.payment_status && (
                      <DetailCell
                        label={L("Payment Status", "حالة الدفع")}
                        value={String(detail.order.payment_status)}
                      />
                    )}
                  </div>

                  {detail.order && (
                    <div className="bg-secondary-50 rounded-xl p-4 space-y-2">
                      <FinancialRow
                        label={L("Subtotal", "المجموع الفرعي")}
                        value={numFmt(detail.order.subtotal)}
                      />
                      {detail.order.discount_amount != null &&
                        detail.order.discount_amount > 0 && (
                          <FinancialRow
                            label={t("order.discount")}
                            value={`- ${numFmt(detail.order.discount_amount)}`}
                          />
                        )}
                      <FinancialRow
                        label={t("order.tax")}
                        value={numFmt(detail.order.tax_amount)}
                      />
                      <FinancialRow
                        label={L("Shipping", "الشحن")}
                        value={numFmt(detail.order.shipping_amount)}
                      />
                      {detail.order.earnings != null && (
                        <FinancialRow
                          label={L("Earnings", "الأرباح")}
                          value={numFmt(detail.order.earnings)}
                        />
                      )}
                      <div className="border-t border-secondary-200 pt-2 mt-1">
                        <FinancialRow
                          label={L("Total", "الإجمالي")}
                          value={money(detail.order.total, viewOrder.currency_symbol)}
                          bold
                        />
                      </div>
                    </div>
                  )}

                  {detail.order?.shipping_address && (
                    <div className="mt-3">
                      <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide mb-1">
                        {L("Shipping Address", "عنوان الشحن")}
                      </p>
                      <p className="text-sm text-secondary-700">
                        {detail.order.shipping_address}
                      </p>
                    </div>
                  )}
                  {detail.order?.notes && (
                    <div className="mt-3">
                      <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide mb-1">
                        {L("Notes", "ملاحظات")}
                      </p>
                      <p className="text-sm text-secondary-700">{detail.order.notes}</p>
                    </div>
                  )}
                </>
              )}
            </section>

            {/* Order items */}
            <section>
              <h3 className="font-700 text-secondary-900 mb-3">
                {L("Order Items", "عناصر الطلب")}
              </h3>
              {detail.loading ? (
                <div className="space-y-2">
                  {Array.from({ length: 3 }).map((_, i) => (
                    <div key={i} className="skeleton h-10 rounded-lg" />
                  ))}
                </div>
              ) : detail.items.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-8 text-center">
                  <div className="w-12 h-12 rounded-xl bg-secondary-100 flex items-center justify-center mb-3">
                    <Inbox className="w-6 h-6 text-secondary-400" />
                  </div>
                  <p className="text-sm text-secondary-400">{L("No items.", "لا توجد عناصر.")}</p>
                </div>
              ) : (
                <div className="overflow-x-auto scrollbar-thin border border-secondary-200 rounded-xl">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-secondary-200 bg-secondary-50/60 text-start">
                        <th className="px-3 py-2.5 font-600 text-secondary-500 uppercase text-xs">
                          {t("common.name")}
                        </th>
                        <th className="px-3 py-2.5 font-600 text-secondary-500 uppercase text-xs text-end">
                          {L("Qty", "الكمية")}
                        </th>
                        <th className="px-3 py-2.5 font-600 text-secondary-500 uppercase text-xs text-end">
                          {L("Unit Price", "سعر الوحدة")}
                        </th>
                        <th className="px-3 py-2.5 font-600 text-secondary-500 uppercase text-xs text-end">
                          {L("Line Total", "إجمالي السطر")}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.items.map((it) => (
                        <tr
                          key={it.id}
                          className="border-b border-secondary-100 last:border-0"
                        >
                          <td className="px-3 py-2.5 font-600 text-secondary-900">
                            {it.product_name}
                          </td>
                          <td className="px-3 py-2.5 text-end tabular-nums text-secondary-700">
                            {numFmt(it.quantity)}
                          </td>
                          <td className="px-3 py-2.5 text-end tabular-nums text-secondary-700">
                            {money(it.unit_price, viewOrder.currency_symbol)}
                          </td>
                          <td className="px-3 py-2.5 text-end tabular-nums font-600 text-secondary-900">
                            {money(it.line_total, viewOrder.currency_symbol)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            {/* Shipments */}
            <section>
              <h3 className="font-700 text-secondary-900 mb-3">{t("order.shipments")}</h3>
              {detail.loading ? (
                <div className="skeleton h-16 rounded-lg" />
              ) : detail.shipments.length === 0 ? (
                <p className="text-sm text-secondary-400">{t("order.noShipments")}</p>
              ) : (
                <div className="space-y-2">
                  {detail.shipments.map((sh) => (
                    <div
                      key={sh.id}
                      className="flex flex-wrap items-center gap-3 p-3 rounded-lg border border-secondary-200 bg-white"
                    >
                      <div className="flex items-center gap-2 shrink-0">
                        <Truck className="w-4 h-4 text-secondary-400" />
                        <span className="font-600 text-secondary-900">
                          {sh.shipment_number}
                        </span>
                      </div>
                      <span className="text-sm text-secondary-500">
                        {t("order.carrier")}: {sh.carrier ?? "—"}
                      </span>
                      <span className="text-sm text-secondary-500">
                        {t("order.trackingNumber")}: {sh.tracking_number ?? "—"}
                      </span>
                      {shipmentBadge(sh.status)}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Timeline */}
            <section>
              <h3 className="font-700 text-secondary-900 mb-3">{t("order.timeline")}</h3>
              <OrderTimeline orderType={viewOrder.module} orderId={viewOrder.id} />
            </section>
          </div>
        )}
      </Modal>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/*  Small presentational helpers (file-local)                         */
/* ------------------------------------------------------------------ */

function DetailCell({
  label,
  value,
  children,
}: {
  label: string;
  value?: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="bg-secondary-50 rounded-lg px-3 py-2.5">
      <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide">{label}</p>
      {value != null ? (
        <p className="text-sm font-600 text-secondary-900 mt-0.5 truncate">{value}</p>
      ) : (
        <div className="mt-0.5">{children}</div>
      )}
    </div>
  );
}

function FinancialRow({
  label,
  value,
  bold,
}: {
  label: string;
  value: string;
  bold?: boolean;
}) {
  return (
    <div className="flex items-center justify-between">
      <span className={`text-sm ${bold ? "font-700 text-secondary-900" : "font-500 text-secondary-600"}`}>
        {label}
      </span>
      <span
        className={`text-sm tabular-nums ${bold ? "font-700 text-secondary-900 text-base" : "font-600 text-secondary-700"}`}
      >
        {value}
      </span>
    </div>
  );
}
