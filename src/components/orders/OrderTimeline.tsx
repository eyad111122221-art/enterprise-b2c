import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useLang } from "@/context/LanguageContext";
import { formatDateTime } from "@/lib/formatUtils";
import type { OrderEvent, OrderModuleType } from "@/lib/types";
import {
  ShoppingCart,
  CheckCircle2,
  Loader2,
  Truck,
  Package,
  XCircle,
  RotateCcw,
  RefreshCw,
  FileText,
  CreditCard,
  type LucideIcon,
} from "lucide-react";

const EVENT_ICONS: Record<string, LucideIcon> = {
  created: ShoppingCart,
  confirmed: CheckCircle2,
  processing: Loader2,
  shipped: Truck,
  delivered: Package,
  cancelled: XCircle,
  returned: RotateCcw,
  status_changed: RefreshCw,
  note_added: FileText,
  payment_updated: CreditCard,
};

const EVENT_COLORS: Record<string, string> = {
  created: "bg-primary-100 text-primary-600",
  confirmed: "bg-success-100 text-success-600",
  processing: "bg-primary-100 text-primary-600",
  shipped: "bg-accent-100 text-accent-600",
  delivered: "bg-success-100 text-success-600",
  cancelled: "bg-error-100 text-error-600",
  returned: "bg-warning-100 text-warning-600",
  status_changed: "bg-secondary-100 text-secondary-500",
  note_added: "bg-secondary-100 text-secondary-500",
  payment_updated: "bg-accent-100 text-accent-600",
};

interface OrderTimelineProps {
  orderType: OrderModuleType;
  orderId: string;
}

export function useOrderEvents(orderType: OrderModuleType, orderId: string) {
  const [events, setEvents] = useState<OrderEvent[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("order_events")
      .select("*")
      .eq("order_type", orderType)
      .eq("order_id", orderId)
      .order("created_at", { ascending: true });
    if (!error) setEvents((data as OrderEvent[]) ?? []);
    setLoading(false);
  }, [orderType, orderId]);

  useEffect(() => { load(); }, [load]);

  const addEvent = useCallback(async (
    eventType: OrderEvent["event_type"],
    title: string,
    description?: string | null,
    metadata?: Record<string, unknown>,
  ) => {
    const { data } = await supabase
      .from("order_events")
      .insert({
        order_type: orderType,
        order_id: orderId,
        event_type: eventType,
        title,
        description: description ?? null,
        metadata: metadata ?? {},
      })
      .select("*")
      .maybeSingle();
    if (data) {
      setEvents((prev) => [...prev, data as OrderEvent]);
    }
  }, [orderType, orderId]);

  return { events, loading, reload: load, addEvent };
}

export default function OrderTimeline({ orderType, orderId }: OrderTimelineProps) {
  const { t, lang } = useLang();
  const { events, loading } = useOrderEvents(orderType, orderId);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-8">
        <Loader2 className="w-5 h-5 animate-spin text-secondary-400" />
      </div>
    );
  }

  if (events.length === 0) {
    return <p className="text-sm text-secondary-400 text-center py-8">{t("order.noEvents")}</p>;
  }

  return (
    <div className="space-y-0">
      {events.map((event, idx) => {
        const Icon = EVENT_ICONS[event.event_type] ?? RefreshCw;
        const colorClass = EVENT_COLORS[event.event_type] ?? "bg-secondary-100 text-secondary-500";
        const isLast = idx === events.length - 1;
        return (
          <div key={event.id} className="flex gap-3.5">
            <div className="flex flex-col items-center">
              <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${colorClass}`}>
                <Icon className="w-4 h-4" />
              </div>
              {!isLast && <div className="w-0.5 flex-1 bg-secondary-200 my-1" />}
            </div>
            <div className={`flex-1 ${isLast ? "pb-0" : "pb-5"}`}>
              <p className="font-600 text-secondary-900 text-sm">{event.title}</p>
              {event.description && <p className="text-sm text-secondary-500 mt-0.5">{event.description}</p>}
              <p className="text-xs text-secondary-400 mt-1">{formatDateTime(event.created_at, lang)}</p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
