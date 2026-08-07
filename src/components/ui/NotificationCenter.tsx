import { useState, useEffect, useCallback, useRef } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import { formatDateTime } from "@/lib/formatUtils";
import { useToast } from "@/components/ui/Toast";
import { getUnreadCount, markAsRead, markAllAsRead, subscribeToNotifications } from "@/lib/notifications";
import type { Notification, NotificationType } from "@/lib/types";
import { Bell, CheckCheck, Package, MessageSquare, Shield, Info, CreditCard, ClipboardCheck, X } from "lucide-react";
import type { LucideIcon } from "lucide-react";

const TYPE_ICONS: Record<NotificationType, LucideIcon> = {
  order: Package,
  system: Info,
  message: MessageSquare,
  approval: ClipboardCheck,
  shipment: Package,
  payment: CreditCard,
  security: Shield,
  info: Info,
};

const TYPE_COLORS: Record<NotificationType, string> = {
  order: "bg-primary-50 text-primary-600",
  system: "bg-secondary-100 text-secondary-600",
  message: "bg-accent-50 text-accent-600",
  approval: "bg-warning-50 text-warning-600",
  shipment: "bg-primary-50 text-primary-600",
  payment: "bg-success-50 text-success-600",
  security: "bg-error-50 text-error-600",
  info: "bg-secondary-100 text-secondary-500",
};

export default function NotificationCenter() {
  const { profile } = useAuth();
  const { t, lang, dir } = useLang();
  const { notify } = useToast();
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const loadNotifications = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    setError(false);
    const { data, error: qErr } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", profile.id)
      .order("created_at", { ascending: false })
      .limit(20);
    if (qErr) {
      setError(true);
    } else {
      setNotifications((data as Notification[]) ?? []);
    }
    setLoading(false);
  }, [profile]);

  const refreshUnread = useCallback(async () => {
    if (!profile) return;
    const count = await getUnreadCount(profile.id);
    setUnread(count);
  }, [profile]);

  useEffect(() => {
    if (!profile) return;
    refreshUnread();
    loadNotifications();
    const unsub = subscribeToNotifications(profile.id, () => {
      refreshUnread();
      loadNotifications();
    });
    return unsub;
  }, [profile, refreshUnread, loadNotifications]);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleMarkAllRead = async () => {
    if (!profile) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnread(0);
    try {
      await markAllAsRead(profile.id);
    } catch {
      notify(t("error.generic"), "error");
    }
  };

  const handleClickNotification = async (n: Notification) => {
    if (!n.is_read) {
      setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: true } : x)));
      setUnread((u) => Math.max(0, u - 1));
      try {
        await markAsRead(n.id);
      } catch {
        setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, is_read: false } : x)));
        setUnread((u) => u + 1);
      }
    }
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => setOpen((o) => { const n = !o; if (n) loadNotifications(); return n; })}
        className="relative p-2 rounded-lg hover:bg-secondary-100 transition-colors"
        aria-label={t("infra.notifications")}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <Bell className="w-5 h-5 text-secondary-600" />
        {unread > 0 && (
          <span className="absolute -top-0.5 end-0 min-w-[18px] h-[18px] px-1 bg-error-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center">
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className={`absolute ${dir === "rtl" ? "left-0" : "right-0"} top-full mt-2 w-80 sm:w-96 bg-white rounded-xl shadow-lg border border-secondary-200 z-50 animate-fade-in`}>
          <div className="flex items-center justify-between px-4 py-3 border-b border-secondary-100">
            <h3 className="font-bold text-secondary-900 text-sm">{t("infra.notificationCenter")}</h3>
            <div className="flex items-center gap-2">
              {unread > 0 && (
                <button onClick={handleMarkAllRead} className="text-xs text-primary-600 hover:text-primary-700 flex items-center gap-1">
                  <CheckCheck className="w-3.5 h-3.5" />
                  {t("infra.markAllRead")}
                </button>
              )}
              <button onClick={() => setOpen(false)} className="p-1 hover:bg-secondary-100 rounded">
                <X className="w-4 h-4 text-secondary-400" />
              </button>
            </div>
          </div>

          <div className="max-h-96 overflow-y-auto scrollbar-thin">
            {loading ? (
              <div className="flex justify-center py-8">
                <div className="w-5 h-5 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
              </div>
            ) : error ? (
              <p className="text-sm text-error-500 text-center py-8">{t("error.generic")}</p>
            ) : notifications.length === 0 ? (
              <p className="text-sm text-secondary-400 text-center py-8">{t("infra.noNotifications")}</p>
            ) : (
              notifications.map((n) => {
                const Icon = TYPE_ICONS[n.type] ?? Info;
                const colorClass = TYPE_COLORS[n.type] ?? TYPE_COLORS.info;
                return (
                  <button
                    key={n.id}
                    onClick={() => handleClickNotification(n)}
                    className={`w-full text-start px-4 py-3 border-b border-secondary-50 hover:bg-secondary-50 transition-colors flex gap-3 ${!n.is_read ? "bg-primary-50/40" : ""}`}
                  >
                    <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${colorClass}`}>
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className={`text-sm ${!n.is_read ? "font-semibold" : "font-medium"} text-secondary-900 truncate`}>{n.title}</p>
                      {n.body && <p className="text-xs text-secondary-500 mt-0.5 line-clamp-2">{n.body}</p>}
                      <p className="text-[11px] text-secondary-400 mt-1">{formatDateTime(n.created_at, lang)}</p>
                    </div>
                    {!n.is_read && <div className="w-2 h-2 rounded-full bg-primary-500 shrink-0 mt-1.5" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
