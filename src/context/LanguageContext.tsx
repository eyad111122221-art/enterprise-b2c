import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  useMemo,
  type ReactNode,
} from "react";
import { translate, type Lang } from "@/lib/i18n";
import { supabase } from "@/lib/supabase";

interface LanguageContextValue {
  lang: Lang;
  dir: "ltr" | "rtl";
  setLang: (l: Lang) => void;
  t: (key: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | undefined>(undefined);

const STORAGE_KEY = "eseg.lang";

function detectInitialLang(): Lang {
  const stored = localStorage.getItem(STORAGE_KEY) as Lang | null;
  if (stored === "en" || stored === "ar") return stored;
  const browser = navigator.language.toLowerCase();
  if (browser.startsWith("ar")) return "ar";
  return "en";
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => detectInitialLang());

  const applyLang = useCallback((l: Lang) => {
    const dir = l === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = l;
    document.documentElement.dir = dir;
    localStorage.setItem(STORAGE_KEY, l);
  }, []);

  useEffect(() => {
    applyLang(lang);
  }, [lang, applyLang]);

  // Sync language when a user profile loads (so their saved preference wins)
  useEffect(() => {
    let active = true;
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user || !active) return;
      (async () => {
        const { data } = await supabase
          .from("profiles")
          .select("preferred_language")
          .eq("id", session.user.id)
          .maybeSingle();
        const pref = (data as { preferred_language?: Lang } | null)?.preferred_language;
        if (pref === "en" || pref === "ar") {
          setLangState(pref);
        }
      })();
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
  }, []);

  const t = useCallback((key: string) => translate(lang, key), [lang]);

  const dir: "ltr" | "rtl" = lang === "ar" ? "rtl" : "ltr";
  const value = useMemo(() => ({ lang, dir, setLang, t }), [lang, dir, setLang, t]);

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useLang() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLang must be used within LanguageProvider");
  return ctx;
}
