import { useEffect, useState, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { formatDateTime } from "@/lib/formatUtils";
import type { CustomerNotification, CustomerNotificationType } from "@/lib/types";
import Button from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { PageHeader, EmptyState, ErrorState } from "@/components/ui/states";
import {
  CheckCheck,
  Package,
  RotateCcw,
  Star,
  Settings,
  Truck,
  Bell,
  CircleDot,
} from "lucide-react";

const NOTIF_ICONS: Record<CustomerNotificationType, typeof Package> = {
  order: Package,
  return: RotateCcw,
  review: Star,
  system: Settings,
  shipping: Truck,
};

const NOTIF_TONES: Record<CustomerNotificationType, string> = {
  order: "bg-primary-50 text-primary-600",
  return: "bg-warning-50 text-warning-600",
  review: "bg-accent-50 text-accent-600",
  system: "bg-secondary-100 text-secondary-600",
  shipping: "bg-success-50 text-success-600",
};

const NOTIF_LABELS: Record<CustomerNotificationType, string> = {
  order: "customer.notifOrder",
  return: "customer.notifReturn",
  review: "customer.notifReview",
  system: "customer.notifSystem",
  shipping: "customer.notifShipping",
};

type FilterKey = "all" | "unread";

export default function NotificationsPage() {
  const { profile } = useAuth();
  const { t, lang } = useLang();
  const { notify } = useToast();

  const [notifications, setNotifications] = useState<CustomerNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [markingAll, setMarkingAll] = useState(false);

  const load = useCallback(async () => {
    if (!profile?.id) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { data, error: err } = await supabase
        .from("customer_notifications")
        .select("*")
        .eq("customer_id", profile.id)
        .order("created_at", { ascending: false });
      if (err) throw err;
      setNotifications((data as CustomerNotification[]) ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
    }
  }, [profile?.id]);

  useEffect(() => {
    load();
  }, [load]);

  const unreadCount = notifications.filter((n) => !n.read_at).length;

  const filtered = filter === "all" ? notifications : notifications.filter((n) => !n.read_at);

  async function markRead(n: CustomerNotification) {
    if (n.read_at) return;
    try {
      const { error: err } = await supabase
        .from("customer_notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("id", n.id)
        .is("read_at", null);
      if (err) throw err;
      setNotifications((prev) =>
        prev.map((x) => (x.id === n.id ? { ...x, read_at: new Date().toISOString() } : x))
      );
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e), "error");
    }
  }

  async function markAllRead() {
    if (!profile?.id || unreadCount === 0) return;
    setMarkingAll(true);
    try {
      const { error: err } = await supabase
        .from("customer_notifications")
        .update({ read_at: new Date().toISOString() })
        .eq("customer_id", profile.id)
        .is("read_at", null);
      if (err) throw err;
      setNotifications((prev) =>
        prev.map((x) => (x.read_at ? x : { ...x, read_at: new Date().toISOString() }))
      );
      notify(t("customer.markAllRead") + " ✓", "success");
    } catch (e) {
      notify(e instanceof Error ? e.message : String(e), "error");
    } finally {
      setMarkingAll(false);
    }
  }

  if (loading) {
    return (
      <div>
        <PageHeader
          title={t("customer.notifications")}
          description={t("customer.notificationsSub")}
        />
        <div className="space-y-2">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="skeleton h-16 rounded-xl" />
          ))}
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <PageHeader
          title={t("customer.notifications")}
          description={t("customer.notificationsSub")}
        />
        <ErrorState message={error} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={t("customer.notifications")}
        description={t("customer.notificationsSub")}
        action={
          <Button
            size="sm"
            variant="outline"
            loading={markingAll}
            disabled={unreadCount === 0}
            onClick={markAllRead}
          >
            <CheckCheck className="w-4 h-4" /> {t("customer.markAllRead")}
          </Button>
        }
      />

      {/* Filter tabs */}
      <div className="flex gap-2 mb-5">
        <button
          onClick={() => setFilter("all")}
          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-500 transition-colors ${
            filter === "all"
              ? "bg-primary-50 text-primary-700 border border-primary-200"
              : "bg-white text-secondary-600 border border-secondary-200 hover:bg-secondary-50"
          }`}
        >
          {t("common.all")}
          <span className="text-xs text-secondary-400 tabular-nums">{notifications.length}</span>
        </button>
        <button
          onClick={() => setFilter("unread")}
          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm font-500 transition-colors ${
            filter === "unread"
              ? "bg-primary-50 text-primary-700 border border-primary-200"
              : "bg-white text-secondary-600 border border-secondary-200 hover:bg-secondary-50"
          }`}
        >
          {t("customer.unread")}
          <span className="text-xs text-secondary-400 tabular-nums">{unreadCount}</span>
        </button>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title={t("customer.noNotifications")}
          message={t("customer.notificationsSub")}
        />
      ) : (
        <div className="space-y-2">
          {filtered.map((n) => {
            const Icon = NOTIF_ICONS[n.type] ?? Bell;
            const toneClass = NOTIF_TONES[n.type] ?? NOTIF_TONES.system;
            return (
              <button
                key={n.id}
                onClick={() => markRead(n)}
                className={`w-full text-start flex items-start gap-3 p-4 rounded-xl border transition-colors ${
                  n.read_at
                    ? "bg-white border-secondary-200 hover:bg-secondary-50"
                    : "bg-primary-50/40 border-primary-200 hover:bg-primary-50"
                }`}
              >
                <div
                  className={`shrink-0 w-10 h-10 rounded-lg flex items-center justify-center ${toneClass}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <p
                      className={`text-sm truncate ${
                        n.read_at ? "font-500 text-secondary-700" : "font-700 text-secondary-900"
                      }`}
                    >
                      {n.title}
                    </p>
                    {!n.read_at && (
                      <CircleDot className="shrink-0 w-3 h-3 text-primary-500 fill-primary-500" />
                    )}
                  </div>
                  {n.body && <p className="text-xs text-secondary-500 mt-0.5 line-clamp-2">{n.body}</p>}
                  <div className="flex items-center gap-2 mt-1.5">
                    <span className="text-[10px] uppercase tracking-wide text-secondary-400">
                      {t(NOTIF_LABELS[n.type] ?? "customer.notifSystem")}
                    </span>
                    <span className="text-xs text-secondary-400">· {formatDateTime(n.created_at, lang)}</span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
