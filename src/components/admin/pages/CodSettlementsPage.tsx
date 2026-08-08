import { useEffect, useState } from "react";
import type { CodSettlement, CodSettlementItem, Shipment, CodSettlementStatus } from "@/lib/types";
import { fetchCodSettlements, createCodSettlement, settleCodItem, fetchShipments } from "@/lib/services/shippingLogisticsService";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Input, Field, Select } from "@/components/ui/Field";
import { PageHeader, EmptyState, TableSkeleton } from "@/components/ui/states";
import { formatCurrency } from "@/lib/orderUtils";
import { formatDate, formatDateTime } from "@/lib/formatUtils";
import { Plus, Banknote, CheckCircle2, XCircle, RotateCcw, ChevronRight, ArrowLeft } from "lucide-react";

const STATUS_TONES: Record<CodSettlementStatus, "neutral" | "primary" | "success" | "warning" | "error" | "accent"> = {
  pending: "neutral", partially_collected: "primary", collected: "success", returned: "warning", failed: "error",
};

export default function CodSettlementsPage() {
  const [settlements, setSettlements] = useState<CodSettlement[]>([]);
  const [loading, setLoading] = useState(true);
  const [createOpen, setCreateOpen] = useState(false);
  const [codShipments, setCodShipments] = useState<Shipment[]>([]);
  const [selectedShipmentIds, setSelectedShipmentIds] = useState<Set<string>>(new Set());
  const [creating, setCreating] = useState(false);
  const [detailSettlement, setDetailSettlement] = useState<CodSettlement | null>(null);

  const load = async () => {
    setLoading(true);
    try { setSettlements(await fetchCodSettlements()); } catch { setSettlements([]); }
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const openCreate = async () => {
    const all = await fetchShipments();
    setCodShipments(all.filter((s) => s.cod_amount > 0 && !s.cod_settlement_id));
    setSelectedShipmentIds(new Set());
    setCreateOpen(true);
  };

  const toggleShipment = (id: string) => {
    const next = new Set(selectedShipmentIds);
    next.has(id) ? next.delete(id) : next.add(id);
    setSelectedShipmentIds(next);
  };

  const handleCreate = async () => {
    if (selectedShipmentIds.size === 0) return;
    setCreating(true);
    await createCodSettlement({ shipment_ids: Array.from(selectedShipmentIds) });
    setCreating(false); setCreateOpen(false);
    load();
  };

  const handleSettleItem = async (itemId: string, status: CodSettlementItem["status"]) => {
    await settleCodItem(itemId, status);
    load();
    if (detailSettlement) {
      const refreshed = await fetchCodSettlements();
      const updated = refreshed.find((s) => s.id === detailSettlement.id);
      if (updated) setDetailSettlement(updated);
    }
  };

  if (detailSettlement) {
    return (
      <div>
        <PageHeader title={detailSettlement.settlement_number}
          description={`${formatDate(detailSettlement.period_start)} — ${formatDate(detailSettlement.period_end)}`}
          action={<Button variant="outline" onClick={() => setDetailSettlement(null)}><ArrowLeft className="w-4 h-4" /> Back</Button>} />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-4">
          <div className="bg-white rounded-xl border border-secondary-200 p-4"><p className="text-xs text-secondary-400">Total COD</p><p className="text-lg font-bold text-secondary-900 mt-1">{formatCurrency(detailSettlement.total_cod_amount)}</p></div>
          <div className="bg-white rounded-xl border border-secondary-200 p-4"><p className="text-xs text-secondary-400">Collected</p><p className="text-lg font-bold text-success-600 mt-1">{formatCurrency(detailSettlement.collected_amount)}</p></div>
          <div className="bg-white rounded-xl border border-secondary-200 p-4"><p className="text-xs text-secondary-400">Provider fee</p><p className="text-lg font-bold text-error-600 mt-1">{formatCurrency(detailSettlement.provider_fee)}</p></div>
          <div className="bg-white rounded-xl border border-secondary-200 p-4"><p className="text-xs text-secondary-400">Net payable</p><p className="text-lg font-bold text-primary-600 mt-1">{formatCurrency(detailSettlement.net_payable)}</p></div>
        </div>
        <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
          {(!detailSettlement.items || detailSettlement.items.length === 0) ? (
            <EmptyState title="No items" message="No shipments in this settlement." />
          ) : (
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-secondary-200 bg-secondary-50/60 text-left">
                    <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Shipment</th>
                    <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Order</th>
                    <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">COD Amount</th>
                    <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Shipping Fee</th>
                    <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Provider Fee</th>
                    <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Status</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {detailSettlement.items.map((item) => (
                    <tr key={item.id} className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50">
                      <td className="px-4 py-3 font-mono text-xs text-secondary-600">{item.shipment_id.slice(0, 8)}</td>
                      <td className="px-4 py-3"><Badge tone="neutral">{item.order_type}</Badge></td>
                      <td className="px-4 py-3 font-600 text-secondary-900">{formatCurrency(item.cod_amount)}</td>
                      <td className="px-4 py-3 text-secondary-500">{formatCurrency(item.shipping_fee)}</td>
                      <td className="px-4 py-3 text-secondary-500">{formatCurrency(item.provider_fee)}</td>
                      <td className="px-4 py-3"><Badge tone={item.status === "collected" ? "success" : item.status === "failed" ? "error" : item.status === "returned" ? "warning" : "neutral"}>{item.status}</Badge></td>
                      <td className="px-4 py-3 text-right">
                        {item.status === "pending" && (
                          <div className="flex items-center justify-end gap-1">
                            <button onClick={() => handleSettleItem(item.id, "collected")} className="p-1.5 rounded-lg text-success-600 hover:bg-success-50" title="Mark collected"><CheckCircle2 className="w-4 h-4" /></button>
                            <button onClick={() => handleSettleItem(item.id, "returned")} className="p-1.5 rounded-lg text-warning-600 hover:bg-warning-50" title="Mark returned"><RotateCcw className="w-4 h-4" /></button>
                            <button onClick={() => handleSettleItem(item.id, "failed")} className="p-1.5 rounded-lg text-error-600 hover:bg-error-50" title="Mark failed"><XCircle className="w-4 h-4" /></button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="COD & Settlements" description="Cash-on-delivery collection, reconciliation, and provider settlements"
        action={<Button onClick={openCreate}><Plus className="w-4 h-4" /> New settlement</Button>} />

      {loading ? (
        <TableSkeleton rows={5} cols={6} />
      ) : settlements.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No COD settlements" message="Create settlements to reconcile COD collections from shipping providers." action={<Button onClick={openCreate}><Plus className="w-4 h-4" /> New settlement</Button>} /></div>
      ) : (
        <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-200 bg-secondary-50/60 text-left">
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Settlement</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Period</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Total COD</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Collected</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Net Payable</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Status</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {settlements.map((s) => (
                  <tr key={s.id} className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50">
                    <td className="px-4 py-3"><div className="flex items-center gap-2"><Banknote className="w-4 h-4 text-secondary-400" /><span className="font-600 text-secondary-900">{s.settlement_number}</span></div></td>
                    <td className="px-4 py-3 text-secondary-500 text-xs">{formatDate(s.period_start)} — {formatDate(s.period_end)}</td>
                    <td className="px-4 py-3 font-600 text-secondary-900">{formatCurrency(s.total_cod_amount)}</td>
                    <td className="px-4 py-3 text-success-600">{formatCurrency(s.collected_amount)}</td>
                    <td className="px-4 py-3 text-primary-600 font-600">{formatCurrency(s.net_payable)}</td>
                    <td className="px-4 py-3"><Badge tone={STATUS_TONES[s.status]} dot>{s.status.replace(/_/g, " ")}</Badge></td>
                    <td className="px-4 py-3 text-right"><button onClick={() => setDetailSettlement(s)} className="p-1.5 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50"><ChevronRight className="w-4 h-4" /></button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <Modal open={createOpen} title="Create COD settlement" onClose={() => setCreateOpen(false)} size="lg"
        footer={<><Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button><Button onClick={handleCreate} loading={creating} disabled={selectedShipmentIds.size === 0}>Create settlement ({selectedShipmentIds.size})</Button></>}>
        {codShipments.length === 0 ? (
          <EmptyState title="No pending COD shipments" message="All COD shipments have been settled." />
        ) : (
          <div className="space-y-2 max-h-96 overflow-y-auto">
            {codShipments.map((s) => (
              <label key={s.id} className="flex items-center gap-3 p-3 rounded-lg border border-secondary-200 hover:bg-secondary-50 cursor-pointer">
                <input type="checkbox" checked={selectedShipmentIds.has(s.id)} onChange={() => toggleShipment(s.id)} className="rounded" />
                <div className="flex-1">
                  <p className="font-600 text-secondary-900 text-sm">{s.shipment_number}</p>
                  <p className="text-xs text-secondary-400">{s.order_type} · {formatDateTime(s.created_at)}</p>
                </div>
                <span className="font-700 text-accent-600">{formatCurrency(s.cod_amount)}</span>
              </label>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
