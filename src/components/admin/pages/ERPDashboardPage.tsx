import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { PageHeader, ErrorState, EmptyState } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import { Package, ShoppingCart, Factory, ClipboardCheck, AlertTriangle, TrendingDown, DollarSign, Boxes } from "lucide-react";
import type { ERPStockLevelRow, ERPPurchaseOrderRow, ERPProductionOrderRow, ERPInspectionRow, ERPWarehouseRow } from "@/lib/types";

export default function ERPDashboardPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [stock, setStock] = useState<ERPStockLevelRow[]>([]);
  const [pos, setPOs] = useState<ERPPurchaseOrderRow[]>([]);
  const [productions, setProductions] = useState<ERPProductionOrderRow[]>([]);
  const [inspections, setInspections] = useState<ERPInspectionRow[]>([]);
  const [warehouses, setWarehouses] = useState<ERPWarehouseRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const [stockRes, poRes, prodRes, inspRes, whRes] = await Promise.all([
      supabase.from("erp_stock_levels").select("*").limit(500),
      supabase.from("erp_purchase_orders").select("*").limit(200),
      supabase.from("erp_production_orders").select("*").limit(200),
      supabase.from("erp_inspections").select("*").limit(200),
      supabase.from("erp_warehouses").select("*").eq("is_active", true).limit(50),
    ]);
    setStock((stockRes.data as ERPStockLevelRow[]) ?? []);
    setPOs((poRes.data as ERPPurchaseOrderRow[]) ?? []);
    setProductions((prodRes.data as ERPProductionOrderRow[]) ?? []);
    setInspections((inspRes.data as ERPInspectionRow[]) ?? []);
    setWarehouses((whRes.data as ERPWarehouseRow[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  if (!isAdmin) return <ErrorState message="Access denied" />;

  const lowStockItems = stock.filter((s) => Number(s.quantity) <= Number(s.low_stock_threshold) && Number(s.low_stock_threshold) > 0);
  const totalStockValue = stock.reduce((sum, s) => sum + Number(s.quantity) * Number(s.unit_cost), 0);
  const openPOs = pos.filter((p) => p.status === "sent" || p.status === "partially_received").length;
  const poTotalValue = pos.reduce((sum, p) => sum + Number(p.total), 0);
  const activeProductions = productions.filter((p) => p.status === "released" || p.status === "in_progress").length;
  const failedInspections = inspections.filter((i) => i.status === "failed").length;
  const pendingInspections = inspections.filter((i) => i.status === "pending").length;

  const stats = [
    { label: "Warehouses", value: warehouses.length, icon: Boxes, color: "text-primary-600 bg-primary-50" },
    { label: "Stock Value", value: `EGP ${totalStockValue.toLocaleString()}`, icon: DollarSign, color: "text-success-600 bg-success-50" },
    { label: "Open POs", value: openPOs, icon: ShoppingCart, color: "text-accent-600 bg-accent-50" },
    { label: "Active Productions", value: activeProductions, icon: Factory, color: "text-warning-600 bg-warning-50" },
    { label: "Pending Inspections", value: pendingInspections, icon: ClipboardCheck, color: "text-secondary-600 bg-secondary-100" },
    { label: "Low Stock Items", value: lowStockItems.length, icon: AlertTriangle, color: "text-error-600 bg-error-50" },
  ];

  return (
    <div>
      <PageHeader title="ERP Dashboard" description="Unified view of inventory, purchasing, manufacturing, and quality control." />

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-28 rounded-xl" />)}
        </div>
      ) : (
        <>
          {/* Alerts */}
          {(lowStockItems.length > 0 || failedInspections > 0) && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
              {lowStockItems.length > 0 && (
                <div className="flex items-center gap-3 bg-error-50 border border-error-200 rounded-xl p-4">
                  <AlertTriangle className="w-5 h-5 text-error-600" />
                  <div>
                    <p className="text-sm font-bold text-error-700">{lowStockItems.length} Low Stock Items</p>
                    <p className="text-xs text-error-500">Need reordering</p>
                  </div>
                </div>
              )}
              {failedInspections > 0 && (
                <div className="flex items-center gap-3 bg-error-50 border border-error-200 rounded-xl p-4">
                  <TrendingDown className="w-5 h-5 text-error-600" />
                  <div>
                    <p className="text-sm font-bold text-error-700">{failedInspections} Failed Inspections</p>
                    <p className="text-xs text-error-500">Quality issues detected</p>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
            {stats.map((s) => {
              const Icon = s.icon;
              return (
                <div key={s.label} className="bg-white rounded-xl border border-secondary-200 p-5">
                  <div className={`w-10 h-10 rounded-lg ${s.color} flex items-center justify-center mb-3`}>
                    <Icon className="w-5 h-5" />
                  </div>
                  <p className="text-2xl font-bold text-secondary-900">{s.value}</p>
                  <p className="text-xs text-secondary-400 font-medium mt-0.5">{s.label}</p>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {/* Production Status */}
            <div className="bg-white rounded-xl border border-secondary-200 p-5">
              <h3 className="font-semibold text-secondary-900 mb-4 flex items-center gap-2">
                <Factory className="w-4 h-4 text-primary-500" /> Production Status
              </h3>
              {productions.length === 0 ? (
                <EmptyState title="No production orders" />
              ) : (
                <div className="space-y-2">
                  {["planned", "released", "in_progress", "completed", "cancelled"].map((st) => {
                    const count = productions.filter((p) => p.status === st).length;
                    return (
                      <div key={st} className="flex items-center justify-between">
                        <span className="text-sm text-secondary-600 capitalize">{st.replace(/_/g, " ")}</span>
                        <Badge tone={st === "completed" ? "success" : st === "cancelled" ? "error" : "neutral"}>{count}</Badge>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* PO Status */}
            <div className="bg-white rounded-xl border border-secondary-200 p-5">
              <h3 className="font-semibold text-secondary-900 mb-4 flex items-center gap-2">
                <Package className="w-4 h-4 text-accent-500" /> Purchase Orders
              </h3>
              {pos.length === 0 ? (
                <EmptyState title="No purchase orders" />
              ) : (
                <>
                  <div className="space-y-2 mb-4">
                    {["draft", "sent", "partially_received", "received", "closed"].map((st) => {
                      const count = pos.filter((p) => p.status === st).length;
                      return (
                        <div key={st} className="flex items-center justify-between">
                          <span className="text-sm text-secondary-600 capitalize">{st.replace(/_/g, " ")}</span>
                          <Badge tone="neutral">{count}</Badge>
                        </div>
                      );
                    })}
                  </div>
                  <div className="border-t border-secondary-100 pt-3">
                    <p className="text-sm text-secondary-400">Total PO Value</p>
                    <p className="text-xl font-bold text-secondary-900">EGP {poTotalValue.toLocaleString()}</p>
                  </div>
                </>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
