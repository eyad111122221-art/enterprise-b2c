import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { useToast } from "@/components/ui/Toast";
import type { MerchantEmployee, MerchantEmployeePermissions, EmployeeRole, Profile } from "@/lib/types";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Input, Field, Select, Toggle } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { PageHeader, EmptyState, TableSkeleton } from "@/components/ui/states";
import { UserPlus, Trash2, Ban, CheckCircle2 } from "lucide-react";

const ROLES: EmployeeRole[] = ["manager", "staff", "viewer"];
const PERM_KEYS: { key: keyof MerchantEmployeePermissions; labelKey: string }[] = [
  { key: "catalog", labelKey: "merchant.permCatalog" },
  { key: "rfq", labelKey: "merchant.permRfq" },
  { key: "orders", labelKey: "merchant.permOrders" },
  { key: "invoices", labelKey: "merchant.permInvoices" },
  { key: "messages", labelKey: "merchant.permMessages" },
  { key: "analytics", labelKey: "merchant.permAnalytics" },
  { key: "employees", labelKey: "merchant.permEmployees" },
  { key: "settings", labelKey: "merchant.permSettings" },
];

const DEFAULT_PERMS: MerchantEmployeePermissions = {
  catalog: true, rfq: true, orders: true, invoices: true,
  messages: true, analytics: false, employees: false, settings: false,
};

export default function MerchantEmployeesPage() {
  const { profile, merchantEmployee } = useAuth();
  const { t } = useLang();
  const { notify } = useToast();
  const merchantId = profile?.account_type === "merchant" ? profile.id : merchantEmployee?.merchant_id;
  const isOwner = profile?.account_type === "merchant";

  const [rows, setRows] = useState<MerchantEmployee[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<EmployeeRole>("staff");
  const [perms, setPerms] = useState<MerchantEmployeePermissions>(DEFAULT_PERMS);
  const [adding, setAdding] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<MerchantEmployee | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const load = useCallback(async () => {
    if (!merchantId) return;
    setLoading(true);
    const { data } = await supabase
      .from("merchant_employees")
      .select("*, employee:profiles!employee_id(email, full_name)")
      .eq("merchant_id", merchantId)
      .order("created_at", { ascending: false });
    setRows((data as MerchantEmployee[]) ?? []);
    setLoading(false);
  }, [merchantId]);

  useEffect(() => { load(); }, [load]);

  const addEmployee = async () => {
    if (!merchantId || !profile || !email.trim()) return;
    setAdding(true);
    const { data: empProfile } = await supabase
      .from("profiles")
      .select("id, email, full_name")
      .ilike("email", email.trim())
      .maybeSingle();

    if (!empProfile) {
      notify(t("merchant.employeeNotFound"), "error");
      setAdding(false);
      return;
    }
    const existing = rows.find((r) => r.employee_id === (empProfile as Profile).id);
    if (existing) {
      notify(t("merchant.alreadyEmployee"), "error");
      setAdding(false);
      return;
    }

    const { error } = await supabase.from("merchant_employees").insert({
      merchant_id: merchantId,
      employee_id: (empProfile as Profile).id,
      role,
      permissions: perms,
      invited_by: profile.id,
    });
    if (error) {
      notify(error.message, "error");
    } else {
      notify(t("merchant.employeeAdded"));
      await supabase.rpc("log_audit", {
        p_action: "merchant.employee.add",
        p_entity_type: "profile",
        p_entity_id: (empProfile as Profile).id,
        p_details: { email: (empProfile as Profile).email, role },
      });
      setModalOpen(false);
      setEmail("");
      setRole("staff");
      setPerms(DEFAULT_PERMS);
      await load();
    }
    setAdding(false);
  };

  const removeEmployee = async () => {
    if (!removeTarget) return;
    setActionLoading(true);
    const { error } = await supabase.from("merchant_employees").delete().eq("id", removeTarget.id);
    if (error) { notify(error.message, "error"); }
    else {
      notify(t("merchant.removeEmployee"));
      await supabase.rpc("log_audit", {
        p_action: "merchant.employee.remove",
        p_entity_type: "profile",
        p_entity_id: removeTarget.employee_id,
      });
      await load();
    }
    setActionLoading(false);
    setRemoveTarget(null);
  };

  const toggleActive = async (emp: MerchantEmployee) => {
    const { error } = await supabase.from("merchant_employees").update({ is_active: !emp.is_active }).eq("id", emp.id);
    if (error) { notify(error.message, "error"); }
    else { await load(); }
  };

  const permBadges = (p: MerchantEmployeePermissions) => {
    const active = PERM_KEYS.filter((k) => p[k.key]);
    return active.map((k) => (
      <span key={k.key} className="text-[10px] font-600 text-secondary-500 bg-secondary-100 px-1.5 py-0.5 rounded">{t(k.labelKey)}</span>
    ));
  };

  return (
    <div>
      <PageHeader title={t("merchant.employees")} description={t("merchant.employeesSub")} action={isOwner ? <Button size="sm" onClick={() => setModalOpen(true)}><UserPlus className="w-4 h-4" /> {t("merchant.addEmployee")}</Button> : undefined} />

      <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
        {loading ? (
          <div className="p-4"><TableSkeleton cols={4} /></div>
        ) : rows.length === 0 ? (
          <EmptyState title={t("merchant.noEmployees")} />
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-200 bg-secondary-50/60 text-left">
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("common.name")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("merchant.employeeRole")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("merchant.permissions")}</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((emp) => (
                  <tr key={emp.id} className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50">
                    <td className="px-4 py-3">
                      <p className="font-600 text-secondary-900">{emp.employee?.full_name ?? emp.employee?.email ?? "—"}</p>
                      <p className="text-xs text-secondary-400">{emp.employee?.email}</p>
                    </td>
                    <td className="px-4 py-3"><Badge tone={emp.role === "manager" ? "accent" : "primary"}>{t(`merchant.${emp.role}`)}</Badge></td>
                    <td className="px-4 py-3"><div className="flex flex-wrap gap-1">{permBadges(emp.permissions)}</div></td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        {isOwner && emp.employee_id !== profile?.id && (
                          <>
                            <button onClick={() => toggleActive(emp)} className="p-1.5 rounded-lg text-secondary-400 hover:text-warning-600 hover:bg-warning-50" title={emp.is_active ? t("merchant.staff") : t("merchant.manager")}>
                              {emp.is_active ? <Ban className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                            </button>
                            <button onClick={() => setRemoveTarget(emp)} className="p-1.5 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50" title={t("merchant.removeEmployee")}>
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add modal */}
      <Modal
        open={modalOpen}
        title={t("merchant.addEmployee")}
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setModalOpen(false)}>{t("common.cancel")}</Button>
            <Button onClick={addEmployee} loading={adding}>{t("merchant.addEmployee")}</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label={t("merchant.employeeEmail")}>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" />
          </Field>
          <Field label={t("merchant.employeeRole")}>
            <Select value={role} onChange={(e) => setRole(e.target.value as EmployeeRole)} options={ROLES.map((r) => ({ value: r, label: t(`merchant.${r}`) }))} />
          </Field>
          <div>
            <p className="text-sm font-600 text-secondary-700 mb-3">{t("merchant.permissions")}</p>
            <div className="grid grid-cols-2 gap-2">
              {PERM_KEYS.map((p) => (
                <div key={p.key} className="flex items-center justify-between bg-secondary-50 rounded-lg px-3 py-2">
                  <span className="text-sm text-secondary-700">{t(p.labelKey)}</span>
                  <Toggle checked={perms[p.key]} onChange={(v) => setPerms({ ...perms, [p.key]: v })} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!removeTarget}
        title={t("merchant.removeEmployee")}
        message={`${t("merchant.removeEmployee")} ${removeTarget?.employee?.email}?`}
        confirmLabel={t("merchant.removeEmployee")}
        destructive
        loading={actionLoading}
        onConfirm={removeEmployee}
        onCancel={() => setRemoveTarget(null)}
      />
    </div>
  );
}
