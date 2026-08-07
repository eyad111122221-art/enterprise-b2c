import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useCountry } from "@/context/CountryContext";
import type { Region, Governorate, City } from "@/lib/types";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Input, Field, Select, Toggle } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { PageHeader, EmptyState, TableSkeleton } from "@/components/ui/states";
import { Plus, Pencil, Trash2, MapPin, ChevronRight, ArrowLeft } from "lucide-react";

type Level = "governorates" | "cities";

export default function GeographyPage() {
  const { activeCountry } = useCountry();
  const [level, setLevel] = useState<Level>("governorates");
  const [regions, setRegions] = useState<Region[]>([]);
  const [governorates, setGovernorates] = useState<Governorate[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [selectedGov, setSelectedGov] = useState<Governorate | null>(null);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Governorate | City | null>(null);
  const [form, setForm] = useState<Record<string, unknown>>({});
  const [saving, setSaving] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!activeCountry) return;
    setLoading(true);
    Promise.all([
      supabase.from("regions").select("*").eq("country_id", activeCountry.id).order("display_order"),
      supabase.from("governorates").select("*, region:regions(*)").eq("country_id", activeCountry.id).order("display_order"),
    ]).then(([r, g]) => {
      setRegions((r.data as Region[]) ?? []);
      setGovernorates((g.data as Governorate[]) ?? []);
      setLoading(false);
    });
  }, [activeCountry]);

  useEffect(() => {
    if (!selectedGov) {
      setCities([]);
      return;
    }
    supabase
      .from("cities")
      .select("*")
      .eq("governorate_id", selectedGov.id)
      .order("display_order")
      .then(({ data }) => setCities((data as City[]) ?? []));
  }, [selectedGov]);

  if (!activeCountry) {
    return <div><PageHeader title="Regions & Cities" /><div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="Select a country" message="Choose a market to manage its geography." /></div></div>;
  }

  const openCreateGov = () => {
    setEditing(null);
    setForm({ is_active: true, delivery_available: true, display_order: governorates.length + 1 });
    setLevel("governorates");
    setModalOpen(true);
  };
  const openEditGov = (g: Governorate) => {
    setEditing(g);
    setForm(g as unknown as Record<string, unknown>);
    setLevel("governorates");
    setModalOpen(true);
  };
  const openCreateCity = () => {
    setEditing(null);
    setForm({ is_active: true, delivery_available: true, display_order: cities.length + 1 });
    setLevel("cities");
    setModalOpen(true);
  };
  const openEditCity = (c: City) => {
    setEditing(c);
    setForm(c as unknown as Record<string, unknown>);
    setLevel("cities");
    setModalOpen(true);
  };

  const saveGov = async () => {
    setSaving(true);
    const payload = {
      country_id: activeCountry.id,
      region_id: form.region_id || null,
      name: form.name,
      name_ar: form.name_ar || null,
      code: form.code || null,
      delivery_available: form.delivery_available ?? true,
      display_order: form.display_order ?? 0,
      is_active: form.is_active ?? true,
    };
    if (editing) await supabase.from("governorates").update(payload).eq("id", (editing as Governorate).id);
    else await supabase.from("governorates").insert(payload);
    setSaving(false);
    setModalOpen(false);
    const { data } = await supabase.from("governorates").select("*, region:regions(*)").eq("country_id", activeCountry.id).order("display_order");
    setGovernorates((data as Governorate[]) ?? []);
  };

  const saveCity = async () => {
    if (!selectedGov) return;
    setSaving(true);
    const payload = {
      country_id: activeCountry.id,
      governorate_id: selectedGov.id,
      name: form.name,
      name_ar: form.name_ar || null,
      postal_code: form.postal_code || null,
      delivery_available: form.delivery_available ?? true,
      display_order: form.display_order ?? 0,
      is_active: form.is_active ?? true,
    };
    if (editing) await supabase.from("cities").update(payload).eq("id", (editing as City).id);
    else await supabase.from("cities").insert(payload);
    setSaving(false);
    setModalOpen(false);
    const { data } = await supabase.from("cities").select("*").eq("governorate_id", selectedGov.id).order("display_order");
    setCities((data as City[]) ?? []);
  };

  const confirmDelete = async () => {
    if (!deleteId) return;
    setDeleting(true);
    if (level === "governorates") {
      await supabase.from("governorates").delete().eq("id", deleteId);
      const { data } = await supabase.from("governorates").select("*, region:regions(*)").eq("country_id", activeCountry.id).order("display_order");
      setGovernorates((data as Governorate[]) ?? []);
    } else {
      await supabase.from("cities").delete().eq("id", deleteId);
      if (selectedGov) {
        const { data } = await supabase.from("cities").select("*").eq("governorate_id", selectedGov.id).order("display_order");
        setCities((data as City[]) ?? []);
      }
    }
    setDeleting(false);
    setDeleteId(null);
  };

  return (
    <div>
      <PageHeader
        title={selectedGov ? `Cities in ${selectedGov.name}` : "Governorates"}
        description={selectedGov ? `${activeCountry.name} · ${selectedGov.name}` : `${activeCountry.name} — manage governorates and their cities`}
        action={
          selectedGov ? (
            <div className="flex items-center gap-2">
              <Button variant="outline" onClick={() => setSelectedGov(null)}><ArrowLeft className="w-4 h-4" /> Back</Button>
              <Button onClick={openCreateCity}><Plus className="w-4 h-4" /> Add city</Button>
            </div>
          ) : (
            <Button onClick={openCreateGov}><Plus className="w-4 h-4" /> Add governorate</Button>
          )
        }
      />

      {selectedGov ? (
        <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
          {loading ? <div className="p-4"><TableSkeleton cols={4} /></div> : cities.length === 0 ? (
            <EmptyState title="No cities" message={`Add cities within ${selectedGov.name}.`} action={<Button onClick={openCreateCity}><Plus className="w-4 h-4" /> Add city</Button>} />
          ) : (
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-secondary-200 bg-secondary-50/60 text-left">
                    <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">City</th>
                    <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Arabic</th>
                    <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Postal</th>
                    <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Delivery</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {cities.map((c) => (
                    <tr key={c.id} className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50">
                      <td className="px-4 py-3 font-600 text-secondary-900">{c.name}</td>
                      <td className="px-4 py-3 text-secondary-500" dir="rtl">{c.name_ar ?? "—"}</td>
                      <td className="px-4 py-3 text-secondary-500 font-mono text-xs">{c.postal_code ?? "—"}</td>
                      <td className="px-4 py-3"><Badge tone={c.delivery_available ? "success" : "error"} dot>{c.delivery_available ? "Yes" : "No"}</Badge></td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button onClick={() => openEditCity(c)} className="p-1.5 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50"><Pencil className="w-4 h-4" /></button>
                          <button onClick={() => { setLevel("cities"); setDeleteId(c.id); }} className="p-1.5 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
          {loading ? <div className="p-4"><TableSkeleton cols={5} /></div> : governorates.length === 0 ? (
            <EmptyState title="No governorates" message={`Add the first governorate for ${activeCountry.name}.`} action={<Button onClick={openCreateGov}><Plus className="w-4 h-4" /> Add governorate</Button>} />
          ) : (
            <div className="overflow-x-auto scrollbar-thin">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-secondary-200 bg-secondary-50/60 text-left">
                    <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Governorate</th>
                    <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Arabic</th>
                    <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Region</th>
                    <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">Delivery</th>
                    <th className="px-4 py-3"></th>
                  </tr>
                </thead>
                <tbody>
                  {governorates.map((g) => (
                    <tr key={g.id} className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50 group">
                      <td className="px-4 py-3 font-600 text-secondary-900">
                        <button onClick={() => setSelectedGov(g)} className="flex items-center gap-1.5 hover:text-primary-700">
                          {g.name}
                          <ChevronRight className="w-3.5 h-3.5 text-secondary-300 group-hover:text-primary-500" />
                        </button>
                      </td>
                      <td className="px-4 py-3 text-secondary-500" dir="rtl">{g.name_ar ?? "—"}</td>
                      <td className="px-4 py-3"><Badge tone="neutral">{g.region?.name ?? "—"}</Badge></td>
                      <td className="px-4 py-3"><Badge tone={g.delivery_available ? "success" : "error"} dot>{g.delivery_available ? "Yes" : "No"}</Badge></td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button onClick={() => openEditGov(g)} className="p-1.5 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50"><Pencil className="w-4 h-4" /></button>
                          <button onClick={() => { setLevel("governorates"); setDeleteId(g.id); }} className="p-1.5 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50"><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Modal */}
      <Modal
        open={modalOpen}
        title={editing ? (level === "governorates" ? "Edit governorate" : "Edit city") : (level === "governorates" ? "Add governorate" : "Add city")}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={level === "governorates" ? saveGov : saveCity} loading={saving} disabled={!form.name}>
              {editing ? "Save changes" : "Create"}
            </Button>
          </>
        }
      >
        <div className="grid grid-cols-2 gap-4">
          <Field label="Name" required>
            <Input value={(form.name as string) ?? ""} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={level === "governorates" ? "Cairo" : "Nasr City"} />
          </Field>
          <Field label="Arabic name">
            <Input value={(form.name_ar as string) ?? ""} onChange={(e) => setForm({ ...form, name_ar: e.target.value })} placeholder="القاهرة" dir="rtl" />
          </Field>
          {level === "governorates" && (
            <>
              <Field label="Code">
                <Input value={(form.code as string) ?? ""} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="CAI" />
              </Field>
              <Field label="Region">
                <Select
                  value={(form.region_id as string) ?? ""}
                  onChange={(e) => setForm({ ...form, region_id: e.target.value || null })}
                  placeholder="No region"
                  options={regions.map((r) => ({ value: r.id, label: r.name }))}
                />
              </Field>
            </>
          )}
          {level === "cities" && (
            <Field label="Postal code">
              <Input value={(form.postal_code as string) ?? ""} onChange={(e) => setForm({ ...form, postal_code: e.target.value })} placeholder="11811" />
            </Field>
          )}
          <Field label="Display order">
            <Input type="number" value={(form.display_order as number) ?? 0} onChange={(e) => setForm({ ...form, display_order: Number(e.target.value) })} />
          </Field>
          <div className="flex items-center justify-between pt-2 bg-secondary-50 rounded-lg px-4 py-3">
            <p className="text-sm font-600 text-secondary-700">Delivery available</p>
            <Toggle checked={(form.delivery_available as boolean) ?? true} onChange={(v) => setForm({ ...form, delivery_available: v })} />
          </div>
          <div className="col-span-2 flex items-center justify-between bg-secondary-50 rounded-lg px-4 py-3">
            <p className="text-sm font-600 text-secondary-700">Active</p>
            <Toggle checked={(form.is_active as boolean) ?? true} onChange={(v) => setForm({ ...form, is_active: v })} />
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteId}
        title={level === "governorates" ? "Delete governorate?" : "Delete city?"}
        message={level === "governorates" ? "Deleting a governorate also deletes all its cities. This cannot be undone." : "This cannot be undone."}
        destructive
        confirmLabel="Delete"
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteId(null)}
      />
    </div>
  );
}
