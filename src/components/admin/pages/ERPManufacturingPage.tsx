import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { PageHeader, ErrorState, EmptyState, TableSkeleton } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input, Select } from "@/components/ui/Field";
import type { ERPProductionOrderRow, ERPWorkOrderRow, ERPWorkCenterRow, ERPBOMRow, ProductionOrderStatus, WorkOrderStatus } from "@/lib/types";
import { getProductionOrders, getWorkCenters, getBOMs, getWorkOrders, updateWorkOrder, updateProductionOrder } from "@/lib/services/erpService";
import { Factory, Wrench, ClipboardList, Play, CheckCircle2, Square } from "lucide-react";

const PROD_STATUSES: ProductionOrderStatus[] = ["planned", "released", "in_progress", "completed", "cancelled"];
const WO_STATUSES: WorkOrderStatus[] = ["pending", "in_progress", "completed", "skipped"];

const STATUS_TONE: Record<string, "neutral" | "primary" | "warning" | "success" | "error"> = {
  planned: "neutral", released: "primary", in_progress: "warning", completed: "success", cancelled: "error",
  pending: "neutral", skipped: "neutral",
};

export default function ERPManufacturingPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [productions, setProductions] = useState<ERPProductionOrderRow[]>([]);
  const [workCenters, setWorkCenters] = useState<ERPWorkCenterRow[]>([]);
  const [boms, setBOMs] = useState<ERPBOMRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"production" | "workcenters" | "boms">("production");
  const [detailProd, setDetailProd] = useState<ERPProductionOrderRow | null>(null);
  const [workOrders, setWorkOrders] = useState<ERPWorkOrderRow[]>([]);
  const [loadingWO, setLoadingWO] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    const [prodData, wcData, bomData] = await Promise.all([getProductionOrders(), getWorkCenters(), getBOMs()]);
    setProductions(prodData); setWorkCenters(wcData); setBOMs(bomData);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  const viewDetail = async (p: ERPProductionOrderRow) => {
    setDetailProd(p);
    setLoadingWO(true);
    const wos = await getWorkOrders(p.id);
    setWorkOrders(wos);
    setLoadingWO(false);
  };

  const changeProdStatus = async (p: ERPProductionOrderRow, status: ProductionOrderStatus) => {
    await updateProductionOrder(p.id, { status, actual_start: status === "in_progress" && !p.actual_start ? new Date().toISOString() : p.actual_start, actual_end: status === "completed" ? new Date().toISOString() : p.actual_end });
    void load();
    if (detailProd?.id === p.id) setDetailProd({ ...p, status });
  };

  const changeWOStatus = async (wo: ERPWorkOrderRow, status: WorkOrderStatus) => {
    await updateWorkOrder(wo.id, { status, start_time: status === "in_progress" && !wo.start_time ? new Date().toISOString() : wo.start_time, end_time: status === "completed" ? new Date().toISOString() : wo.end_time });
    if (detailProd) {
      const wos = await getWorkOrders(detailProd.id);
      setWorkOrders(wos);
    }
  };

  if (!isAdmin) return <ErrorState message="Access denied" />;

  const tabs = [
    { key: "production" as const, label: "Production Orders", icon: Factory, count: productions.length },
    { key: "workcenters" as const, label: "Work Centers", icon: Wrench, count: workCenters.length },
    { key: "boms" as const, label: "BOMs", icon: ClipboardList, count: boms.length },
  ];

  return (
    <div>
      <PageHeader title="Manufacturing" description="Production orders, work centers, bills of materials, and work orders." />

      <div className="flex gap-2 mb-4 flex-wrap">
        {tabs.map((t) => {
          const Icon = t.icon;
          return (
            <button key={t.key} onClick={() => setTab(t.key)} className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium ${tab === t.key ? "bg-primary-600 text-white" : "bg-white border border-secondary-200 text-secondary-600"}`}>
              <Icon className="w-4 h-4" /> {t.label} <span className={`px-1.5 py-0.5 rounded text-xs ${tab === t.key ? "bg-white/20" : "bg-secondary-100"}`}>{t.count}</span>
            </button>
          );
        })}
      </div>

      {loading ? <div className="bg-white rounded-xl border border-secondary-200 p-4"><TableSkeleton rows={5} cols={4} /></div> : (
        <>
          {tab === "production" && (productions.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No production orders" /></div> : (
            <div className="space-y-3">
              {productions.map((p) => {
                const progress = p.quantity > 0 ? Math.round((Number(p.completed_quantity) / Number(p.quantity)) * 100) : 0;
                return (
                  <div key={p.id} className="bg-white rounded-xl border border-secondary-200 p-5">
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <div className="w-10 h-10 rounded-lg bg-primary-50 flex items-center justify-center shrink-0">
                          <Factory className="w-5 h-5 text-primary-600" />
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-secondary-900">{p.production_number}</span>
                            <Badge tone={STATUS_TONE[p.status] ?? "neutral"}>{p.status.replace(/_/g, " ")}</Badge>
                            <Badge tone={p.priority === "urgent" ? "error" : p.priority === "high" ? "warning" : "neutral"}>{p.priority}</Badge>
                          </div>
                          <p className="text-sm text-secondary-500 mt-1">{(p as unknown as { product?: { name?: string } }).product?.name ?? p.product_id.slice(0, 8)}</p>
                          <div className="flex items-center gap-4 mt-2 text-xs text-secondary-400">
                            <span>Qty: {Number(p.quantity)}</span>
                            <span>Completed: {Number(p.completed_quantity)}</span>
                            {p.total_cost > 0 && <span>Cost: EGP {Number(p.total_cost).toLocaleString()}</span>}
                          </div>
                        </div>
                      </div>
                      <div className="shrink-0 flex items-center gap-2">
                        <Button variant="outline" size="sm" onClick={() => viewDetail(p)}>Details</Button>
                        {p.status !== "completed" && p.status !== "cancelled" && (
                          <Button size="sm" onClick={() => changeProdStatus(p, p.status === "planned" || p.status === "released" ? "in_progress" : "completed")}>
                            {p.status === "planned" || p.status === "released" ? <><Play className="w-3.5 h-3.5" /> Start</> : <><CheckCircle2 className="w-3.5 h-3.5" /> Complete</>}
                          </Button>
                        )}
                      </div>
                    </div>
                    <div className="mt-3 h-2 rounded-full bg-secondary-100 overflow-hidden">
                      <div className="h-full bg-primary-500 rounded-full transition-all" style={{ width: `${progress}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          ))}

          {tab === "workcenters" && (workCenters.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No work centers" /></div> : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {workCenters.map((wc) => (
                <div key={wc.id} className="bg-white rounded-xl border border-secondary-200 p-5">
                  <div className="flex items-start gap-3">
                    <div className="w-10 h-10 rounded-lg bg-warning-50 flex items-center justify-center shrink-0">
                      <Wrench className="w-5 h-5 text-warning-600" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-secondary-900 truncate">{wc.name}</p>
                      <p className="text-xs text-secondary-400 mt-0.5">{wc.code}</p>
                    </div>
                  </div>
                  <div className="mt-3 space-y-1 text-xs text-secondary-400">
                    {wc.machine_type && <p>Machine: {wc.machine_type}</p>}
                    <p>Capacity: {Number(wc.capacity_per_hour)}/hr</p>
                    <p>Rate: EGP {Number(wc.hourly_rate)}/hr</p>
                  </div>
                  <div className="mt-3"><Badge tone={wc.is_active ? "success" : "neutral"}>{wc.is_active ? "Active" : "Inactive"}</Badge></div>
                </div>
              ))}
            </div>
          ))}

          {tab === "boms" && (boms.length === 0 ? <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No BOMs" /></div> : (
            <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-secondary-200 text-left text-xs text-secondary-400 uppercase">
                      <th className="px-4 py-3 font-semibold">BOM Name</th>
                      <th className="px-4 py-3 font-semibold">Product</th>
                      <th className="px-4 py-3 font-semibold">Total Cost</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {boms.map((b) => (
                      <tr key={b.id} className="border-b border-secondary-50 last:border-0 hover:bg-secondary-50">
                        <td className="px-4 py-3 font-medium text-secondary-700">{b.name}</td>
                        <td className="px-4 py-3 text-secondary-600">{(b as unknown as { product?: { name?: string; sku?: string } }).product?.name ?? b.product_id.slice(0, 8)}</td>
                        <td className="px-4 py-3 font-semibold">EGP {Number(b.total_cost).toLocaleString()}</td>
                        <td className="px-4 py-3"><Badge tone={b.is_active ? "success" : "neutral"}>{b.is_active ? "Active" : "Inactive"}</Badge></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </>
      )}

      {/* Production detail modal */}
      <Modal open={!!detailProd} title={detailProd?.production_number ?? "Production Order"} onClose={() => setDetailProd(null)} size="lg"
        footer={<Button variant="outline" onClick={() => setDetailProd(null)}>Close</Button>}>
        {detailProd && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div><p className="text-secondary-400">Status</p><Badge tone={STATUS_TONE[detailProd.status] ?? "neutral"}>{detailProd.status.replace(/_/g, " ")}</Badge></div>
              <div><p className="text-secondary-400">Priority</p><Badge tone="neutral">{detailProd.priority}</Badge></div>
              <div><p className="text-secondary-400">Quantity</p><p className="font-semibold">{Number(detailProd.quantity)}</p></div>
              <div><p className="text-secondary-400">Completed</p><p className="font-semibold">{Number(detailProd.completed_quantity)}</p></div>
              <div><p className="text-secondary-400">Total Cost</p><p className="font-semibold">EGP {Number(detailProd.total_cost).toLocaleString()}</p></div>
              <div><p className="text-secondary-400">Material Cost</p><p>EGP {Number(detailProd.material_cost).toLocaleString()}</p></div>
            </div>

            <div className="border-t border-secondary-200 pt-4">
              <p className="text-sm font-semibold text-secondary-700 mb-3">Work Orders</p>
              {loadingWO ? <p className="text-sm text-secondary-400">Loading…</p> : workOrders.length === 0 ? (
                <p className="text-sm text-secondary-400">No work orders yet.</p>
              ) : (
                <div className="space-y-2">
                  {workOrders.map((wo) => (
                    <div key={wo.id} className="flex items-center justify-between bg-secondary-50 rounded-lg p-3">
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded-full bg-primary-100 text-primary-700 text-xs font-bold flex items-center justify-center">{wo.step_number}</span>
                        <div>
                          <p className="text-sm font-medium text-secondary-700">{wo.name}</p>
                          <p className="text-xs text-secondary-400">Qty: {Number(wo.quantity)} · Completed: {Number(wo.completed_quantity)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge tone={STATUS_TONE[wo.status] ?? "neutral"}>{wo.status.replace(/_/g, " ")}</Badge>
                        {wo.status === "pending" && <Button size="sm" variant="outline" onClick={() => changeWOStatus(wo, "in_progress")}><Play className="w-3 h-3" /></Button>}
                        {wo.status === "in_progress" && <Button size="sm" variant="outline" onClick={() => changeWOStatus(wo, "completed")}><CheckCircle2 className="w-3 h-3" /></Button>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
