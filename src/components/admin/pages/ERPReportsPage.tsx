import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { PageHeader, ErrorState, EmptyState } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import { DollarSign, Package, Factory, TrendingUp, ShoppingCart, ClipboardCheck } from "lucide-react";
import type { ERPStockLevelRow, ERPPurchaseOrderRow, ERPProductionOrderRow, ERPInspectionRow } from "@/lib/types";

export default function ERPReportsPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [stock, setStock] = useState<ERPStockLevelRow[]>([]);
  const [pos, setPOs] = useState<ERPPurchaseOrderRow[]>([]);
  const [productions, setProductions] = useState<ERPProductionOrderRow[]>([]);
  const [inspections, setInspections] = useState<ERPInspectionRow[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const [s, p, prod, insp] = await Promise.all([
      supabase.from("erp_stock_levels").select("*").limit(500),
      supabase.from("erp_purchase_orders").select("*").limit(200),
      supabase.from("erp_production_orders").select("*").limit(200),
      supabase.from("erp_inspections").select("*").limit(200),
    ]);
    setStock((s.data as ERPStockLevelRow[]) ?? []);
    setPOs((p.data as ERPPurchaseOrderRow[]) ?? []);
    setProductions((prod.data as ERPProductionOrderRow[]) ?? []);
    setInspections((insp.data as ERPInspectionRow[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  if (!isAdmin) return <ErrorState message="Access denied" />;

  const stockValue = stock.reduce((sum, s) => sum + Number(s.quantity) * Number(s.unit_cost), 0);
  const lowStockCount = stock.filter((s) => Number(s.quantity) <= Number(s.low_stock_threshold) && Number(s.low_stock_threshold) > 0).length;
  const poTotal = pos.reduce((sum, p) => sum + Number(p.total), 0);
  const receivedPOs = pos.filter((p) => p.status === "received" || p.status === "closed").length;
  const completedProductions = productions.filter((p) => p.status === "completed").length;
  const totalProductionCost = productions.reduce((sum, p) => sum + Number(p.total_cost), 0);
  const passedInspections = inspections.filter((i) => i.status === "passed").length;
  const failedInspections = inspections.filter((i) => i.status === "failed").length;
  const qualityRate = inspections.length > 0 ? ((passedInspections / inspections.length) * 100).toFixed(1) : "0";

  const stats = [
    { label: "Inventory Valuation", value: `EGP ${stockValue.toLocaleString()}`, icon: DollarSign, color: "text-success-600 bg-success-50" },
    { label: "Low Stock Items", value: lowStockCount, icon: Package, color: "text-error-600 bg-error-50" },
    { label: "PO Total Value", value: `EGP ${poTotal.toLocaleString()}`, icon: ShoppingCart, color: "text-accent-600 bg-accent-50" },
    { label: "Production Cost", value: `EGP ${totalProductionCost.toLocaleString()}`, icon: Factory, color: "text-primary-600 bg-primary-50" },
    { label: "Quality Pass Rate", value: `${qualityRate}%`, icon: ClipboardCheck, color: "text-success-600 bg-success-50" },
    { label: "Completed Productions", value: completedProductions, icon: TrendingUp, color: "text-primary-600 bg-primary-50" },
  ];

  return (
    <div>
      <PageHeader title="ERP Reports & Analytics" description="Inventory valuation, stock aging, production efficiency, and supplier performance." />

      {loading ? (
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => <div key={i} className="skeleton h-28 rounded-xl" />)}
        </div>
      ) : stock.length === 0 && pos.length === 0 && productions.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No ERP data yet" message="Reports will appear once you have inventory, purchase orders, and production data." /></div>
      ) : (
        <>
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
            {/* Purchase Analytics */}
            <div className="bg-white rounded-xl border border-secondary-200 p-5">
              <h3 className="font-semibold text-secondary-900 mb-4">Purchase Order Status</h3>
              <div className="space-y-3">
                {["draft", "sent", "partially_received", "received", "closed"].map((st) => {
                  const count = pos.filter((p) => p.status === st).length;
                  const pct = pos.length > 0 ? (count / pos.length) * 100 : 0;
                  return (
                    <div key={st}>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="font-medium text-secondary-700 capitalize">{st.replace(/_/g, " ")}</span>
                        <span className="text-secondary-400">{count}</span>
                      </div>
                      <div className="h-2 rounded-full bg-secondary-100 overflow-hidden">
                        <div className="h-full bg-accent-500 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="border-t border-secondary-100 mt-4 pt-3">
                <p className="text-sm text-secondary-400">Received Rate</p>
                <p className="text-xl font-bold text-secondary-900">{pos.length > 0 ? ((receivedPOs / pos.length) * 100).toFixed(0) : 0}%</p>
              </div>
            </div>

            {/* Production Efficiency */}
            <div className="bg-white rounded-xl border border-secondary-200 p-5">
              <h3 className="font-semibold text-secondary-900 mb-4">Production Efficiency</h3>
              <div className="space-y-3">
                {["planned", "released", "in_progress", "completed", "cancelled"].map((st) => {
                  const count = productions.filter((p) => p.status === st).length;
                  const pct = productions.length > 0 ? (count / productions.length) * 100 : 0;
                  return (
                    <div key={st}>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="font-medium text-secondary-700 capitalize">{st.replace(/_/g, " ")}</span>
                        <span className="text-secondary-400">{count}</span>
                      </div>
                      <div className="h-2 rounded-full bg-secondary-100 overflow-hidden">
                        <div className="h-full bg-primary-500 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="border-t border-secondary-100 mt-4 pt-3">
                <p className="text-sm text-secondary-400">Completion Rate</p>
                <p className="text-xl font-bold text-secondary-900">{productions.length > 0 ? ((completedProductions / productions.length) * 100).toFixed(0) : 0}%</p>
              </div>
            </div>
          </div>

          {/* Quality Summary */}
          <div className="bg-white rounded-xl border border-secondary-200 p-5 mt-5">
            <h3 className="font-semibold text-secondary-900 mb-4">Quality Control Summary</h3>
            <div className="grid grid-cols-4 gap-4">
              <div className="text-center">
                <p className="text-3xl font-bold text-secondary-900">{inspections.length}</p>
                <p className="text-xs text-secondary-400 mt-1">Total Inspections</p>
              </div>
              <div className="text-center">
                <p className="text-3xl font-bold text-success-600">{passedInspections}</p>
                <p className="text-xs text-secondary-400 mt-1">Passed</p>
              </div>
              <div className="text-center">
                <p className="text-3xl font-bold text-error-600">{failedInspections}</p>
                <p className="text-xs text-secondary-400 mt-1">Failed</p>
              </div>
              <div className="text-center">
                <p className="text-3xl font-bold text-primary-600">{qualityRate}%</p>
                <p className="text-xs text-secondary-400 mt-1">Pass Rate</p>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
