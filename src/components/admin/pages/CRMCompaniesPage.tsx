import { useCallback, useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/components/ui/Toast";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Field, Input, Textarea, Select } from "@/components/ui/Field";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import type { CRMCompanyRow, CRMContactPersonRow, CRMContractRow, CompanyType, AccountStatus } from "@/lib/types";
import { Plus, Pencil, Trash2, Building2, Phone, Mail, Globe } from "lucide-react";

const TYPES: CompanyType[] = ["factory", "merchant", "dropshipper"];
const STATUSES: AccountStatus[] = ["prospect", "active", "inactive", "suspended", "churned"];

const STATUS_TONE: Record<AccountStatus, "neutral" | "success" | "warning" | "error"> = {
  prospect: "neutral", active: "success", inactive: "warning", suspended: "error", churned: "error",
};

interface FormState {
  company_type: CompanyType; name: string; industry: string; website: string; phone: string;
  email: string; address: string; city: string; country: string; account_status: AccountStatus;
  annual_revenue: number; employee_count: number; tags: string;
}

const emptyForm: FormState = {
  company_type: "merchant", name: "", industry: "", website: "", phone: "", email: "",
  address: "", city: "", country: "Egypt", account_status: "prospect", annual_revenue: 0, employee_count: 0, tags: "",
};

export default function CRMCompaniesPage() {
  const { profile } = useAuth();
  const effectiveProfile = profile;
  const { notify } = useToast();
  const isAdmin = effectiveProfile?.role === "admin" || effectiveProfile?.role === "super_admin";

  const [companies, setCompanies] = useState<CRMCompanyRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<string>("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CRMCompanyRow | null>(null);
  const [form, setForm] = useState<FormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CRMCompanyRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [detailCompany, setDetailCompany] = useState<CRMCompanyRow | null>(null);
  const [contacts, setContacts] = useState<CRMContactPersonRow[]>([]);
  const [contracts, setContracts] = useState<CRMContractRow[]>([]);

  const load = useCallback(async () => {
    setLoading(true);
    let q = supabase.from("crm_companies").select("*").order("created_at", { ascending: false }).limit(100);
    if (filterType !== "all") q = q.eq("company_type", filterType);
    const { data } = await q;
    setCompanies((data as CRMCompanyRow[]) ?? []);
    setLoading(false);
  }, [filterType]);

  useEffect(() => {
    if (isAdmin) void load();
    else setLoading(false);
  }, [isAdmin, load]);

  const openAdd = () => { setEditing(null); setForm(emptyForm); setModalOpen(true); };

  const openEdit = (c: CRMCompanyRow) => {
    setEditing(c);
    setForm({
      company_type: c.company_type, name: c.name, industry: c.industry ?? "", website: c.website ?? "",
      phone: c.phone ?? "", email: c.email ?? "", address: c.address ?? "", city: c.city ?? "",
      country: c.country ?? "Egypt", account_status: c.account_status,
      annual_revenue: Number(c.annual_revenue), employee_count: c.employee_count, tags: c.tags.join(", "),
    });
    setModalOpen(true);
  };

  const save = async () => {
    if (!form.name.trim()) { notify("Company name is required", "error"); return; }
    setSaving(true);
    const payload = {
      company_type: form.company_type, name: form.name.trim(), industry: form.industry.trim() || null,
      website: form.website.trim() || null, phone: form.phone.trim() || null, email: form.email.trim() || null,
      address: form.address.trim() || null, city: form.city.trim() || null, country: form.country.trim() || null,
      account_status: form.account_status, annual_revenue: form.annual_revenue, employee_count: form.employee_count,
      tags: form.tags.split(",").map((t) => t.trim()).filter(Boolean), assigned_to: effectiveProfile?.id,
    };
    let res;
    if (editing) {
      res = await supabase.from("crm_companies").update({ ...payload, updated_at: new Date().toISOString() }).eq("id", editing.id).select().maybeSingle();
    } else {
      res = await supabase.from("crm_companies").insert(payload).select().maybeSingle();
    }
    setSaving(false);
    if (res.error) { notify(res.error.message, "error"); return; }
    notify("Company saved", "success");
    setModalOpen(false);
    void load();
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    await supabase.from("crm_companies").delete().eq("id", deleteTarget.id);
    setDeleting(false);
    notify("Company deleted", "success");
    setDeleteTarget(null);
    void load();
  };

  const viewDetail = async (c: CRMCompanyRow) => {
    setDetailCompany(c);
    const [contactsRes, contractsRes] = await Promise.all([
      supabase.from("crm_contact_persons").select("*").eq("company_id", c.id).order("is_primary", { ascending: false }),
      supabase.from("crm_contracts").select("*").eq("company_id", c.id).order("created_at", { ascending: false }),
    ]);
    setContacts((contactsRes.data as CRMContactPersonRow[]) ?? []);
    setContracts((contractsRes.data as CRMContractRow[]) ?? []);
  };

  if (!isAdmin) return <ErrorState message="Access denied" />;

  return (
    <div>
      <PageHeader
        title="Companies"
        description="Factory, merchant, and dropshipper CRM records with contacts and contracts."
        action={<Button onClick={openAdd} size="sm"><Plus className="w-4 h-4" /> Add Company</Button>}
      />

      <div className="mb-4">
        <Select value={filterType} onChange={(e) => setFilterType(e.target.value)} className="max-w-xs"
          options={[{ value: "all", label: "All Types" }, ...TYPES.map((t) => ({ value: t, label: t.charAt(0).toUpperCase() + t.slice(1) }))]} />
      </div>

      {loading ? (
        <div className="bg-white rounded-xl border border-secondary-200 p-4"><TableSkeleton rows={5} cols={4} /></div>
      ) : companies.length === 0 ? (
        <div className="bg-white rounded-xl border border-secondary-200"><EmptyState title="No companies found" /></div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {companies.map((c) => (
            <div key={c.id} className="bg-white rounded-xl border border-secondary-200 p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-primary-50 flex items-center justify-center shrink-0">
                    <Building2 className="w-5 h-5 text-primary-600" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-semibold text-secondary-900 truncate">{c.name}</p>
                    <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                      <Badge tone="accent">{c.company_type}</Badge>
                      <Badge tone={STATUS_TONE[c.account_status]} dot>{c.account_status}</Badge>
                    </div>
                  </div>
                </div>
                <div className="shrink-0 flex items-center gap-0.5">
                  <Button variant="ghost" size="sm" onClick={() => openEdit(c)}><Pencil className="w-3.5 h-3.5" /></Button>
                  <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(c)}><Trash2 className="w-3.5 h-3.5 text-error-500" /></Button>
                </div>
              </div>
              <div className="mt-3 space-y-1 text-xs text-secondary-400">
                {c.industry && <p>{c.industry}</p>}
                {c.email && <span className="flex items-center gap-1"><Mail className="w-3 h-3" /> {c.email}</span>}
                {c.phone && <span className="flex items-center gap-1"><Phone className="w-3 h-3" /> {c.phone}</span>}
                {c.website && <span className="flex items-center gap-1"><Globe className="w-3 h-3" /> {c.website}</span>}
              </div>
              <Button variant="outline" size="sm" className="mt-3 w-full" onClick={() => viewDetail(c)}>View Details</Button>
            </div>
          ))}
        </div>
      )}

      {/* Add/Edit modal */}
      <Modal open={modalOpen} title={editing ? "Edit Company" : "Add Company"} onClose={() => setModalOpen(false)} size="lg"
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>Cancel</Button><Button onClick={save} loading={saving}>Save</Button></>}>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <Field label="Company Type" required>
              <Select value={form.company_type} onChange={(e) => setForm((f) => ({ ...f, company_type: e.target.value as CompanyType }))}
                options={TYPES.map((t) => ({ value: t, label: t.charAt(0).toUpperCase() + t.slice(1) }))} />
            </Field>
            <Field label="Account Status">
              <Select value={form.account_status} onChange={(e) => setForm((f) => ({ ...f, account_status: e.target.value as AccountStatus }))}
                options={STATUSES.map((s) => ({ value: s, label: s.charAt(0).toUpperCase() + s.slice(1) }))} />
            </Field>
          </div>
          <Field label="Company Name" required><Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Industry"><Input value={form.industry} onChange={(e) => setForm((f) => ({ ...f, industry: e.target.value }))} /></Field>
            <Field label="Website"><Input value={form.website} onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Phone"><Input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} /></Field>
            <Field label="Email"><Input type="email" value={form.email} onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))} /></Field>
          </div>
          <Field label="Address"><Input value={form.address} onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))} /></Field>
          <div className="grid grid-cols-2 gap-4">
            <Field label="City"><Input value={form.city} onChange={(e) => setForm((f) => ({ ...f, city: e.target.value }))} /></Field>
            <Field label="Country"><Input value={form.country} onChange={(e) => setForm((f) => ({ ...f, country: e.target.value }))} /></Field>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Annual Revenue (EGP)"><Input type="number" value={form.annual_revenue} onChange={(e) => setForm((f) => ({ ...f, annual_revenue: Number(e.target.value) }))} /></Field>
            <Field label="Employees"><Input type="number" value={form.employee_count} onChange={(e) => setForm((f) => ({ ...f, employee_count: Number(e.target.value) }))} /></Field>
          </div>
          <Field label="Tags (comma-separated)"><Input value={form.tags} onChange={(e) => setForm((f) => ({ ...f, tags: e.target.value }))} /></Field>
        </div>
      </Modal>

      {/* Detail modal */}
      <Modal open={!!detailCompany} title={detailCompany?.name ?? "Company"} onClose={() => setDetailCompany(null)} size="lg"
        footer={<Button variant="outline" onClick={() => setDetailCompany(null)}>Close</Button>}>
        {detailCompany && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div><p className="text-secondary-400">Type</p><Badge tone="accent">{detailCompany.company_type}</Badge></div>
              <div><p className="text-secondary-400">Status</p><Badge tone={STATUS_TONE[detailCompany.account_status]}>{detailCompany.account_status}</Badge></div>
              <div><p className="text-secondary-400">Revenue</p><p className="font-semibold">EGP {Number(detailCompany.annual_revenue).toLocaleString()}</p></div>
              <div><p className="text-secondary-400">Employees</p><p className="font-semibold">{detailCompany.employee_count}</p></div>
            </div>

            <div>
              <p className="text-sm font-semibold text-secondary-700 mb-2">Contact Persons</p>
              {contacts.length === 0 ? <p className="text-sm text-secondary-400">No contacts added.</p> : (
                <div className="space-y-2">
                  {contacts.map((cp) => (
                    <div key={cp.id} className="flex items-center justify-between bg-secondary-50 rounded-lg p-3 text-sm">
                      <div>
                        <span className="font-medium">{cp.first_name} {cp.last_name}</span>
                        {cp.is_primary && <Badge tone="success" >Primary</Badge>}
                      </div>
                      <div className="text-xs text-secondary-400">
                        {cp.title && <p>{cp.title}</p>}
                        {cp.email && <p>{cp.email}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div>
              <p className="text-sm font-semibold text-secondary-700 mb-2">Contracts</p>
              {contracts.length === 0 ? <p className="text-sm text-secondary-400">No contracts yet.</p> : (
                <div className="space-y-2">
                  {contracts.map((ct) => (
                    <div key={ct.id} className="flex items-center justify-between bg-secondary-50 rounded-lg p-3 text-sm">
                      <div>
                        <span className="font-medium">{ct.title}</span>
                        <Badge tone="neutral">{ct.status}</Badge>
                      </div>
                      <div className="text-right text-xs text-secondary-400">
                        <p>EGP {Number(ct.value).toLocaleString()}</p>
                        {ct.end_date && <p>Ends: {new Date(ct.end_date).toLocaleDateString()}</p>}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Delete modal */}
      <Modal open={!!deleteTarget} title="Delete Company" onClose={() => setDeleteTarget(null)} size="sm"
        footer={<><Button variant="outline" onClick={() => setDeleteTarget(null)}>Cancel</Button><Button variant="danger" onClick={confirmDelete} loading={deleting}>Delete</Button></>}>
        <p className="text-sm text-secondary-600">Delete <span className="font-semibold">{deleteTarget?.name}</span>?</p>
      </Modal>
    </div>
  );
}
