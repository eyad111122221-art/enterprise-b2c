import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { useToast } from "@/components/ui/Toast";
import type { DropshipperEarning, EarningType } from "@/lib/types";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Input, Field } from "@/components/ui/Field";
import { PageHeader, EmptyState, TableSkeleton } from "@/components/ui/states";
import { Plus, DollarSign, TrendingUp, Calendar, Award } from "lucide-react";

const TYPE_COLORS: Record<EarningType, "primary" | "success" | "error"> = { order: "primary", adjustment: "success", refund: "error" };

export default function EarningsPage() {
  const { profile, dropshipperEmployee } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();
  const dropshipperId = profile?.account_type === "dropshipper" ? profile.id : dropshipperEmployee?.dropshipper_id;

  const [rows, setRows] = useState<DropshipperEarning[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [desc, setDesc] = useState("");
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    if (!dropshipperId) return;
    setLoading(true);
    const { data } = await supabase.from("dropshipper_earnings").select("*, order:dropshipper_orders(order_number)").eq("dropshipper_id", dropshipperId).order("created_at", { ascending: false });
    setRows((data as DropshipperEarning[]) ?? []);
    setLoading(false);
  }, [dropshipperId]);

  useEffect(() => { load(); }, [load]);

  const fmt = (v: number) => new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US", { maximumFractionDigits: 0 }).format(v);

  const totalEarnings = rows.reduce((s, r) => s + r.amount, 0);
  const now = new Date();
  const thisMonth = rows.filter((r) => { const d = new Date(r.created_at); return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear(); }).reduce((s, r) => s + r.amount, 0);
  const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  const lastMonth = rows.filter((r) => { const d = new Date(r.created_at); return d.getMonth() === lastMonthDate.getMonth() && d.getFullYear() === lastMonthDate.getFullYear(); }).reduce((s, r) => s + r.amount, 0);
  const orderCount = rows.filter((r) => r.type === "order").length;
  const avgPerOrder = orderCount > 0 ? rows.filter((r) => r.type === "order").reduce((s, r) => s + r.amount, 0) / orderCount : 0;

  // Monthly breakdown
  const monthly: Record<string, number> = {};
  rows.forEach((r) => { const m = r.created_at.slice(0, 7); monthly[m] = (monthly[m] || 0) + r.amount; });
  const months = Object.entries(monthly).sort(([a], [b]) => a.localeCompare(b)).slice(-6);
  const maxMonthly = Math.max(...months.map(([, v]) => Math.abs(v)), 1);

  // By type
  const byType: Record<EarningType, { count: number; amount: number }> = { order: { count: 0, amount: 0 }, adjustment: { count: 0, amount: 0 }, refund: { count: 0, amount: 0 } };
  rows.forEach((r) => { byType[r.type].count++; byType[r.type].amount += r.amount; });

  const save = async () => {
    if (!dropshipperId || !amount.trim()) return;
    setSaving(true);
    const { error } = await supabase.from("dropshipper_earnings").insert({
      dropshipper_id: dropshipperId, amount: parseFloat(amount), type: "adjustment", description: desc,
    });
    if (error) notify(error.message, "error"); else { notify(t("dropshipper.addAdjustment")); setModalOpen(false); setAmount(""); setDesc(""); await load(); }
    setSaving(false);
  };

  const cards = [
    { label: t("dropshipper.totalEarnings"), value: fmt(totalEarnings), icon: DollarSign, tone: "bg-primary-50 text-primary-600" },
    { label: t("dropshipper.thisMonth"), value: fmt(thisMonth), icon: TrendingUp, tone: "bg-success-50 text-success-600" },
    { label: t("dropshipper.lastMonth"), value: fmt(lastMonth), icon: Calendar, tone: "bg-accent-50 text-accent-600" },
    { label: t("dropshipper.avgOrderEarnings"), value: fmt(avgPerOrder), icon: Award, tone: "bg-warning-50 text-warning-600" },
  ];

  if (loading) return <div><PageHeader title={t("dropshipper.earningsPage")} description={t("dropshipper.earningsSub")} /><div className="p-4"><TableSkeleton cols={4} /></div></div>;

  return (
    <div>
      <PageHeader title={t("dropshipper.earningsPage")} description={t("dropshipper.earningsSub")} action={<Button size="sm" onClick={() => setModalOpen(true)}><Plus className="w-4 h-4" /> {t("dropshipper.addAdjustment")}</Button>} />

      {/* Summary cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {cards.map((c) => (
          <div key={c.label} className="bg-white rounded-xl border border-secondary-200 p-5">
            <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${c.tone}`}><c.icon className="w-5 h-5" /></div>
            <p className="text-2xl font-700 text-secondary-900 mt-3">{c.value}</p>
            <p className="text-xs font-600 text-secondary-500 uppercase tracking-wide mt-0.5">{c.label}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        {/* Earnings by month */}
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <h3 className="font-700 text-secondary-900 mb-4">{t("dropshipper.earningsByMonth")}</h3>
          {months.length === 0 ? <p className="text-sm text-secondary-400 py-6 text-center">{t("dropshipper.noEarnings")}</p> : (
            <div className="flex items-end gap-2 h-40">
              {months.map(([m, v]) => (
                <div key={m} className="flex-1 flex flex-col items-center gap-2">
                  <div className="w-full bg-secondary-100 rounded-t-md flex items-end" style={{ height: "100%" }}>
                    <div className={`w-full rounded-t-md transition-all ${v >= 0 ? "bg-gradient-to-t from-primary-500 to-primary-400" : "bg-gradient-to-t from-error-500 to-error-400"}`} style={{ height: `${(Math.abs(v) / maxMonthly) * 100}%` }} />
                  </div>
                  <span className="text-[10px] text-secondary-400 font-600">{m.slice(5)}</span>
                  <span className="text-[10px] text-secondary-600 font-700">{fmt(v)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Earnings by type */}
        <div className="bg-white rounded-xl border border-secondary-200 p-5">
          <h3 className="font-700 text-secondary-900 mb-4">{t("dropshipper.earningsByType")}</h3>
          <div className="space-y-3">
            {(Object.keys(byType) as EarningType[]).map((tp) => (
              <div key={tp} className="flex items-center justify-between p-3 rounded-lg bg-secondary-50">
                <div className="flex items-center gap-3"><Badge tone={TYPE_COLORS[tp]}>{t(`dropshipper.${tp}`)}</Badge><span className="text-sm text-secondary-500">{byType[tp].count} {t("dropshipper.order")}</span></div>
                <span className="font-700 text-secondary-900">{fmt(byType[tp].amount)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Ledger */}
      <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
        <div className="px-5 py-4 border-b border-secondary-200"><h3 className="font-700 text-secondary-900">{t("dropshipper.earningsLedger")}</h3></div>
        {rows.length === 0 ? <EmptyState title={t("dropshipper.noEarnings")} /> : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-secondary-200 bg-secondary-50/60 text-left">
                <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("dropshipper.orderDate")}</th>
                <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("dropshipper.type")}</th>
                <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("dropshipper.adjustmentDesc")}</th>
                <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs text-right">{t("dropshipper.earnings")}</th>
              </tr></thead>
              <tbody>{rows.map((r) => (
                <tr key={r.id} className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50">
                  <td className="px-4 py-3 text-secondary-600">{new Date(r.created_at).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-US")}</td>
                  <td className="px-4 py-3"><Badge tone={TYPE_COLORS[r.type]}>{t(`dropshipper.${r.type}`)}</Badge></td>
                  <td className="px-4 py-3 text-secondary-600">{r.description ?? (r.order?.order_number ?? "—")}</td>
                  <td className={`px-4 py-3 text-right font-700 ${r.amount >= 0 ? "text-success-600" : "text-error-600"}`}>{fmt(r.amount)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={modalOpen} title={t("dropshipper.addAdjustment")} onClose={() => setModalOpen(false)}
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>{t("common.cancel")}</Button><Button onClick={save} loading={saving}>{t("common.save")}</Button></>}>
        <div className="space-y-4">
          <Field label={t("dropshipper.adjustmentAmount")}><Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" /></Field>
          <Field label={t("dropshipper.adjustmentDesc")}><Input value={desc} onChange={(e) => setDesc(e.target.value)} /></Field>
        </div>
      </Modal>
    </div>
  );
}
