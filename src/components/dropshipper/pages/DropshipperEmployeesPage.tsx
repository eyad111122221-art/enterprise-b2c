import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { useToast } from "@/components/ui/Toast";
import type { DropshipperEmployee, DropshipperEmployeePermissions, EmployeeRole, Profile } from "@/lib/types";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Input, Field, Select, Toggle } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { PageHeader, EmptyState, TableSkeleton } from "@/components/ui/states";
import { UserPlus, Trash2, Ban, CheckCircle2 } from "lucide-react";

const ROLES: EmployeeRole[] = ["manager", "staff", "viewer"];
const PERM_KEYS: { key: keyof DropshipperEmployeePermissions; labelKey: string }[] = [
  { key: "catalog", labelKey: "dropshipper.permCatalog" },
  { key: "imports", labelKey: "dropshipper.permImports" },
  { key: "orders", labelKey: "dropshipper.permOrders" },
  { key: "customers", labelKey: "dropshipper.permCustomers" },
  { key: "earnings", labelKey: "dropshipper.permEarnings" },
  { key: "analytics", labelKey: "dropshipper.permAnalytics" },
  { key: "employees", labelKey: "dropshipper.permEmployees" },
  { key: "settings", labelKey: "dropshipper.permSettings" },
];
const DEFAULT_PERMS: DropshipperEmployeePermissions = {
  catalog: true, imports: true, orders: true, customers: true,
  earnings: false, analytics: false, employees: false, settings: false,
};

export default function DropshipperEmployeesPage() {
  const { profile, dropshipperEmployee } = useAuth();
  const { t } = useLang();
  const { notify } = useToast();
  const dropshipperId = profile?.account_type === "dropshipper" ? profile.id : dropshipperEmployee?.dropshipper_id;
  const isOwner = profile?.account_type === "dropshipper";

  const [rows, setRows] = useState<DropshipperEmployee[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<EmployeeRole>("staff");
  const [perms, setPerms] = useState<DropshipperEmployeePermissions>(DEFAULT_PERMS);
  const [adding, setAdding] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<DropshipperEmployee | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const load = useCallback(async () => {
    if (!dropshipperId) return;
    setLoading(true);
    const { data } = await supabase.from("dropshipper_employees").select("*, employee:profiles!employee_id(email, full_name)").eq("dropshipper_id", dropshipperId).order("created_at", { ascending: false });
    setRows((data as DropshipperEmployee[]) ?? []);
    setLoading(false);
  }, [dropshipperId]);

  useEffect(() => { load(); }, [load]);

  const addEmployee = async () => {
    if (!dropshipperId || !profile || !email.trim()) return;
    setAdding(true);
    const { data: empProfile } = await supabase.from("profiles").select("id, email, full_name").ilike("email", email.trim()).maybeSingle();
    if (!empProfile) { notify(t("dropshipper.employeeNotFound"), "error"); setAdding(false); return; }
    if (rows.find((r) => r.employee_id === (empProfile as Profile).id)) { notify(t("dropshipper.alreadyEmployee"), "error"); setAdding(false); return; }
    const { error } = await supabase.from("dropshipper_employees").insert({
      dropshipper_id: dropshipperId, employee_id: (empProfile as Profile).id, role, permissions: perms, invited_by: profile.id,
    });
    if (error) notify(error.message, "error"); else {
      notify(t("dropshipper.employeeAdded"));
      setModalOpen(false); setEmail(""); setRole("staff"); setPerms(DEFAULT_PERMS); await load();
    }
    setAdding(false);
  };

  const removeEmployee = async () => {
    if (!removeTarget) return;
    setActionLoading(true);
    const { error } = await supabase.from("dropshipper_employees").delete().eq("id", removeTarget.id);
    if (error) notify(error.message, "error"); else { notify(t("dropshipper.removeEmployee")); await load(); }
    setActionLoading(false); setRemoveTarget(null);
  };

  const toggleActive = async (emp: DropshipperEmployee) => {
    const { error } = await supabase.from("dropshipper_employees").update({ is_active: !emp.is_active }).eq("id", emp.id);
    if (error) notify(error.message, "error"); else await load();
  };

  const permBadges = (p: DropshipperEmployeePermissions) =>
    PERM_KEYS.filter((k) => p[k.key]).map((k) => <span key={k.key} className="text-[10px] font-600 text-secondary-500 bg-secondary-100 px-1.5 py-0.5 rounded">{t(k.labelKey)}</span>);

  return (
    <div>
      <PageHeader title={t("dropshipper.employees")} description={t("dropshipper.employeesSub")} action={isOwner ? <Button size="sm" onClick={() => setModalOpen(true)}><UserPlus className="w-4 h-4" /> {t("dropshipper.addEmployee")}</Button> : undefined} />

      <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
        {loading ? <div className="p-4"><TableSkeleton cols={4} /></div> : rows.length === 0 ? (
          <EmptyState title={t("dropshipper.noEmployees")} />
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead><tr className="border-b border-secondary-200 bg-secondary-50/60 text-left">
                <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("common.name")}</th>
                <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("dropshipper.employeeRole")}</th>
                <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("dropshipper.permissions")}</th>
                <th className="px-4 py-3"></th>
              </tr></thead>
              <tbody>{rows.map((emp) => (
                <tr key={emp.id} className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50">
                  <td className="px-4 py-3"><p className="font-600 text-secondary-900">{emp.employee?.full_name ?? emp.employee?.email ?? "—"}</p><p className="text-xs text-secondary-400">{emp.employee?.email}</p></td>
                  <td className="px-4 py-3"><Badge tone={emp.role === "manager" ? "success" : "primary"}>{t(`dropshipper.${emp.role}`)}</Badge></td>
                  <td className="px-4 py-3"><div className="flex flex-wrap gap-1">{permBadges(emp.permissions)}</div></td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-1">
                      {isOwner && emp.employee_id !== profile?.id && (
                        <>
                          <button onClick={() => toggleActive(emp)} className="p-1.5 rounded-lg text-secondary-400 hover:text-warning-600 hover:bg-warning-50">{emp.is_active ? <Ban className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}</button>
                          <button onClick={() => setRemoveTarget(emp)} className="p-1.5 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50"><Trash2 className="w-4 h-4" /></button>
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </div>

      <Modal open={modalOpen} title={t("dropshipper.addEmployee")} onClose={() => setModalOpen(false)}
        footer={<><Button variant="outline" onClick={() => setModalOpen(false)}>{t("common.cancel")}</Button><Button onClick={addEmployee} loading={adding}>{t("dropshipper.addEmployee")}</Button></>}>
        <div className="space-y-4">
          <Field label={t("dropshipper.employeeEmail")}><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" /></Field>
          <Field label={t("dropshipper.employeeRole")}><Select value={role} onChange={(e) => setRole(e.target.value as EmployeeRole)} options={ROLES.map((r) => ({ value: r, label: t(`dropshipper.${r}`) }))} /></Field>
          <div>
            <p className="text-sm font-600 text-secondary-700 mb-3">{t("dropshipper.permissions")}</p>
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

      <ConfirmDialog open={!!removeTarget} title={t("dropshipper.removeEmployee")} message={`${t("dropshipper.removeEmployee")} ${removeTarget?.employee?.email}?`} confirmLabel={t("dropshipper.removeEmployee")} destructive loading={actionLoading} onConfirm={removeEmployee} onCancel={() => setRemoveTarget(null)} />
    </div>
  );
}
