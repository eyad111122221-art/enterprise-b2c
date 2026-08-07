import type { Lang } from "@/lib/i18n";

export function formatDate(iso: string, lang: Lang = "en"): string {
  return new Date(iso).toLocaleDateString(lang === "ar" ? "ar-EG" : "en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function formatDateTime(iso: string, lang: Lang = "en"): string {
  return new Date(iso).toLocaleString(lang === "ar" ? "ar-EG" : "en-US", {
    dateStyle: "short",
    timeStyle: "short",
  });
}

export function formatTime(iso: string, lang: Lang = "en"): string {
  return new Date(iso).toLocaleTimeString(lang === "ar" ? "ar-EG" : "en-US", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatRelative(iso: string, lang: Lang = "en"): string {
  const diff = Date.now() - new Date(iso).getTime();
  const hours = Math.floor(diff / 3600000);
  if (hours < 1) return lang === "ar" ? "الآن" : "just now";
  if (hours < 24) return lang === "ar" ? `قبل ${hours} ساعة` : `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return lang === "ar" ? `قبل ${days} يوم` : `${days}d ago`;
}

export function formatNumber(value: number, lang: Lang = "en"): string {
  return new Intl.NumberFormat(lang === "ar" ? "ar-EG" : "en-US").format(value);
}
