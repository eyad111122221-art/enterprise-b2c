import { supabase } from "@/lib/supabase";
import type { ErrorLevel } from "@/lib/types";

let isReporting = false;

export async function reportError(
  error: Error | string,
  options: {
    level?: ErrorLevel;
    source?: string;
    userId?: string | null;
    url?: string;
    metadata?: Record<string, unknown>;
  } = {},
): Promise<void> {
  if (isReporting) return;
  isReporting = true;
  try {
    const message = typeof error === "string" ? error : error.message;
    const stackTrace = typeof error === "string" ? null : error.stack ?? null;

    await supabase.from("error_logs").insert({
      level: options.level ?? "error",
      message,
      stack_trace: stackTrace,
      source: options.source ?? "frontend",
      user_id: options.userId ?? null,
      url: options.url ?? (typeof window !== "undefined" ? window.location.href : null),
      user_agent: typeof navigator !== "undefined" ? navigator.userAgent : null,
      metadata: options.metadata ?? {},
    });
  } catch {
    // Suppress to prevent recursive error reporting loops
  } finally {
    isReporting = false;
  }
}

export async function reportPerformance(
  metricName: string,
  metricValue: number,
  unit: string | null = "ms",
  metadata: Record<string, unknown> = {},
): Promise<void> {
  try {
    await supabase.from("performance_metrics").insert({
      metric_name: metricName,
      metric_value: metricValue,
      unit,
      metadata,
    });
  } catch {
    // Suppress performance reporting errors
  }
}

export function measurePageLoad(pageName: string): () => void {
  const start = performance.now();
  return () => {
    const duration = performance.now() - start;
    reportPerformance("page_load", Math.round(duration), "ms", { page: pageName }).catch(() => {});
  };
}

export function setupGlobalErrorHandler(): void {
  if (typeof window === "undefined") return;
  window.addEventListener("error", (event) => {
    reportError(event.error ?? event.message, {
      level: "error",
      source: "frontend",
      url: window.location.href,
      metadata: { filename: event.filename, lineno: event.lineno, colno: event.colno },
    });
  });
  window.addEventListener("unhandledrejection", (event) => {
    const error = event.reason instanceof Error ? event.reason : new Error(String(event.reason));
    reportError(error, { level: "error", source: "frontend", url: window.location.href });
  });
}
