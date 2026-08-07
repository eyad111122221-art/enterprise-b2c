import { useState, useEffect } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { useToast } from "@/components/ui/Toast";
import type { Inventory } from "@/lib/types";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Input, Field } from "@/components/ui/Field";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { Search, Boxes, Plus, Minus } from "lucide-react";

type StockStatus = "in_stock" | "low_stock" | "out_of_stock";

function computeStatus(item: Inventory): StockStatus {
  if (item.quantity <= 0) return "out_of_stock";
  if (item.quantity <= item.low_stock_threshold) return "low_stock";
  return "in_stock";
}

const statusConfig: Record<StockStatus, { tone: "success" | "warning" | "error"; labelKey: string }> = {
  in_stock: { tone: "success", labelKey: "factory.inStock" },
  low_stock: { tone: "warning", labelKey: "factory.lowStock" },
  out_of_stock: { tone: "error", labelKey: "factory.outOfStock" },
};

type AdjustMode = "set" | "add" | "remove";

export default function InventoryPage() {
  const { profile, factoryEmployee } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();
  const factoryId = profile?.account_type === "factory" ? profile.id : factoryEmployee?.factory_id;

  const [items, setItems] = useState<Inventory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");

  const [adjustItem, setAdjustItem] = useState<Inventory | null>(null);
  const [adjustMode, setAdjustMode] = useState<AdjustMode>("set");
  const [newQuantity, setNewQuantity] = useState("");
  const [adjustAmount, setAdjustAmount] = useState("");
  const [threshold, setThreshold] = useState("");
  const [location, setLocation] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!factoryId) {
      setLoading(false);
      return;
    }
    loadInventory();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [factoryId]);

  async function loadInventory() {
    setLoading(true);
    setError(null);
    const { data, error } = await supabase
      .from("inventory")
      .select("*, product:products(*), variant:product_variants(*)")
      .eq("factory_id", factoryId)
      .order("updated_at", { ascending: false });
    if (error) {
      setError(error.message);
      setLoading(false);
      return;
    }
    setItems((data as Inventory[]) ?? []);
    setLoading(false);
  }

  const filtered = search.trim()
    ? items.filter((item) => {
        const q = search.trim().toLowerCase();
        const name = item.product?.name ?? "";
        const nameAr = item.product?.name_ar ?? "";
        const variant = item.variant?.name ?? "";
        return (
          name.toLowerCase().includes(q) ||
          nameAr.toLowerCase().includes(q) ||
          variant.toLowerCase().includes(q) ||
          (item.location ?? "").toLowerCase().includes(q)
        );
      })
    : items;

  const openAdjust = (item: Inventory) => {
    setAdjustItem(item);
    setAdjustMode("set");
    setNewQuantity(String(item.quantity));
    setAdjustAmount("");
    setThreshold(String(item.low_stock_threshold));
    setLocation(item.location ?? "");
  };

  const computedNewQty = (): number => {
    if (!adjustItem) return 0;
    const current = adjustItem.quantity;
    if (adjustMode === "set") {
      return parseInt(newQuantity, 10) || 0;
    }
    const amt = parseInt(adjustAmount, 10) || 0;
    if (adjustMode === "add") return current + amt;
    if (adjustMode === "remove") return Math.max(0, current - amt);
    return current;
  };

  const save = async () => {
    if (!adjustItem) return;
    setSaving(true);
    const qty = computedNewQty();
    const payload = {
      quantity: qty,
      low_stock_threshold: parseInt(threshold, 10) || 0,
      location: location.trim() || null,
    };
    const { error } = await supabase.from("inventory").update(payload).eq("id", adjustItem.id);
    setSaving(false);
    if (error) {
      notify(error.message, "error");
      return;
    }
    notify(t("common.save"), "success");
    setAdjustItem(null);
    loadInventory();
  };

  const productName = (item: Inventory) => {
    const p = item.product;
    if (!p) return "—";
    return lang === "ar" && p.name_ar ? p.name_ar : p.name;
  };

  return (
    <div>
      <PageHeader title={t("factory.inventory")} description={t("factory.inventorySub")} />

      <div className="relative mb-4 max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary-400 pointer-events-none" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("common.search")}
          className="pl-9"
        />
      </div>

      {loading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : error ? (
        <ErrorState message={error} />
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200">
          <EmptyState title={t("factory.inventory")} message={t("factory.inventorySub")} />
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-100 bg-secondary-50/50">
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("factory.products")}</th>
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("factory.quantity")}</th>
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("factory.reserved")}</th>
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("factory.available")}</th>
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("factory.lowStockThreshold")}</th>
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("factory.location")}</th>
                  <th className="px-4 py-3 text-start font-600 text-secondary-500 uppercase text-xs tracking-wide">{t("common.status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-secondary-50">
                {filtered.map((item) => {
                  const status = computeStatus(item);
                  const cfg = statusConfig[status];
                  const available = item.quantity - item.reserved;
                  return (
                    <tr
                      key={item.id}
                      onClick={() => openAdjust(item)}
                      className="hover:bg-secondary-50/50 transition-colors cursor-pointer"
                    >
                      <td className="px-4 py-3">
                        <p className="font-600 text-secondary-900 truncate max-w-[200px]">{productName(item)}</p>
                        {item.variant && (
                          <p className="text-xs text-secondary-400 truncate max-w-[200px]">{item.variant.name}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 font-600 text-secondary-900 tabular-nums">{item.quantity}</td>
                      <td className="px-4 py-3 text-secondary-600 tabular-nums">{item.reserved}</td>
                      <td className="px-4 py-3 tabular-nums">
                        <span className={available <= 0 ? "text-error-600 font-600" : "text-secondary-700"}>{available}</span>
                      </td>
                      <td className="px-4 py-3 text-secondary-600 tabular-nums">{item.low_stock_threshold}</td>
                      <td className="px-4 py-3 text-secondary-600">{item.location || "—"}</td>
                      <td className="px-4 py-3">
                        <Badge tone={cfg.tone} dot>
                          {t(cfg.labelKey)}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Stock Adjustment Modal */}
      <Modal
        open={!!adjustItem}
        title={t("factory.adjustStock")}
        description={adjustItem ? productName(adjustItem) : undefined}
        onClose={() => setAdjustItem(null)}
        footer={
          <>
            <Button variant="outline" onClick={() => setAdjustItem(null)}>
              {t("common.cancel")}
            </Button>
            <Button onClick={save} loading={saving}>
              {t("common.save")}
            </Button>
          </>
        }
      >
        {adjustItem && (
          <div className="space-y-5">
            {/* Current stock summary */}
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-lg bg-secondary-50 p-3 text-center">
                <p className="text-xs text-secondary-400 uppercase tracking-wide">{t("factory.quantity")}</p>
                <p className="text-xl font-800 text-secondary-900 mt-1">{adjustItem.quantity}</p>
              </div>
              <div className="rounded-lg bg-secondary-50 p-3 text-center">
                <p className="text-xs text-secondary-400 uppercase tracking-wide">{t("factory.reserved")}</p>
                <p className="text-xl font-800 text-secondary-900 mt-1">{adjustItem.reserved}</p>
              </div>
              <div className="rounded-lg bg-primary-50 p-3 text-center">
                <p className="text-xs text-primary-400 uppercase tracking-wide">{t("factory.available")}</p>
                <p className="text-xl font-800 text-primary-700 mt-1">{adjustItem.quantity - adjustItem.reserved}</p>
              </div>
            </div>

            {/* Mode selector */}
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => setAdjustMode("set")}
                className={`px-3 py-2 rounded-lg text-sm font-600 transition-all ${
                  adjustMode === "set" ? "bg-primary-600 text-white" : "bg-secondary-100 text-secondary-600 hover:bg-secondary-200"
                }`}
              >
                {t("factory.setStock")}
              </button>
              <button
                type="button"
                onClick={() => setAdjustMode("add")}
                className={`px-3 py-2 rounded-lg text-sm font-600 transition-all flex items-center justify-center gap-1.5 ${
                  adjustMode === "add" ? "bg-success-600 text-white" : "bg-secondary-100 text-secondary-600 hover:bg-secondary-200"
                }`}
              >
                <Plus className="w-4 h-4" /> {t("factory.addStock")}
              </button>
              <button
                type="button"
                onClick={() => setAdjustMode("remove")}
                className={`px-3 py-2 rounded-lg text-sm font-600 transition-all flex items-center justify-center gap-1.5 ${
                  adjustMode === "remove" ? "bg-error-600 text-white" : "bg-secondary-100 text-secondary-600 hover:bg-secondary-200"
                }`}
              >
                <Minus className="w-4 h-4" /> {t("factory.removeStock")}
              </button>
            </div>

            {/* Mode-specific input */}
            {adjustMode === "set" ? (
              <Field label={t("factory.setStock")} required>
                <Input
                  type="number"
                  min="0"
                  value={newQuantity}
                  onChange={(e) => setNewQuantity(e.target.value)}
                />
              </Field>
            ) : (
              <Field label={t("factory.adjustAmount")} required>
                <Input
                  type="number"
                  min="0"
                  value={adjustAmount}
                  onChange={(e) => setAdjustAmount(e.target.value)}
                  placeholder="0"
                />
              </Field>
            )}

            {/* Preview */}
            <div className="flex items-center justify-between rounded-lg border border-secondary-200 px-4 py-3">
              <span className="text-sm text-secondary-500">{t("factory.stockLevel")}</span>
              <div className="flex items-center gap-2">
                <span className="text-sm text-secondary-400 tabular-nums">{adjustItem.quantity}</span>
                <span className="text-secondary-300">→</span>
                <span className="text-sm font-700 text-secondary-900 tabular-nums">{computedNewQty()}</span>
              </div>
            </div>

            {/* Threshold + Location */}
            <div className="grid grid-cols-2 gap-4">
              <Field label={t("factory.lowStockThreshold")}>
                <Input
                  type="number"
                  min="0"
                  value={threshold}
                  onChange={(e) => setThreshold(e.target.value)}
                />
              </Field>
              <Field label={t("factory.location")}>
                <Input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="A-12-3"
                />
              </Field>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
