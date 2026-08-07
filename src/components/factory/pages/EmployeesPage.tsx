import { useEffect, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { supabase } from "@/lib/supabase";
import type { FactoryEmployee, EmployeeRole, EmployeePermissions, Profile } from "@/lib/types";
import { PageHeader, EmptyState, TableSkeleton } from "@/components/ui/states";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import { Input, Field, Select, Toggle } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { useToast } from "@/components/ui/Toast";
import { UserPlus, Trash2, Mail, ShieldCheck, ShieldOff } from "lucide-react";

const PERM_KEYS: (keyof EmployeePermissions)[] = ["products", "inventory", "orders", "analytics", "employees", "settings"];

const ROLE_TONE: Record<EmployeeRole, "primary" | "accent" | "neutral"> = {
  manager: "primary",
  staff: "accent",
  viewer: "neutral",
};

function defaultPerms(role: EmployeeRole): EmployeePermissions {
  if (role === "manager") return { products: true, inventory: true, orders: true, analytics: true, employees: false, settings: false };
  if (role === "staff") return { products: true, inventory: true, orders: true, analytics: false, employees: false, settings: false };
  return { products: false, inventory: false, orders: false, analytics: false, employees: false, settings: false };
}

export default function EmployeesPage() {
  const { profile, factoryEmployee } = useAuth();
  const { t } = useLang();
  const { notify } = useToast();

  const factoryId = profile?.account_type === "factory" ? profile.id : factoryEmployee?.factory_id;
  const currentUserId = profile?.id ?? "";

  const [employees, setEmployees] = useState<(FactoryEmployee & { employee?: Profile | null })[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Add modal state
  const [addOpen, setAddOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<EmployeeRole>("staff");
  const [perms, setPerms] = useState<EmployeePermissions>(defaultPerms("staff"));
  const [saving, setSaving] = useState(false);

  // Confirm remove state
  const [removeTarget, setRemoveTarget] = useState<FactoryEmployee | null>(null);
  const [removing, setRemoving] = useState(false);

  async function loadEmployees() {
    if (!factoryId) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    const { data, error } = await supabase
      .from("factory_employees")
      .select("*, employee:profiles(*)")
      .eq("factory_id", factoryId)
      .order("created_at", { ascending: false });
    if (error) {
      setError(error.message);
    } else {
      setEmployees((data as (FactoryEmployee & { employee?: Profile | null })[]) ?? []);
    }
    setLoading(false);
  }

  useEffect(() => {
    loadEmployees();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [factoryId]);

  function openAdd() {
    setEmail("");
    setRole("staff");
    setPerms(defaultPerms("staff"));
    setAddOpen(true);
  }

  async function handleAdd() {
    if (!factoryId || !email.trim()) return;
    setSaving(true);
    try {
      // 1. Look up profile by email
      const { data: found, error: findErr } = await supabase
        .from("profiles")
        .select("*")
        .ilike("email", email.trim())
        .maybeSingle();
      if (findErr) throw findErr;
      const foundProfile = found as Profile | null;
      if (!foundProfile) {
        notify(t("factory.employeeNotFound"), "error");
        setSaving(false);
        return;
      }

      // 2. Already an employee?
      const exists = employees.some((e) => e.employee_id === foundProfile.id);
      if (exists) {
        notify(t("factory.alreadyEmployee"), "error");
        setSaving(false);
        return;
      }

      // 3. Insert
      const { error: insErr } = await supabase.from("factory_employees").insert({
        factory_id: factoryId,
        employee_id: foundProfile.id,
        role,
        permissions: perms,
        is_active: true,
        invited_by: currentUserId,
      });
      if (insErr) throw insErr;

      notify(t("factory.employeeAdded"), "success");
      setAddOpen(false);
      await loadEmployees();
    } catch (e) {
      notify(e instanceof Error ? e.message : t("error.generic"), "error");
    } finally {
      setSaving(false);
    }
  }

  async function handleToggleActive(emp: FactoryEmployee) {
    if (emp.employee_id === currentUserId) {
      notify(t("factory.cannotManageSelf"), "error");
      return;
    }
    const next = !emp.is_active;
    setEmployees((prev) => prev.map((e) => (e.id === emp.id ? { ...e, is_active: next } : e)));
    const { error } = await supabase.from("factory_employees").update({ is_active: next, updated_at: new Date().toISOString() }).eq("id", emp.id);
    if (error) {
      notify(error.message, "error");
      setEmployees((prev) => prev.map((e) => (e.id === emp.id ? { ...e, is_active: !next } : e)));
    }
  }

  async function handleRemove() {
    if (!removeTarget) return;
    if (removeTarget.employee_id === currentUserId) {
      notify(t("factory.cannotManageSelf"), "error");
      setRemoveTarget(null);
      return;
    }
    setRemoving(true);
    const { error } = await supabase.from("factory_employees").delete().eq("id", removeTarget.id);
    setRemoving(false);
    if (error) {
      notify(error.message, "error");
      return;
    }
    notify(t("common.deleted"), "success");
    setRemoveTarget(null);
    await loadEmployees();
  }

  const roleOptions = [
    { value: "manager", label: t("factory.manager") },
    { value: "staff", label: t("factory.staff") },
    { value: "viewer", label: t("factory.viewer") },
  ];

  if (loading) {
    return (
      <div>
        <PageHeader title={t("factory.employees")} description={t("factory.employeesSub")} />
        <TableSkeleton rows={4} cols={5} />
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader title={t("factory.employees")} description={t("factory.employeesSub")} />
        <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
          <div className="w-14 h-14 rounded-2xl bg-error-50 flex items-center justify-center mb-4">
            <ShieldOff className="w-7 h-7 text-error-500" />
          </div>
          <p className="font-600 text-error-700">{t("error.generic")}</p>
          <p className="text-sm text-secondary-500 mt-1 max-w-md">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={t("factory.employees")}
        description={t("factory.employeesSub")}
        action={
          <Button onClick={openAdd} size="sm">
            <UserPlus className="w-4 h-4" /> {t("factory.addEmployee")}
          </Button>
        }
      />

      {employees.length === 0 ? (
        <EmptyState title={t("factory.noEmployees")} />
      ) : (
        <div className="bg-white rounded-2xl border border-secondary-200 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-secondary-50 text-secondary-500 text-xs uppercase tracking-wide">
                  <th className="text-left font-600 px-4 py-3">{t("common.fullName")}</th>
                  <th className="text-left font-600 px-4 py-3">{t("factory.employeeRole")}</th>
                  <th className="text-left font-600 px-4 py-3">{t("factory.permissions")}</th>
                  <th className="text-left font-600 px-4 py-3">{t("common.status")}</th>
                  <th className="text-left font-600 px-4 py-3">{t("common.actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-secondary-100">
                {employees.map((emp) => {
                  const isSelf = emp.employee_id === currentUserId;
                  const activePerms = PERM_KEYS.filter((k) => emp.permissions?.[k]);
                  return (
                    <tr key={emp.id} className="hover:bg-secondary-50/50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 text-white flex items-center justify-center text-xs font-700 shrink-0">
                            {(emp.employee?.full_name || emp.employee?.email || "?")
                              .split(/\s|@/)
                              .filter(Boolean)
                              .slice(0, 2)
                              .map((s) => s[0]?.toUpperCase())
                              .join("")}
                          </div>
                          <div className="min-w-0">
                            <p className="font-600 text-secondary-900 truncate">
                              {emp.employee?.full_name || "—"}
                              {isSelf && <span className="text-xs text-secondary-400 ml-1">(you)</span>}
                            </p>
                            <p className="text-xs text-secondary-400 truncate">{emp.employee?.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={ROLE_TONE[emp.role]}>{t(`factory.${emp.role}`)}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1 max-w-xs">
                          {activePerms.length === 0 ? (
                            <span className="text-xs text-secondary-400">—</span>
                          ) : (
                            activePerms.map((k) => (
                              <span key={k} className="text-[10px] px-1.5 py-0.5 rounded bg-secondary-100 text-secondary-600 font-600">
                                {t(`factory.perm${k.charAt(0).toUpperCase()}${k.slice(1)}`)}
                              </span>
                            ))
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          disabled={isSelf}
                          onClick={() => handleToggleActive(emp)}
                          className="inline-flex items-center gap-1.5 disabled:opacity-60 disabled:cursor-not-allowed"
                          title={isSelf ? t("factory.cannotManageSelf") : undefined}
                        >
                          <Badge tone={emp.is_active ? "success" : "neutral"} dot>
                            {emp.is_active ? t("users.active") : t("users.inactive")}
                          </Badge>
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={isSelf}
                          onClick={() => setRemoveTarget(emp)}
                          className="text-error-600 hover:bg-error-50 hover:text-error-700"
                          title={isSelf ? t("factory.cannotManageSelf") : t("factory.removeEmployee")}
                        >
                          <Trash2 className="w-4 h-4" /> {t("factory.removeEmployee")}
                        </Button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add employee modal */}
      <Modal
        open={addOpen}
        title={t("factory.addEmployee")}
        onClose={() => setAddOpen(false)}
        size="lg"
        footer={
          <>
            <Button variant="outline" size="sm" onClick={() => setAddOpen(false)} disabled={saving}>
              {t("common.cancel")}
            </Button>
            <Button size="sm" onClick={handleAdd} loading={saving} disabled={!email.trim()}>
              {t("common.save")}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label={t("factory.employeeEmail")} required>
            <div className="relative">
              <Mail className="w-4 h-4 text-secondary-400 absolute top-3 start-3" />
              <Input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                className="ps-9"
              />
            </div>
          </Field>

          <Field label={t("factory.employeeRole")} required>
            <Select
              value={role}
              options={roleOptions}
              onChange={(e) => {
                const r = e.target.value as EmployeeRole;
                setRole(r);
                setPerms(defaultPerms(r));
              }}
            />
          </Field>

          <div>
            <p className="block text-xs font-600 text-secondary-700 uppercase tracking-wide mb-2.5">
              {t("factory.permissions")}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 bg-secondary-50 rounded-xl p-4 border border-secondary-200">
              {PERM_KEYS.map((k) => (
                <div key={k} className="flex items-center justify-between gap-3">
                  <span className="text-sm text-secondary-700">
                    {t(`factory.perm${k.charAt(0).toUpperCase()}${k.slice(1)}`)}
                  </span>
                  <Toggle checked={perms[k]} onChange={(c) => setPerms((p) => ({ ...p, [k]: c }))} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!removeTarget}
        title={t("factory.removeEmployee")}
        message={`${t("factory.removeEmployee")}: ${removeTarget?.employee?.full_name ?? removeTarget?.employee?.email ?? ""}?`}
        confirmLabel={t("common.delete")}
        cancelLabel={t("common.cancel")}
        destructive
        onConfirm={handleRemove}
        onCancel={() => setRemoveTarget(null)}
        loading={removing}
      />
    </div>
  );
}
