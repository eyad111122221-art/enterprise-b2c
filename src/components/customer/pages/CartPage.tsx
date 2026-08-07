import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import type { CustomerCartItem, Product, Profile } from "@/lib/types";
import Button from "@/components/ui/Button";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, EmptyState, ErrorState } from "@/components/ui/states";
import {
  ShoppingCart,
  Trash2,
  Minus,
  Plus,
  Package,
  Building2,
  ArrowRight,
} from "lucide-react";

interface CartPageProps {
  onNavigate?: (section: string) => void;
}

type CartRow = CustomerCartItem & {
  product: (Product & {
    factory?: Pick<Profile, "company_name"> | null;
  }) | null;
};

export default function CartPage({ onNavigate }: CartPageProps) {
  const { profile } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();

  const [items, setItems] = useState<CartRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Clear cart confirm
  const [clearOpen, setClearOpen] = useState(false);
  const [clearing, setClearing] = useState(false);

  const customerId = profile?.id;

  const loadCart = useCallback(async () => {
    if (!customerId) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from("customer_cart")
        .select("*, product:products(*, factory:profiles!factory_id(company_name))")
        .eq("customer_id", customerId);
      if (err) throw err;
      setItems((data as CartRow[]) ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    if (customerId) loadCart();
  }, [customerId, loadCart]);

  const formatPrice = (n: number) =>
    new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-GB", {
      style: "currency",
      currency: "EGP",
      maximumFractionDigits: 0,
    }).format(n ?? 0);

  const productName = (p: Product | null | undefined): string => {
    if (!p) return "—";
    return lang === "ar" && p.name_ar ? p.name_ar : p.name;
  };

  const subtotal = items.reduce(
    (sum, it) => sum + (it.unit_price ?? 0) * (it.quantity ?? 0),
    0
  );
  const shipping = 0;
  const grandTotal = subtotal + shipping;

  async function updateQuantity(item: CartRow, delta: number) {
    if (!customerId) return;
    const nextQty = Math.max(1, (item.quantity ?? 0) + delta);
    setBusyId(item.id);
    try {
      const { error: err } = await supabase
        .from("customer_cart")
        .update({ quantity: nextQty })
        .eq("id", item.id);
      if (err) throw err;
      setItems((prev) =>
        prev.map((x) => (x.id === item.id ? { ...x, quantity: nextQty } : x))
      );
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e), "error");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRemove(item: CartRow) {
    if (!customerId) return;
    setBusyId(item.id);
    try {
      const { error: err } = await supabase
        .from("customer_cart")
        .delete()
        .eq("id", item.id);
      if (err) throw err;
      setItems((prev) => prev.filter((x) => x.id !== item.id));
      notify(t("customer.removeItem"), "success");
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e), "error");
    } finally {
      setBusyId(null);
    }
  }

  async function handleClearCart() {
    if (!customerId) return;
    setClearing(true);
    try {
      const { error: err } = await supabase
        .from("customer_cart")
        .delete()
        .eq("customer_id", customerId);
      if (err) throw err;
      setItems([]);
      notify(t("customer.clearCart"), "success");
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e), "error");
    } finally {
      setClearing(false);
      setClearOpen(false);
    }
  }

  if (loading) {
    return (
      <div>
        <PageHeader title={t("customer.cart")} description={t("customer.cartSub")} />
        <div className="space-y-3">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="skeleton h-24 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title={t("customer.cart")} description={t("customer.cartSub")} />
        <ErrorState message={error} />
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div>
        <PageHeader title={t("customer.cart")} description={t("customer.cartSub")} />
        <EmptyState
          title={t("customer.emptyCart")}
          action={
            <Button size="sm" onClick={() => onNavigate?.("cu-wishlist")}>
              <ShoppingCart className="w-4 h-4" /> {t("customer.continueShopping")}
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={t("customer.cart")}
        description={t("customer.cartSub")}
        action={
          <Button
            size="sm"
            variant="ghost"
            className="text-error-600 hover:text-error-700 hover:bg-error-50"
            onClick={() => setClearOpen(true)}
          >
            <Trash2 className="w-4 h-4" /> {t("customer.clearCart")}
          </Button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Items list */}
        <div className="lg:col-span-2 space-y-3">
          {items.map((item) => {
            const lineTotal = (item.unit_price ?? 0) * (item.quantity ?? 0);
            const factoryName = item.product?.factory?.company_name;
            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-secondary-200 p-4 flex items-center gap-4"
              >
                {/* Image */}
                <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-secondary-50 flex items-center justify-center shrink-0 overflow-hidden">
                  {item.product?.image_url ? (
                    <img
                      src={item.product.image_url}
                      alt={productName(item.product)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Package className="w-7 h-7 text-secondary-300" />
                  )}
                </div>

                {/* Details */}
                <div className="flex-1 min-w-0">
                  <h3 className="text-sm font-700 text-secondary-900 line-clamp-1">
                    {productName(item.product)}
                  </h3>
                  {factoryName && (
                    <p className="text-xs text-secondary-400 flex items-center gap-1 mt-0.5 truncate">
                      <Building2 className="w-3 h-3 shrink-0" />
                      {factoryName}
                    </p>
                  )}
                  <p className="text-xs text-secondary-500 mt-1 tabular-nums">
                    {t("customer.unitPrice")}: {formatPrice(item.unit_price ?? 0)}
                  </p>
                </div>

                {/* Quantity stepper */}
                <div className="flex flex-col items-center gap-1 shrink-0">
                  <p className="text-[10px] font-600 text-secondary-400 uppercase tracking-wide">
                    {t("customer.quantity")}
                  </p>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => updateQuantity(item, -1)}
                      disabled={busyId === item.id || item.quantity <= 1}
                      className="w-7 h-7 rounded-lg border border-secondary-300 text-secondary-700 flex items-center justify-center hover:bg-secondary-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-8 text-center text-sm font-700 text-secondary-900 tabular-nums">
                      {item.quantity}
                    </span>
                    <button
                      onClick={() => updateQuantity(item, 1)}
                      disabled={busyId === item.id}
                      className="w-7 h-7 rounded-lg border border-secondary-300 text-secondary-700 flex items-center justify-center hover:bg-secondary-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                      aria-label="Increase quantity"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* Line total */}
                <div className="text-end shrink-0 w-20 sm:w-24">
                  <p className="text-[10px] font-600 text-secondary-400 uppercase tracking-wide">
                    {t("customer.lineTotal")}
                  </p>
                  <p className="text-sm font-800 text-secondary-900 tabular-nums">
                    {formatPrice(lineTotal)}
                  </p>
                  <button
                    onClick={() => handleRemove(item)}
                    disabled={busyId === item.id}
                    className="text-error-500 hover:text-error-700 text-xs font-600 mt-1 inline-flex items-center gap-1 disabled:opacity-40"
                  >
                    <Trash2 className="w-3 h-3" />
                    {t("customer.removeItem")}
                  </button>
                </div>
              </div>
            );
          })}

          <div className="pt-2">
            <Button
              variant="ghost"
              size="sm"
              className="text-secondary-600"
              onClick={() => onNavigate?.("cu-wishlist")}
            >
              <ShoppingCart className="w-4 h-4" /> {t("customer.continueShopping")}
            </Button>
          </div>
        </div>

        {/* Summary */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-2xl border border-secondary-200 p-5 lg:sticky lg:top-4">
            <h2 className="font-display text-base font-700 text-secondary-900 mb-4">
              {t("customer.cartTotal")}
            </h2>
            <dl className="space-y-3">
              <div className="flex items-center justify-between">
                <dt className="text-sm text-secondary-500">{t("customer.subtotal")}</dt>
                <dd className="text-sm font-700 text-secondary-900 tabular-nums">
                  {formatPrice(subtotal)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-sm text-secondary-500">{t("customer.shipping")}</dt>
                <dd className="text-sm font-700 text-secondary-900 tabular-nums">
                  {formatPrice(shipping)}
                </dd>
              </div>
              <div className="border-t border-secondary-100 pt-3 flex items-center justify-between">
                <dt className="text-sm font-700 text-secondary-900">
                  {t("customer.grandTotal")}
                </dt>
                <dd className="text-lg font-800 text-secondary-900 tabular-nums">
                  {formatPrice(grandTotal)}
                </dd>
              </div>
            </dl>

            <Button
              className="w-full mt-5"
              size="lg"
              onClick={() => onNavigate?.("cu-checkout")}
            >
              {t("customer.checkout")}
              <ArrowRight className="w-4 h-4 rtl:rotate-180" />
            </Button>
          </div>
        </div>
      </div>

      {/* Clear cart confirm */}
      <ConfirmDialog
        open={clearOpen}
        title={t("customer.clearCart")}
        message={t("customer.clearCartConfirm")}
        confirmLabel={t("customer.clearCart")}
        cancelLabel={t("common.cancel")}
        destructive
        loading={clearing}
        onConfirm={handleClearCart}
        onCancel={() => setClearOpen(false)}
      />
    </div>
  );
}
