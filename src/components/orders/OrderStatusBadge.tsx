import { useLang } from "@/context/LanguageContext";
import Badge from "@/components/ui/Badge";
import {
  CheckCircle2,
  Clock,
  Package,
  Truck,
  XCircle,
  RotateCcw,
  Loader2,
  type LucideIcon,
} from "lucide-react";
import type { CustomerOrderStatus } from "@/lib/types";

const STATUS_CONFIG: Record<string, { icon: LucideIcon; tone: "primary" | "warning" | "success" | "error" | "neutral"; key: string }> = {
  pending: { icon: Clock, tone: "warning", key: "order.statusPending" },
  confirmed: { icon: CheckCircle2, tone: "primary", key: "order.statusConfirmed" },
  processing: { icon: Loader2, tone: "primary", key: "order.statusProcessing" },
  shipped: { icon: Truck, tone: "primary", key: "order.statusShipped" },
  delivered: { icon: Package, tone: "success", key: "order.statusDelivered" },
  cancelled: { icon: XCircle, tone: "error", key: "order.statusCancelled" },
  returned: { icon: RotateCcw, tone: "neutral", key: "order.statusReturned" },
};

export function OrderStatusBadge({ status }: { status: CustomerOrderStatus | string }) {
  const { t } = useLang();
  const config = STATUS_CONFIG[status] ?? STATUS_CONFIG.pending;
  const Icon = config.icon;
  return (
    <Badge tone={config.tone} className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <Icon className="w-3.5 h-3.5" />
      {t(config.key)}
    </Badge>
  );
}

export const ORDER_STATUSES: CustomerOrderStatus[] = [
  "pending", "confirmed", "processing", "shipped", "delivered", "cancelled", "returned",
];
