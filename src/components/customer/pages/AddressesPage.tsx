import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import type { CustomerAddress, Country, Governorate, City } from "@/lib/types";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import Modal from "@/components/ui/Modal";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { Field, Input, Select, Toggle } from "@/components/ui/Field";
import { PageHeader, EmptyState, ErrorState } from "@/components/ui/states";
import {
  MapPin,
  Plus,
  Pencil,
  Trash2,
  Star,
  CheckCircle2,
  Phone,
  User,
} from "lucide-react";

interface AddressesPageProps {
  onNavigate?: (section: string) => void;
}

interface AddressFormState {
  label: string;
  recipient_name: string;
  phone: string;
  address_line1: string;
  address_line2: string;
  country_id: string;
  governorate_id: string;
  city_id: string;
  postal_code: string;
  is_default: boolean;
}

const EMPTY_FORM: AddressFormState = {
  label: "",
  recipient_name: "",
  phone: "",
  address_line1: "",
  address_line2: "",
  country_id: "",
  governorate_id: "",
  city_id: "",
  postal_code: "",
  is_default: false,
};

export default function AddressesPage({ onNavigate }: AddressesPageProps) {
  const { profile } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();

  const [addresses, setAddresses] = useState<CustomerAddress[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Cascading select options
  const [countries, setCountries] = useState<Country[]>([]);
  const [governorates, setGovernorates] = useState<Governorate[]>([]);
  const [cities, setCities] = useState<City[]>([]);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<AddressFormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Delete confirm
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleteLabel, setDeleteLabel] = useState("");
  const [deleting, setDeleting] = useState(false);

  // Default confirm
  const [defaultId, setDefaultId] = useState<string | null>(null);
  const [defaultLabel, setDefaultLabel] = useState("");
  const [settingDefault, setSettingDefault] = useState(false);

  const customerId = profile?.id;

  const loadAddresses = useCallback(async () => {
    if (!customerId) return;
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from("customer_addresses")
        .select(
          "*, city:cities(name), governorate:governorates(name), country:countries(name)"
        )
        .eq("customer_id", customerId)
        .order("created_at", { ascending: false });
      if (err) throw err;
      setAddresses((data as CustomerAddress[]) ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [customerId]);

  // Load all countries once for the selects
  useEffect(() => {
    let active = true;
    (async () => {
      const { data, error: err } = await supabase
        .from("countries")
        .select("*")
        .order("display_order", { ascending: true });
      if (err) {
        if (active) setCountries([]);
        return;
      }
      if (active) setCountries((data as Country[]) ?? []);
    })();
    return () => {
      active = false;
    };
  }, []);

  // Load governorates filtered by selected country
  const loadGovernorates = useCallback(async (countryId: string) => {
    if (!countryId) {
      setGovernorates([]);
      return;
    }
    const { data } = await supabase
      .from("governorates")
      .select("*")
      .eq("country_id", countryId)
      .order("display_order", { ascending: true });
    setGovernorates((data as Governorate[]) ?? []);
  }, []);

  // Load cities filtered by selected governorate
  const loadCities = useCallback(async (governorateId: string) => {
    if (!governorateId) {
      setCities([]);
      return;
    }
    const { data } = await supabase
      .from("cities")
      .select("*")
      .eq("governorate_id", governorateId)
      .order("display_order", { ascending: true });
    setCities((data as City[]) ?? []);
  }, []);

  useEffect(() => {
    if (customerId) loadAddresses();
  }, [customerId, loadAddresses]);

  function openAdd() {
    setEditingId(null);
    setForm({ ...EMPTY_FORM, recipient_name: profile?.full_name ?? "", phone: profile?.phone ?? "" });
    setFormError(null);
    setGovernorates([]);
    setCities([]);
    setModalOpen(true);
  }

  async function openEdit(addr: CustomerAddress) {
    setEditingId(addr.id);
    setForm({
      label: addr.label ?? "",
      recipient_name: addr.recipient_name ?? "",
      phone: addr.phone ?? "",
      address_line1: addr.address_line1 ?? "",
      address_line2: addr.address_line2 ?? "",
      country_id: addr.country_id ?? "",
      governorate_id: addr.governorate_id ?? "",
      city_id: addr.city_id ?? "",
      postal_code: addr.postal_code ?? "",
      is_default: addr.is_default ?? false,
    });
    setFormError(null);
    setModalOpen(true);
    // Preload dependent selects
    if (addr.country_id) await loadGovernorates(addr.country_id);
    if (addr.governorate_id) await loadCities(addr.governorate_id);
  }

  function update<K extends keyof AddressFormState>(
    key: K,
    value: AddressFormState[K]
  ) {
    setForm((f) => ({ ...f, [key]: value }));
  }

  async function handleCountryChange(countryId: string) {
    setForm((f) => ({ ...f, country_id: countryId, governorate_id: "", city_id: "" }));
    setCities([]);
    await loadGovernorates(countryId);
  }

  async function handleGovernorateChange(governorateId: string) {
    setForm((f) => ({ ...f, governorate_id: governorateId, city_id: "" }));
    await loadCities(governorateId);
  }

  async function handleSave() {
    if (!customerId) return;
    setFormError(null);

    if (
      !form.label.trim() ||
      !form.recipient_name.trim() ||
      !form.address_line1.trim() ||
      !form.country_id ||
      !form.governorate_id ||
      !form.city_id
    ) {
      setFormError(t("error.requiredFields"));
      return;
    }

    setSaving(true);
    try {
      // If marking as default, unset previous default first
      if (form.is_default) {
        const { error: unErr } = await supabase
          .from("customer_addresses")
          .update({ is_default: false })
          .eq("customer_id", customerId)
          .eq("is_default", true);
        if (unErr) throw unErr;
      }

      const payload = {
        customer_id: customerId,
        label: form.label.trim(),
        recipient_name: form.recipient_name.trim(),
        phone: form.phone.trim() || null,
        address_line1: form.address_line1.trim(),
        address_line2: form.address_line2.trim() || null,
        country_id: form.country_id || null,
        governorate_id: form.governorate_id || null,
        city_id: form.city_id || null,
        postal_code: form.postal_code.trim() || null,
        is_default: form.is_default,
      };

      if (editingId) {
        const { error: upErr } = await supabase
          .from("customer_addresses")
          .update(payload)
          .eq("id", editingId);
        if (upErr) throw upErr;
      } else {
        const { error: inErr } = await supabase
          .from("customer_addresses")
          .insert(payload);
        if (inErr) throw inErr;
      }

      setModalOpen(false);
      notify(t("common.save"), "success");
      await loadAddresses();
    } catch (e) {
      setFormError(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!customerId || !deleteId) return;
    setDeleting(true);
    try {
      const { error: err } = await supabase
        .from("customer_addresses")
        .delete()
        .eq("id", deleteId);
      if (err) throw err;
      setDeleteId(null);
      notify(t("common.delete"), "success");
      await loadAddresses();
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e), "error");
    } finally {
      setDeleting(false);
    }
  }

  async function handleConfirmDefault() {
    if (!customerId || !defaultId) return;
    setSettingDefault(true);
    try {
      // Unset all defaults for this customer, then set the chosen one
      const { error: unErr } = await supabase
        .from("customer_addresses")
        .update({ is_default: false })
        .eq("customer_id", customerId)
        .eq("is_default", true);
      if (unErr) throw unErr;

      const { error: upErr } = await supabase
        .from("customer_addresses")
        .update({ is_default: true })
        .eq("id", defaultId);
      if (upErr) throw upErr;

      setDefaultId(null);
      notify(t("customer.setAsDefault"), "success");
      await loadAddresses();
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e), "error");
    } finally {
      setSettingDefault(false);
    }
  }

  const countryOptions = countries.map((c) => ({
    value: c.id,
    label: lang === "ar" && c.name_ar ? c.name_ar : c.name,
  }));
  const governorateOptions = governorates.map((g) => ({
    value: g.id,
    label: lang === "ar" && g.name_ar ? g.name_ar : g.name,
  }));
  const cityOptions = cities.map((c) => ({
    value: c.id,
    label: lang === "ar" && c.name_ar ? c.name_ar : c.name,
  }));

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

  if (loading) {
    return (
      <div>
        <PageHeader title={t("customer.addresses")} description={t("customer.addressesSub")} />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="skeleton h-48 rounded-2xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title={t("customer.addresses")} description={t("customer.addressesSub")} />
        <ErrorState message={error} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={t("customer.addresses")}
        description={t("customer.addressesSub")}
        action={
          <Button size="sm" onClick={openAdd}>
            <Plus className="w-4 h-4" /> {t("customer.addAddress")}
          </Button>
        }
      />

      {addresses.length === 0 ? (
        <EmptyState
          title={t("customer.noAddresses")}
          action={
            <div className="flex items-center gap-2">
              <Button size="sm" onClick={openAdd}>
                <Plus className="w-4 h-4" /> {t("customer.addAddress")}
              </Button>
              <Button
                size="sm"
                variant="outline"
                onClick={() => onNavigate?.("cu-dashboard")}
              >
                {t("customer.continueShopping")}
              </Button>
            </div>
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {addresses.map((addr) => (
            <div
              key={addr.id}
              className="bg-white rounded-2xl border border-secondary-200 p-5 flex flex-col"
            >
              <div className="flex items-start justify-between gap-3 mb-3">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-9 h-9 rounded-lg bg-accent-50 text-accent-600 flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-700 text-secondary-900 truncate">
                      {addr.label}
                    </p>
                    <p className="text-xs text-secondary-400 truncate">
                      {addr.recipient_name}
                      {addr.phone ? ` · ${addr.phone}` : ""}
                    </p>
                  </div>
                </div>
                {addr.is_default && (
                  <Badge tone="success" dot>
                    <Star className="w-3 h-3" />
                    {t("customer.defaultAddress")}
                  </Badge>
                )}
              </div>

              <div className="space-y-2 text-sm text-secondary-600 flex-1">
                <div className="flex items-start gap-2">
                  <User className="w-4 h-4 text-secondary-400 shrink-0 mt-0.5" />
                  <span>{addr.recipient_name}</span>
                </div>
                {addr.phone && (
                  <div className="flex items-start gap-2">
                    <Phone className="w-4 h-4 text-secondary-400 shrink-0 mt-0.5" />
                    <span>{addr.phone}</span>
                  </div>
                )}
                <div className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-secondary-400 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{formatFullAddress(addr)}</span>
                </div>
              </div>

              <div className="flex items-center gap-2 mt-4 pt-4 border-t border-secondary-100">
                {!addr.is_default && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      setDefaultId(addr.id);
                      setDefaultLabel(addr.label);
                    }}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {t("customer.setAsDefault")}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => openEdit(addr)}
                  className="text-secondary-600"
                >
                  <Pencil className="w-3.5 h-3.5" /> {t("customer.editAddress")}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setDeleteId(addr.id);
                    setDeleteLabel(addr.label);
                  }}
                  className="text-error-600 hover:text-error-700 hover:bg-error-50"
                >
                  <Trash2 className="w-3.5 h-3.5" /> {t("common.delete")}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit modal */}
      <Modal
        open={modalOpen}
        title={editingId ? t("customer.editAddress") : t("customer.addAddress")}
        description={t("customer.addressesSub")}
        onClose={() => setModalOpen(false)}
        size="lg"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setModalOpen(false)} disabled={saving}>
              {t("common.cancel")}
            </Button>
            <Button size="sm" onClick={handleSave} loading={saving}>
              {t("common.save")}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {formError && (
            <div className="p-3 rounded-lg bg-error-50 border border-error-200 text-sm text-error-700">
              {formError}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label={t("customer.addressLabel")} required>
              <Input
                value={form.label}
                onChange={(e) => update("label", e.target.value)}
                placeholder="Home, Office…"
              />
            </Field>
            <Field label={t("customer.recipientName")} required>
              <Input
                value={form.recipient_name}
                onChange={(e) => update("recipient_name", e.target.value)}
              />
            </Field>
            <Field label={t("common.phone")}>
              <Input
                value={form.phone}
                onChange={(e) => update("phone", e.target.value)}
              />
            </Field>
            <Field label={t("customer.postalCode")}>
              <Input
                value={form.postal_code}
                onChange={(e) => update("postal_code", e.target.value)}
              />
            </Field>
          </div>

          <Field label={t("customer.addressLine1")} required>
            <Input
              value={form.address_line1}
              onChange={(e) => update("address_line1", e.target.value)}
            />
          </Field>
          <Field label={t("customer.addressLine2")}>
            <Input
              value={form.address_line2}
              onChange={(e) => update("address_line2", e.target.value)}
            />
          </Field>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label={t("auth.country")} required>
              <Select
                options={countryOptions}
                placeholder={t("auth.country")}
                value={form.country_id}
                onChange={(e) => handleCountryChange(e.target.value)}
              />
            </Field>
            <Field label={t("auth.governorate")} required>
              <Select
                options={governorateOptions}
                placeholder={t("auth.governorate")}
                value={form.governorate_id}
                disabled={!form.country_id}
                onChange={(e) => handleGovernorateChange(e.target.value)}
              />
            </Field>
            <Field label={t("auth.city")} required>
              <Select
                options={cityOptions}
                placeholder={t("auth.city")}
                value={form.city_id}
                disabled={!form.governorate_id}
                onChange={(e) => update("city_id", e.target.value)}
              />
            </Field>
          </div>

          <div className="flex items-center justify-between p-3 rounded-lg bg-secondary-50 border border-secondary-200">
            <div>
              <p className="text-sm font-600 text-secondary-700">
                {t("customer.defaultAddress")}
              </p>
              <p className="text-xs text-secondary-400">
                {t("customer.addressesSub")}
              </p>
            </div>
            <Toggle
              checked={form.is_default}
              onChange={(checked) => update("is_default", checked)}
              label={t("customer.defaultAddress")}
            />
          </div>
        </div>
      </Modal>

      {/* Delete confirm */}
      <ConfirmDialog
        open={!!deleteId}
        title={t("common.delete")}
        message={deleteLabel}
        confirmLabel={t("common.delete")}
        cancelLabel={t("common.cancel")}
        destructive
        loading={deleting}
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteId(null)}
      />

      {/* Set default confirm */}
      <ConfirmDialog
        open={!!defaultId}
        title={t("customer.setAsDefault")}
        message={defaultLabel}
        confirmLabel={t("customer.setAsDefault")}
        cancelLabel={t("common.cancel")}
        loading={settingDefault}
        onConfirm={handleConfirmDefault}
        onCancel={() => setDefaultId(null)}
      />
    </div>
  );
}
