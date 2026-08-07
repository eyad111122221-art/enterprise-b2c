import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import type {
  CustomerCartItem,
  CustomerAddress,
  Product,
  Profile,
  CustomerPaymentMethod,
  Coupon,
  TaxRule,
  Currency,
} from "@/lib/types";
import {
  validateCoupon,
  getTaxRules,
  getCurrencies,
  calculateTax,
  recordCouponUsage,
  createOrderEvent,
  reserveInventory,
  generateInvoiceNumber,
} from "@/lib/orderUtils";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import { Textarea, Field } from "@/components/ui/Field";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, EmptyState, ErrorState } from "@/components/ui/states";
import {
  ShoppingBag,
  MapPin,
  CreditCard,
  Truck,
  Banknote,
  Package,
  CheckCircle2,
  ArrowRight,
  Plus,
  Tag,
  X,
  Percent,
} from "lucide-react";

interface CheckoutPageProps {
  onNavigate?: (section: string) => void;
}

type CartRow = CustomerCartItem & {
  product: (Product & {
    factory?: Pick<Profile, "company_name"> | null;
  }) | null;
};

const PAYMENT_METHODS: {
  value: CustomerPaymentMethod;
  icon: React.ComponentType<{ className?: string }>;
  labelKey: string;
}[] = [
  { value: "cod", icon: Banknote, labelKey: "customer.cod" },
  { value: "card", icon: CreditCard, labelKey: "customer.card" },
  { value: "bank_transfer", icon: Truck, labelKey: "customer.bankTransfer" },
];

export default function CheckoutPage({ onNavigate }: CheckoutPageProps) {
  const { profile } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();

  const [cart, setCart] = useState<CartRow[]>([]);
  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedAddressId, setSelectedAddressId] = useState<string>("");
  const [paymentMethod, setPaymentMethod] = useState<CustomerPaymentMethod>("cod");
  const [notes, setNotes] = useState("");
  const [placing, setPlacing] = useState(false);

  // Coupon state
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [applyingCoupon, setApplyingCoupon] = useState(false);

  // Tax & currency state
  const [taxRules, setTaxRules] = useState<TaxRule[]>([]);
  const [currencies, setCurrencies] = useState<Currency[]>([]);
  const [selectedCurrencyId, setSelectedCurrencyId] = useState<string>("");

  const customerId = profile?.id;

  const loadData = useCallback(async () => {
    if (!customerId) return;
    setLoading(true);
    setError(null);
    try {
      const [cartRes, addrRes] = await Promise.all([
        supabase
          .from("customer_cart")
          .select("*, product:products(*, factory:profiles!factory_id(company_name))")
          .eq("customer_id", customerId),
        supabase
          .from("customer_addresses")
          .select("*, city:cities(name), governorate:governorates(name), country:countries(name)")
          .eq("customer_id", customerId)
          .order("created_at", { ascending: false }),
      ]);
      if (cartRes.error) throw cartRes.error;
      if (addrRes.error) throw addrRes.error;

      const cartItems = (cartRes.data as CartRow[]) ?? [];
      const addrItems = (addrRes.data as CustomerAddress[]) ?? [];
      setCart(cartItems);
      setAddresses(addrItems);

      // Auto-select the default address if present
      const defaultAddr = addrItems.find((a) => a.is_default);
      if (defaultAddr) {
        setSelectedAddressId(defaultAddr.id);
      } else if (addrItems.length > 0) {
        setSelectedAddressId(addrItems[0].id);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  useEffect(() => {
    if (customerId) loadData();
  }, [customerId, loadData]);

  // Load currencies on mount
  useEffect(() => {
    getCurrencies()
      .then((cs) => {
        setCurrencies(cs);
        if (cs.length > 0) {
          setSelectedCurrencyId(cs[0].id);
        }
      })
      .catch(() => setCurrencies([]));
  }, []);

  const selectedAddress =
    addresses.find((a) => a.id === selectedAddressId) ?? null;

  // Load tax rules when the selected address's country changes
  useEffect(() => {
    const countryId = selectedAddress?.country_id ?? null;
    getTaxRules(countryId)
      .then(setTaxRules)
      .catch(() => setTaxRules([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedAddress?.country_id]);

  const baseCurrency = currencies[0] ?? null;
  const selectedCurrency =
    currencies.find((c) => c.id === selectedCurrencyId) ?? baseCurrency;
  const exchangeRate =
    baseCurrency && selectedCurrency
      ? selectedCurrency.exchange_rate_to_usd / baseCurrency.exchange_rate_to_usd
      : 1;

  const formatPrice = (n: number) => {
    const converted = (n ?? 0) * exchangeRate;
    if (selectedCurrency) {
      const formatted = new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US", {
        minimumFractionDigits: 0,
        maximumFractionDigits: selectedCurrency.decimal_places || 0,
      }).format(converted);
      const symbol =
        lang === "ar" && selectedCurrency.symbol_native
          ? selectedCurrency.symbol_native
          : selectedCurrency.symbol;
      return `${formatted} ${symbol}`;
    }
    return new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-GB", {
      style: "currency",
      currency: "EGP",
      maximumFractionDigits: 0,
    }).format(n ?? 0);
  };

  const productName = (p: Product | null | undefined): string => {
    if (!p) return "—";
    return lang === "ar" && p.name_ar ? p.name_ar : p.name;
  };

  const formatFullAddress = (addr: CustomerAddress): string => {
    const parts = [
      addr.address_line1,
      addr.address_line2,
      addr.city?.name,
      addr.governorate?.name,
      addr.country?.name,
      addr.postal_code,
    ].filter(Boolean);
    return parts.join(", ");
  };

  const subtotal = cart.reduce(
    (sum, it) => sum + (it.unit_price ?? 0) * (it.quantity ?? 0),
    0
  );
  const discountAmount = couponDiscount;
  const discountedSubtotal = subtotal - discountAmount;
  const taxAmount = calculateTax(discountedSubtotal, taxRules, !!appliedCoupon);
  const shipping = 0;
  const grandTotal = discountedSubtotal + taxAmount + shipping;

  // ---- Coupon handlers ----
  async function handleApplyCoupon() {
    if (!customerId || !couponCode.trim()) return;
    setCouponError(null);
    setApplyingCoupon(true);
    try {
      const result = await validateCoupon(couponCode, subtotal, customerId);
      if (result.valid && result.coupon) {
        setAppliedCoupon(result.coupon);
        setCouponDiscount(result.discountAmount ?? 0);
        setCouponError(null);
      } else {
        setAppliedCoupon(null);
        setCouponDiscount(0);
        const errKey = result.error ? `order.${result.error}` : "order.couponInvalid";
        setCouponError(t(errKey));
      }
    } catch {
      setAppliedCoupon(null);
      setCouponDiscount(0);
      setCouponError(t("order.couponInvalid"));
    } finally {
      setApplyingCoupon(false);
    }
  }

  function handleRemoveCoupon() {
    setAppliedCoupon(null);
    setCouponDiscount(0);
    setCouponCode("");
    setCouponError(null);
  }

  async function handlePlaceOrder() {
    if (!customerId) return;

    if (cart.length === 0) {
      notify(t("customer.emptyCartCheckout"), "error");
      return;
    }
    if (!selectedAddress) {
      notify(t("customer.noAddressSelected"), "error");
      return;
    }

    setPlacing(true);
    try {
      // Generate order number: count existing orders for this customer + 1 → CO-001
      const { count, error: countErr } = await supabase
        .from("customer_orders")
        .select("id", { count: "exact", head: true })
        .eq("customer_id", customerId);
      if (countErr) throw countErr;
      const nextNum = (count ?? 0) + 1;
      const orderNumber = `CO-${String(nextNum).padStart(3, "0")}`;

      // Snapshot of the selected address
      const addressSnapshot: Record<string, unknown> = {
        label: selectedAddress.label,
        recipient_name: selectedAddress.recipient_name,
        phone: selectedAddress.phone,
        address_line1: selectedAddress.address_line1,
        address_line2: selectedAddress.address_line2,
        city: selectedAddress.city?.name ?? null,
        governorate: selectedAddress.governorate?.name ?? null,
        country: selectedAddress.country?.name ?? null,
        postal_code: selectedAddress.postal_code,
      };

      // 1. Create the customer_orders record
      const { data: orderData, error: orderErr } = await supabase
        .from("customer_orders")
        .insert({
          order_number: orderNumber,
          customer_id: customerId,
          address_id: selectedAddress.id,
          shipping_address_snapshot: addressSnapshot,
          status: "pending",
          subtotal,
          shipping_amount: shipping,
          discount_amount: discountAmount,
          tax_amount: taxAmount,
          total: grandTotal,
          payment_method: paymentMethod,
          payment_status: "unpaid",
          notes: notes.trim() || null,
          coupon_id: appliedCoupon?.id ?? null,
          coupon_code: appliedCoupon?.code ?? null,
          exchange_rate: exchangeRate,
          base_currency_id: baseCurrency?.id ?? null,
          currency_id: selectedCurrency?.id ?? null,
        })
        .select()
        .single();
      if (orderErr) throw orderErr;

      const orderId = orderData.id;

      // 2. Create customer_order_items for each cart item (snapshots)
      const orderItems = cart.map((item) => ({
        order_id: orderId,
        product_id: item.product_id,
        factory_id: item.factory_id,
        product_name: productName(item.product),
        product_image: item.product?.image_url ?? null,
        quantity: item.quantity,
        unit_price: item.unit_price,
        line_total: (item.unit_price ?? 0) * (item.quantity ?? 0),
      }));

      const { error: itemsErr } = await supabase
        .from("customer_order_items")
        .insert(orderItems);
      if (itemsErr) throw itemsErr;

      // 3. Generate and create invoice
      const { count: invCount } = await supabase
        .from("customer_invoices")
        .select("id", { count: "exact", head: true });
      const invoiceNumber = generateInvoiceNumber("INV-C", invCount ?? 0);
      await supabase.from("customer_invoices").insert({
        invoice_number: invoiceNumber,
        customer_id: customerId,
        order_id: orderId,
        status: "issued",
        subtotal,
        discount_amount: discountAmount,
        tax_amount: taxAmount,
        shipping_amount: shipping,
        total: grandTotal,
        currency_id: selectedCurrency?.id ?? null,
        issue_date: new Date().toISOString().split("T")[0],
      });

      // 4. Reserve inventory for each cart item
      const reservationResults = await Promise.all(
        cart.map((item) =>
          reserveInventory(
            item.product_id,
            item.factory_id,
            "customer",
            orderId,
            item.quantity,
          ),
        ),
      );
      const failedReservations = reservationResults.filter((r) => !r.success);
      if (failedReservations.length > 0) {
        notify(t("order.inventoryReservationWarning"), "error");
      }

      // 5. Create order event
      await createOrderEvent(
        "customer",
        orderId,
        "created",
        t("order.eventCreated"),
      );

      // 6. Record coupon usage if a coupon was applied
      if (appliedCoupon) {
        await recordCouponUsage(appliedCoupon.id, customerId, orderId, subtotal);
      }

      // 7. Clear the customer cart
      const { error: clearErr } = await supabase
        .from("customer_cart")
        .delete()
        .eq("customer_id", customerId);
      if (clearErr) throw clearErr;

      // 8. Create a customer notification
      const { error: notifErr } = await supabase
        .from("customer_notifications")
        .insert({
          customer_id: customerId,
          type: "order",
          title: t("customer.orderPlaced"),
          body: `${t("customer.orderNumber")}: ${orderNumber}`,
          link: null,
          read_at: null,
        });
      if (notifErr) throw notifErr;

      // 9. Success message + navigate to orders
      notify(`${t("customer.orderPlaced")} — ${orderNumber}`, "success");
      onNavigate?.("cu-orders");
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e), "error");
    } finally {
      setPlacing(false);
    }
  }

  if (loading) {
    return (
      <div>
        <PageHeader title={t("customer.checkoutPrep")} description={t("customer.checkoutSub")} />
        <div className="space-y-4">
          <div className="skeleton h-48 rounded-2xl" />
          <div className="skeleton h-64 rounded-2xl" />
          <div className="skeleton h-48 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title={t("customer.checkoutPrep")} description={t("customer.checkoutSub")} />
        <ErrorState message={error} />
      </div>
    );
  }

  // Empty cart guard
  if (cart.length === 0) {
    return (
      <div>
        <PageHeader title={t("customer.checkoutPrep")} description={t("customer.checkoutSub")} />
        <EmptyState
          title={t("customer.emptyCartCheckout")}
          action={
            <Button size="sm" onClick={() => onNavigate?.("cu-cart")}>
              <ShoppingBag className="w-4 h-4" /> {t("customer.continueShopping")}
            </Button>
          }
        />
      </div>
    );
  }

  // No addresses guard
  if (addresses.length === 0) {
    return (
      <div>
        <PageHeader title={t("customer.checkoutPrep")} description={t("customer.checkoutSub")} />
        <EmptyState
          title={t("customer.noAddressSelected")}
          message={t("customer.selectAddress")}
          action={
            <Button size="sm" onClick={() => onNavigate?.("cu-addresses")}>
              <Plus className="w-4 h-4" /> {t("customer.addAddress")}
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div>
      <PageHeader title={t("customer.checkoutPrep")} description={t("customer.checkoutSub")} />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form sections */}
        <div className="lg:col-span-2 space-y-5">
          {/* 1. Shipping address */}
          <section className="bg-white rounded-2xl border border-secondary-200 p-5">
            <h2 className="font-display text-base font-700 text-secondary-900 mb-4 flex items-center gap-2">
              <MapPin className="w-4 h-4 text-primary-600" />
              {t("customer.shippingAddress")}
            </h2>
            <div className="space-y-2">
              {addresses.map((addr) => {
                const isSelected = addr.id === selectedAddressId;
                return (
                  <label
                    key={addr.id}
                    className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-all ${
                      isSelected
                        ? "border-primary-400 bg-primary-50/50 ring-1 ring-primary-200"
                        : "border-secondary-200 hover:border-secondary-300 hover:bg-secondary-50/50"
                    }`}
                  >
                    <input
                      type="radio"
                      name="shipping-address"
                      value={addr.id}
                      checked={isSelected}
                      onChange={() => setSelectedAddressId(addr.id)}
                      className="mt-1 w-4 h-4 text-primary-600 accent-primary-600 shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1">
                        <p className="text-sm font-700 text-secondary-900">{addr.label}</p>
                        {addr.is_default && (
                          <Badge tone="success" dot>
                            {t("customer.defaultAddress")}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-secondary-500">
                        {addr.recipient_name}
                        {addr.phone ? ` · ${addr.phone}` : ""}
                      </p>
                      <p className="text-sm text-secondary-600 mt-1 leading-relaxed">
                        {formatFullAddress(addr)}
                      </p>
                    </div>
                  </label>
                );
              })}
              <button
                onClick={() => onNavigate?.("cu-addresses")}
                className="text-xs font-600 text-primary-600 hover:text-primary-700 inline-flex items-center gap-1 mt-2"
              >
                <Plus className="w-3.5 h-3.5" />
                {t("customer.addAddress")}
              </button>
            </div>
          </section>

          {/* 2. Payment method */}
          <section className="bg-white rounded-2xl border border-secondary-200 p-5">
            <h2 className="font-display text-base font-700 text-secondary-900 mb-4 flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-primary-600" />
              {t("customer.paymentMethod")}
            </h2>
            <div className="space-y-2">
              {PAYMENT_METHODS.map((pm) => {
                const Icon = pm.icon;
                const isSelected = paymentMethod === pm.value;
                return (
                  <label
                    key={pm.value}
                    className={`flex items-center gap-3 p-4 rounded-xl border cursor-pointer transition-all ${
                      isSelected
                        ? "border-primary-400 bg-primary-50/50 ring-1 ring-primary-200"
                        : "border-secondary-200 hover:border-secondary-300 hover:bg-secondary-50/50"
                    }`}
                  >
                    <input
                      type="radio"
                      name="payment-method"
                      value={pm.value}
                      checked={isSelected}
                      onChange={() => setPaymentMethod(pm.value)}
                      className="w-4 h-4 text-primary-600 accent-primary-600 shrink-0"
                    />
                    <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${isSelected ? "bg-primary-100 text-primary-600" : "bg-secondary-100 text-secondary-500"}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-sm font-600 text-secondary-700">
                      {t(pm.labelKey)}
                    </span>
                  </label>
                );
              })}
            </div>
          </section>

          {/* 3. Order notes */}
          <section className="bg-white rounded-2xl border border-secondary-200 p-5">
            <h2 className="font-display text-base font-700 text-secondary-900 mb-4 flex items-center gap-2">
              <Package className="w-4 h-4 text-primary-600" />
              {t("customer.orderNotes")}
            </h2>
            <Field label={t("customer.orderNotes")}>
              <Textarea
                rows={4}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t("customer.orderNotes")}
              />
            </Field>
          </section>
        </div>

        {/* 4. Order summary */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-2xl border border-secondary-200 p-5 lg:sticky lg:top-4">
            <h2 className="font-display text-base font-700 text-secondary-900 mb-4">
              {t("customer.orderSummary")}
            </h2>

            {/* Items */}
            <div className="space-y-3 mb-4 max-h-64 overflow-y-auto scrollbar-thin">
              {cart.map((item) => {
                const lineTotal = (item.unit_price ?? 0) * (item.quantity ?? 0);
                return (
                  <div key={item.id} className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-lg bg-secondary-50 flex items-center justify-center shrink-0 overflow-hidden">
                      {item.product?.image_url ? (
                        <img
                          src={item.product.image_url}
                          alt={productName(item.product)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Package className="w-5 h-5 text-secondary-300" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-600 text-secondary-700 line-clamp-1">
                        {productName(item.product)}
                      </p>
                      <p className="text-[11px] text-secondary-400 tabular-nums">
                        {item.quantity} × {formatPrice(item.unit_price ?? 0)}
                      </p>
                    </div>
                    <p className="text-xs font-700 text-secondary-900 tabular-nums shrink-0">
                      {formatPrice(lineTotal)}
                    </p>
                  </div>
                );
              })}
            </div>

            {/* Currency selector */}
            {currencies.length > 0 && (
              <div className="mb-4">
                <label className="text-xs font-600 text-secondary-500 mb-1.5 block">
                  {t("order.currency")}
                </label>
                <select
                  value={selectedCurrencyId}
                  onChange={(e) => setSelectedCurrencyId(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm rounded-xl border border-secondary-200 focus:border-primary-400 focus:ring-1 focus:ring-primary-200 outline-none bg-white"
                >
                  {currencies.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} — {c.symbol}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Coupon */}
            <div className="mb-4">
              {appliedCoupon ? (
                <div className="flex items-center justify-between p-3 rounded-xl bg-success-50 border border-success-200">
                  <div className="flex items-center gap-2 min-w-0">
                    <Tag className="w-4 h-4 text-success-600 shrink-0" />
                    <div className="min-w-0">
                      <p className="text-xs font-700 text-success-700 truncate">
                        {appliedCoupon.code}
                      </p>
                      <p className="text-[11px] text-success-600">
                        {t("order.couponApplied")}
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={handleRemoveCoupon}
                    className="text-error-500 hover:text-error-700 p-1 shrink-0"
                    aria-label={t("order.removeCoupon")}
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              ) : (
                <div>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Tag className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary-400 pointer-events-none" />
                      <input
                        type="text"
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleApplyCoupon();
                          }
                        }}
                        placeholder={t("order.couponCode")}
                        className="w-full pl-9 pr-3 py-2.5 text-sm rounded-xl border border-secondary-200 focus:border-primary-400 focus:ring-1 focus:ring-primary-200 outline-none"
                      />
                    </div>
                    <Button
                      size="sm"
                      loading={applyingCoupon}
                      disabled={!couponCode.trim()}
                      onClick={handleApplyCoupon}
                    >
                      {t("order.applyCoupon")}
                    </Button>
                  </div>
                  {couponError && (
                    <p className="text-xs text-error-500 mt-1.5">{couponError}</p>
                  )}
                </div>
              )}
            </div>

            {/* Totals */}
            <dl className="space-y-3 border-t border-secondary-100 pt-4">
              <div className="flex items-center justify-between">
                <dt className="text-sm text-secondary-500">{t("customer.subtotal")}</dt>
                <dd className="text-sm font-700 text-secondary-900 tabular-nums">
                  {formatPrice(subtotal)}
                </dd>
              </div>
              {appliedCoupon && discountAmount > 0 && (
                <div className="flex items-center justify-between">
                  <dt className="text-sm text-success-600 flex items-center gap-1.5">
                    <Percent className="w-3.5 h-3.5" />
                    {t("order.discount")}
                    <button
                      onClick={handleRemoveCoupon}
                      className="text-error-400 hover:text-error-600 inline-flex items-center gap-0.5 text-xs"
                    >
                      <X className="w-3 h-3" />
                      {t("order.removeCoupon")}
                    </button>
                  </dt>
                  <dd className="text-sm font-700 text-success-600 tabular-nums">
                    −{formatPrice(discountAmount)}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between">
                <dt className="text-sm text-secondary-500">{t("order.tax")}</dt>
                <dd className="text-sm font-700 text-secondary-900 tabular-nums">
                  {formatPrice(taxAmount)}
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
                  {t("order.grandTotal")}
                </dt>
                <dd className="text-lg font-800 text-secondary-900 tabular-nums">
                  {formatPrice(grandTotal)}
                </dd>
              </div>
            </dl>

            <Button
              className="w-full mt-5"
              size="lg"
              loading={placing}
              disabled={!selectedAddressId}
              onClick={handlePlaceOrder}
            >
              <CheckCircle2 className="w-4 h-4" />
              {t("customer.placeOrder")}
            </Button>
            {!selectedAddressId && (
              <p className="text-xs text-error-500 text-center mt-2">
                {t("customer.noAddressSelected")}
              </p>
            )}
            <button
              onClick={() => onNavigate?.("cu-cart")}
              className="w-full text-xs font-600 text-secondary-500 hover:text-secondary-700 inline-flex items-center justify-center gap-1 mt-3"
            >
              <ArrowRight className="w-3 h-3 rtl:rotate-180" />
              {t("common.cancel")}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
