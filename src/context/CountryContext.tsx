import {
  createContext,
  useContext,
  useEffect,
  useState,
  useMemo,
  type ReactNode,
} from "react";
import { supabase } from "@/lib/supabase";
import type { Country } from "@/lib/types";

interface CountryContextValue {
  countries: Country[];
  activeCountry: Country | null;
  loading: boolean;
  setActiveCountryId: (id: string) => void;
  refresh: () => Promise<void>;
}

const CountryContext = createContext<CountryContextValue | undefined>(undefined);
const STORAGE_KEY = "eseg.admin.countryId";

export function CountryProvider({ children }: { children: ReactNode }) {
  const [countries, setCountries] = useState<Country[]>([]);
  const [activeCountryId, setActiveCountryId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const { data } = await supabase
      .from("countries")
      .select("*, default_currency:currencies(*)")
      .order("display_order", { ascending: true });
    const list = (data as Country[]) ?? [];
    setCountries(list);

    const stored = localStorage.getItem(STORAGE_KEY);
    const chosen =
      list.find((c) => c.id === stored) ?? list.find((c) => c.is_active) ?? list[0] ?? null;
    setActiveCountryId(chosen?.id ?? null);
    if (chosen) localStorage.setItem(STORAGE_KEY, chosen.id);
    setLoading(false);
  }

  useEffect(() => {
    load();
  }, []);

  const setActiveCountryIdPersisted = (id: string) => {
    setActiveCountryId(id);
    localStorage.setItem(STORAGE_KEY, id);
  };

  const activeCountry = countries.find((c) => c.id === activeCountryId) ?? null;

  const value = useMemo(
    () => ({
      countries,
      activeCountry,
      loading,
      setActiveCountryId: setActiveCountryIdPersisted,
      refresh: load,
    }),
    [countries, activeCountry, loading]
  );

  return (
    <CountryContext.Provider value={value}>
      {children}
    </CountryContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCountry() {
  const ctx = useContext(CountryContext);
  if (!ctx) throw new Error("useCountry must be used within CountryProvider");
  return ctx;
}
