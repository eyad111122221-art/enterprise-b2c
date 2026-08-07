import { AlertCircle, Inbox } from "lucide-react";

export function EmptyState({
  title,
  message,
  action,
}: {
  title: string;
  message?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="w-14 h-14 rounded-2xl bg-secondary-100 flex items-center justify-center mb-4">
        <Inbox className="w-7 h-7 text-secondary-400" />
      </div>
      <p className="font-semibold text-secondary-700">{title}</p>
      {message && <p className="text-sm text-secondary-400 mt-1 max-w-sm">{message}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ message }: { message: string }) {
  return (
    <div className="flex flex-col items-center justify-center py-16 px-4 text-center">
      <div className="w-14 h-14 rounded-2xl bg-error-50 flex items-center justify-center mb-4">
        <AlertCircle className="w-7 h-7 text-error-500" />
      </div>
      <p className="font-semibold text-error-700">Something went wrong</p>
      <p className="text-sm text-secondary-500 mt-1 max-w-md">{message}</p>
    </div>
  );
}

export function PageHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
      <div>
        <h1 className="font-display text-xl font-bold text-secondary-900">{title}</h1>
        {description && <p className="text-sm text-secondary-500 mt-0.5">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function TableSkeleton({ rows = 5, cols = 4 }: { rows?: number; cols?: number }) {
  return (
    <div className="space-y-2">
      <div className="flex gap-4">
        {Array.from({ length: cols }).map((_, i) => (
          <div key={i} className="skeleton h-9 flex-1" />
        ))}
      </div>
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex gap-4">
          {Array.from({ length: cols }).map((_, i) => (
            <div key={i} className="skeleton h-12 flex-1" />
          ))}
        </div>
      ))}
    </div>
  );
}
