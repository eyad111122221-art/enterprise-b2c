import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { useToast } from "@/components/ui/Toast";
import type { Profile, Role, AccountType, ApprovalStatus } from "@/lib/types";
import Button from "@/components/ui/Button";
import Modal from "@/components/ui/Modal";
import Badge from "@/components/ui/Badge";
import { Input, Field, Select, Toggle } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { PageHeader, EmptyState, TableSkeleton } from "@/components/ui/states";
import { Search, Pencil, Ban, CheckCircle2, KeyRound, Users as UsersIcon } from "lucide-react";

const ROLES: Role[] = ["user", "admin", "super_admin"];
const ACCOUNT_TYPES: AccountType[] = ["customer", "merchant", "factory", "dropshipper", "admin"];

export default function UsersPage() {
  const { profile: me } = useAuth();
  const { t } = useLang();
  const { notify } = useToast();
  const [rows, setRows] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [editTarget, setEditTarget] = useState<Profile | null>(null);
  const [editForm, setEditForm] = useState<Partial<Profile>>({});
  const [saving, setSaving] = useState(false);
  const [suspendTarget, setSuspendTarget] = useState<Profile | null>(null);
  const [actionLoading, setActionLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    let q = supabase.from("profiles").select("*").order("created_at", { ascending: false }).range((page - 1) * pageSize, page * pageSize - 1);
    if (search.trim()) {
      q = q.or(`email.ilike.%${search}%,full_name.ilike.%${search}%,company_name.ilike.%${search}%`);
    }
    const { data, error } = await q;
    if (error) notify(error.message, "error");
    setRows((data as Profile[]) ?? []);
    setLoading(false);
  }, [search, notify, page]);

  useEffect(() => {
    const timer = setTimeout(load, 300);
    return () => clearTimeout(timer);
  }, [load]);

  const openEdit = (p: Profile) => {
    setEditTarget(p);
    setEditForm({ role: p.role, account_type: p.account_type, is_active: p.is_active, approval_status: p.approval_status });
  };

  const saveEdit = async () => {
    if (!editTarget || !me) return;
    setSaving(true);
    const { error } = await supabase
      .from("profiles")
      .update({
        role: editForm.role,
        account_type: editForm.account_type,
        is_active: editForm.is_active,
        approval_status: editForm.approval_status,
      })
      .eq("id", editTarget.id);
    if (error) {
      notify(error.message, "error");
    } else {
      notify(t("users.roleUpdated"));
      await supabase.rpc("log_audit", {
        p_action: "user.update",
        p_entity_type: "profile",
        p_entity_id: editTarget.id,
        p_details: { role: editForm.role, account_type: editForm.account_type, is_active: editForm.is_active },
      });
      setEditTarget(null);
      await load();
    }
    setSaving(false);
  };

  const toggleSuspend = async () => {
    if (!suspendTarget || !me) return;
    setActionLoading(true);
    const newActive = !suspendTarget.is_active;
    const { error } = await supabase
      .from("profiles")
      .update({ is_active: newActive })
      .eq("id", suspendTarget.id);
    if (error) {
      notify(error.message, "error");
    } else {
      notify(newActive ? t("users.statusUpdated") : t("users.suspend"));
      await supabase.rpc("log_audit", {
        p_action: newActive ? "user.activate" : "user.suspend",
        p_entity_type: "profile",
        p_entity_id: suspendTarget.id,
        p_details: { email: suspendTarget.email },
      });
      await load();
    }
    setActionLoading(false);
    setSuspendTarget(null);
  };

  const sendPasswordReset = async (p: Profile) => {
    const { error } = await supabase.auth.resetPasswordForEmail(p.email, {
      redirectTo: `${window.location.origin}/#/reset`,
    });
    if (error) {
      notify(error.message, "error");
    } else {
      notify(t("users.resetSent"));
      await supabase.rpc("log_audit", {
        p_action: "user.password_reset",
        p_entity_type: "profile",
        p_entity_id: p.id,
        p_details: { email: p.email },
      });
    }
  };

  const statusBadge = (p: Profile) => {
    if (!p.is_active) return <Badge tone="error" dot>{t("users.suspended")}</Badge>;
    if (p.approval_status === "pending") return <Badge tone="warning" dot>{t("approvals.pending")}</Badge>;
    if (p.approval_status === "rejected") return <Badge tone="error" dot>{t("approvals.rejected")}</Badge>;
    if (p.approval_status === "suspended") return <Badge tone="warning" dot>{t("approvals.suspended")}</Badge>;
    return <Badge tone="success" dot>{t("users.active")}</Badge>;
  };

  return (
    <div>
      <PageHeader title={t("users.title")} description={t("users.sub")} />

      {/* Search bar */}
      <div className="relative mb-4">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-secondary-400 rtl:left-auto rtl:right-3" />
        <Input
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
          placeholder={t("users.searchPlaceholder")}
          className="pl-10 rtl:pl-3 rtl:pr-10"
        />
      </div>

      <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
        {loading ? (
          <div className="p-4"><TableSkeleton cols={5} /></div>
        ) : rows.length === 0 ? (
          <EmptyState title={search ? "No users found" : "No users yet"} message={search ? "Try a different search term." : undefined} />
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-200 bg-secondary-50/60 text-left">
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("common.name")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("users.accountType")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("users.assignRole")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("users.status")}</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id} className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 text-white flex items-center justify-center text-xs font-700 shrink-0">
                          {(p.full_name || p.email)[0]?.toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="font-600 text-secondary-900 truncate">{p.full_name ?? p.email}</p>
                          <p className="text-xs text-secondary-400 truncate">{p.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <Badge tone="primary" className="capitalize">{t(`auth.type.${p.account_type}`)}</Badge>
                    </td>
                    <td className="px-4 py-3">
                      {p.role === "super_admin" ? (
                        <Badge tone="accent">Super Admin</Badge>
                      ) : p.role === "admin" ? (
                        <Badge tone="primary">Admin</Badge>
                      ) : (
                        <span className="text-secondary-400 capitalize">{p.role}</span>
                      )}
                    </td>
                    <td className="px-4 py-3">{statusBadge(p)}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button onClick={() => openEdit(p)} className="p-1.5 rounded-lg text-secondary-400 hover:text-primary-600 hover:bg-primary-50" title={t("users.edit")}><Pencil className="w-4 h-4" /></button>
                        <button onClick={() => sendPasswordReset(p)} className="p-1.5 rounded-lg text-secondary-400 hover:text-accent-600 hover:bg-accent-50" title={t("users.resetPassword")}><KeyRound className="w-4 h-4" /></button>
                        {p.id !== me?.id && (
                          p.is_active ? (
                            <button onClick={() => setSuspendTarget(p)} className="p-1.5 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50" title={t("users.suspend")}><Ban className="w-4 h-4" /></button>
                          ) : (
                            <button onClick={() => setSuspendTarget(p)} className="p-1.5 rounded-lg text-secondary-400 hover:text-success-600 hover:bg-success-50" title={t("users.activate")}><CheckCircle2 className="w-4 h-4" /></button>
                          )
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {rows.length > 0 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-secondary-100">
            <p className="text-sm text-secondary-500">
              {t("common.page")} {page}
            </p>
            <div className="flex items-center gap-2">
              <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(p => Math.max(1, p - 1))}>
                {t("common.previous")}
              </Button>
              <Button variant="outline" size="sm" disabled={rows.length < pageSize} onClick={() => setPage(p => p + 1)}>
                {t("common.next")}
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Edit modal */}
      <Modal
        open={!!editTarget}
        title={t("users.edit")}
        onClose={() => setEditTarget(null)}
        footer={
          <>
            <Button variant="outline" onClick={() => setEditTarget(null)}>{t("common.cancel")}</Button>
            <Button onClick={saveEdit} loading={saving}>{t("common.save")}</Button>
          </>
        }
      >
        {editTarget && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-3 rounded-lg bg-secondary-50">
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 text-white flex items-center justify-center text-sm font-700">
                {(editTarget.full_name || editTarget.email)[0]?.toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="font-600 text-secondary-900 truncate">{editTarget.full_name ?? "—"}</p>
                <p className="text-xs text-secondary-400 truncate">{editTarget.email}</p>
              </div>
            </div>
            <Field label={t("users.assignRole")}>
              <Select
                value={editForm.role ?? "user"}
                onChange={(e) => setEditForm({ ...editForm, role: e.target.value as Role })}
                options={ROLES.map((r) => ({ value: r, label: r.replace("_", " ") }))}
                disabled={editTarget.role === "super_admin" && me?.role !== "super_admin"}
              />
            </Field>
            <Field label={t("users.accountType")}>
              <Select
                value={editForm.account_type ?? "customer"}
                onChange={(e) => setEditForm({ ...editForm, account_type: e.target.value as AccountType })}
                options={ACCOUNT_TYPES.map((a) => ({ value: a, label: t(`auth.type.${a}`) }))}
              />
            </Field>
            <Field label={t("common.status")}>
              <Select
                value={editForm.approval_status ?? "approved"}
                onChange={(e) => setEditForm({ ...editForm, approval_status: e.target.value as ApprovalStatus })}
                options={[
                  { value: "approved", label: t("approvals.approved") },
                  { value: "pending", label: t("approvals.pending") },
                  { value: "suspended", label: t("approvals.suspended") },
                  { value: "rejected", label: t("approvals.rejected") },
                ]}
              />
            </Field>
            <div className="flex items-center justify-between bg-secondary-50 rounded-lg px-4 py-3">
              <p className="text-sm font-600 text-secondary-700">{t("users.active")}</p>
              <Toggle checked={editForm.is_active ?? true} onChange={(v) => setEditForm({ ...editForm, is_active: v })} />
            </div>
          </div>
        )}
      </Modal>

      {/* Suspend/activate confirm */}
      <ConfirmDialog
        open={!!suspendTarget}
        title={suspendTarget?.is_active ? t("users.suspend") : t("users.activate")}
        message={`${suspendTarget?.is_active ? t("users.suspend") : t("users.activate")} ${suspendTarget?.email}?`}
        confirmLabel={suspendTarget?.is_active ? t("users.suspend") : t("users.activate")}
        destructive={suspendTarget?.is_active}
        loading={actionLoading}
        onConfirm={toggleSuspend}
        onCancel={() => setSuspendTarget(null)}
      />
    </div>
  );
}
