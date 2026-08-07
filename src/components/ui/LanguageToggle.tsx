import { Languages } from "lucide-react";
import { useLang } from "@/context/LanguageContext";

export default function LanguageToggle() {
  const { lang, setLang } = useLang();
  return (
    <button
      onClick={() => setLang(lang === "en" ? "ar" : "en")}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold text-secondary-600 hover:text-secondary-900 hover:bg-secondary-100 transition-colors"
      aria-label={lang === "en" ? "Switch to Arabic" : "التبديل إلى الإنجليزية"}
    >
      <Languages className="w-4 h-4" />
      {lang === "en" ? "العربية" : "English"}
    </button>
  );
}
