import { supabase } from "@/lib/supabase";
import type { Notification, NotificationType } from "@/lib/types";

export async function createNotification(
  userId: string,
  title: string,
  body: string | null,
  type: NotificationType = "info",
  link: string | null = null,
  metadata: Record<string, unknown> = {},
): Promise<void> {
  await supabase.from("notifications").insert({
    user_id: userId, title, body, type, link, metadata,
  });
}

export async function createNotificationForRole(
  role: string,
  title: string,
  body: string | null,
  type: NotificationType = "system",
  link: string | null = null,
  metadata: Record<string, unknown> = {},
): Promise<void> {
  const { data: users } = await supabase.from("profiles").select("id").eq("role", role);
  if (!users || users.length === 0) return;
  const inserts = users.map((u) => ({
    user_id: u.id, title, body, type, link, metadata,
  }));
  await supabase.from("notifications").insert(inserts);
}

export async function getUnreadCount(userId: string): Promise<number> {
  const { count, error } = await supabase
    .from("notifications")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("is_read", false);
  if (error) return 0;
  return count ?? 0;
}

export async function markAsRead(notificationId: string): Promise<void> {
  await supabase.from("notifications").update({ is_read: true }).eq("id", notificationId);
}

export async function markAllAsRead(userId: string): Promise<void> {
  await supabase.from("notifications").update({ is_read: true }).eq("user_id", userId).eq("is_read", false);
}

export async function deleteNotification(notificationId: string): Promise<void> {
  await supabase.from("notifications").delete().eq("id", notificationId);
}

export function subscribeToNotifications(
  userId: string,
  callback: (notification: Notification) => void,
) {
  const channel = supabase
    .channel(`notifications:${userId}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "notifications",
        filter: `user_id=eq.${userId}`,
      },
      (payload) => callback(payload.new as Notification),
    )
    .subscribe();

  return () => { supabase.removeChannel(channel); };
}
