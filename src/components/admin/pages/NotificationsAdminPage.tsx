import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { useToast } from "@/components/ui/Toast";
import type { Notification, NotificationType, Profile } from "@/lib/types";
import Button from "@/components/ui/Button";
import Badge from "@/components/ui/Badge";
import Modal from "@/components/ui/Modal";
import { Input, Select, Textarea, Field } from "@/components/ui/Field";
import ConfirmDialog from "@/components/ui/ConfirmDialog";
import { PageHeader, EmptyState, ErrorState, TableSkeleton } from "@/components/ui/states";
import { Bell, Trash2, Send } from "lucide-react";

const TYPES: NotificationType[] = [
  "order", "system", "message", "approval", "shipment", "payment", "security", "info",
];

const typeTone: Record<NotificationType, "neutral" | "primary" | "success" | "warning" | "error" | "accent"> = {
  order: "primary",
  system: "neutral",
  message: "accent",
  approval: "warning",
  shipment: "success",
  payment: "success",
  security: "error",
  info: "neutral",
};

export default function NotificationsAdminPage() {
  const { profile } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();
  const [rows, setRows] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<"all" | NotificationType>("all");
  const [readFilter, setReadFilter] = useState<"all" | "read" | "unread">("all");
  const [page, setPage] = useState(1);
  const pageSize = 20;
  const [deleteTarget, setDeleteTarget] = useState<Notification | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [sendOpen, setSendOpen] = useState(false);
  const [sending, setSending] = useState(false);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [form, setForm] = useState({
    user_id: "",
    title: "",
    body: "",
    type: "system" as NotificationType,
  });

  if (profile && profile.role !== "admin" && profile.role !== "super_admin") {
    return <ErrorState message={t("common.accessDenied")} />;
  }

  const fmtDate = (d: string) =>
    new Intl.DateTimeFormat(lang === "ar" ? "ar-EG" : "en-US", {
      dateStyle: "short",
      timeStyle: "short",
    }).format(new Date(d));

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    let q = supabase
      .from("notifications")
      .select("*, user:profiles!user_id(id, email, full_name)")
      .order("created_at", { ascending: false })
      .range((page - 1) * pageSize, page * pageSize - 1);
    if (typeFilter !== "all") q = q.eq("type", typeFilter);
    if (readFilter === "read") q = q.eq("is_read", true);
    if (readFilter === "unread") q = q.eq("is_read", false);
    const { data, error: err } = await q;
    if (err) {
      setError(err.message);
      setRows([]);
    } else {
      setRows((data as Notification[]) ?? []);
    }
    setLoading(false);
  }, [typeFilter, readFilter, page]);

  useEffect(() => {
    load();
  }, [load]);

  const loadProfiles = useCallback(async () => {
    const { data } = await supabase
      .from("profiles")
      .select("id, email, full_name")
      .order("email")
      .limit(200);
    setProfiles((data as Profile[]) ?? []);
  }, []);

  const openSend = () => {
    setForm({ user_id: "", title: "", body: "", type: "system" });
    loadProfiles();
    setSendOpen(true);
  };

  const send = async () => {
    if (!form.user_id || !form.title.trim()) {
      notify(t("error.requiredFields"), "error");
      return;
    }
    setSending(true);
    const { error: err } = await supabase.from("notifications").insert({
      user_id: form.user_id,
      title: form.title.trim(),
      body: form.body.trim() || null,
      type: form.type,
      is_read: false,
      metadata: {},
    });
    if (err) {
      notify(err.message, "error");
    } else {
      notify(t("infra.notifications"), "success");
      setSendOpen(false);
      await load();
    }
    setSending(false);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const { error: err } = await supabase
      .from("notifications")
      .delete()
      .eq("id", deleteTarget.id);
    if (err) {
      notify(err.message, "error");
    } else {
      notify(t("infra.notifications"), "success");
      setRows((prev) => prev.filter((n) => n.id !== deleteTarget.id));
    }
    setDeleting(false);
    setDeleteTarget(null);
  };

  const user = (n: Notification) => {
    const u = n as Notification & { user?: { id: string; email: string; full_name: string | null } | null };
    return u.user;
  };

  return (
    <div>
      <PageHeader
        title={t("infra.notificationCenter")}
        description={t("infra.notifications")}
        action={
          <Button onClick={openSend}>
            <Send className="w-4 h-4" /> {t("infra.sendEmail")}
          </Button>
        }
      />

      <div className="flex flex-wrap gap-3 mb-4">
        <div className="w-44">
          <Select
            value={typeFilter}
            onChange={(e) => { setTypeFilter(e.target.value as "all" | NotificationType); setPage(1); }}
            options={[
              { value: "all", label: t("common.all") },
              ...TYPES.map((tp) => ({ value: tp, label: tp })),
            ]}
          />
        </div>
        <div className="w-44">
          <Select
            value={readFilter}
            onChange={(e) => { setReadFilter(e.target.value as "all" | "read" | "unread"); setPage(1); }}
            options={[
              { value: "all", label: t("common.all") },
              { value: "read", label: t("infra.markRead") },
              { value: "unread", label: t("infra.unreadNotifications") },
            ]}
          />
        </div>
      </div>

      <div className="bg-white rounded-xl border border-secondary-200 overflow-hidden">
        {loading ? (
          <div className="p-4"><TableSkeleton cols={5} /></div>
        ) : error ? (
          <ErrorState message={error} />
        ) : rows.length === 0 ? (
          <EmptyState title={t("infra.noNotifications")} />
        ) : (
          <div className="overflow-x-auto scrollbar-thin">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-secondary-200 bg-secondary-50/60 text-left">
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("common.name")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.notificationType")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("common.email")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.markRead")}</th>
                  <th className="px-4 py-3 font-600 text-secondary-600 uppercase text-xs">{t("infra.fileUploadedAt")}</th>
                  <th className="px-4 py-3"></th>
                </tr>
              </thead>
              <tbody>
                {rows.map((n) => {
                  const u = user(n);
                  return (
                    <tr key={n.id} className="border-b border-secondary-100 last:border-0 hover:bg-secondary-50/50">
                      <td className="px-4 py-3 text-secondary-900 font-600 max-w-xs truncate">{n.title}</td>
                      <td className="px-4 py-3">
                        <Badge tone={typeTone[n.type]} className="capitalize">{n.type}</Badge>
                      </td>
                      <td className="px-4 py-3 text-secondary-500 truncate max-w-[200px]">{u?.email ?? "—"}</td>
                      <td className="px-4 py-3">
                        {n.is_read ? (
                          <Badge tone="neutral">{t("infra.markRead")}</Badge>
                        ) : (
                          <Badge tone="warning" dot>{t("infra.unreadNotifications")}</Badge>
                        )}
                      </td>
                      <td className="px-4 py-3 text-secondary-400 text-xs whitespace-nowrap">{fmtDate(n.created_at)}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          onClick={() => setDeleteTarget(n)}
                          className="p-1.5 rounded-lg text-secondary-400 hover:text-error-600 hover:bg-error-50"
                          title={t("common.delete")}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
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

      <Modal
        open={sendOpen}
        title={t("infra.sendEmail")}
        description={t("infra.notificationCenter")}
        onClose={() => setSendOpen(false)}
        footer={
          <>
            <Button variant="outline" onClick={() => setSendOpen(false)}>{t("common.cancel")}</Button>
            <Button onClick={send} loading={sending}>
              <Send className="w-4 h-4" /> {t("infra.sendEmail")}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label={t("common.fullName")} required>
            <Select
              value={form.user_id}
              onChange={(e) => setForm({ ...form, user_id: e.target.value })}
              placeholder={t("common.search")}
              options={profiles.map((p) => ({
                value: p.id,
                label: `${p.email}${p.full_name ? " — " + p.full_name : ""}`,
              }))}
            />
          </Field>
          <Field label={t("common.name")} required>
            <Input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </Field>
          <Field label={t("infra.emailBody")}>
            <Textarea
              value={form.body}
              onChange={(e) => setForm({ ...form, body: e.target.value })}
              rows={4}
            />
          </Field>
          <Field label={t("infra.notificationType")}>
            <Select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value as NotificationType })}
              options={TYPES.map((tp) => ({ value: tp, label: tp }))}
            />
          </Field>
        </div>
      </Modal>

      <ConfirmDialog
        open={!!deleteTarget}
        title={t("common.delete")}
        message={t("infra.confirmDeleteFile")}
        confirmLabel={t("common.delete")}
        destructive
        loading={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
