import { useCountry } from "@/context/CountryContext";
import { Globe2, ChevronDown, Check } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import Badge from "@/components/ui/Badge";

export default function CountrySwitcher() {
  const { countries, activeCountry, setActiveCountryId } = useCountry();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  if (!activeCountry) {
    return (
      <div className="px-3 py-2.5 rounded-lg bg-secondary-100 text-sm text-secondary-500">
        No country configured
      </div>
    );
  }

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl bg-white border border-secondary-200 hover:border-primary-300 hover:shadow-soft transition-all"
      >
        <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-primary-500 to-primary-700 text-white flex items-center justify-center font-700 text-sm">
          {activeCountry.code}
        </div>
        <div className="flex-1 text-left min-w-0">
          <p className="text-sm font-600 text-secondary-900 truncate">{activeCountry.name}</p>
          <p className="text-xs text-secondary-400">
            {activeCountry.default_currency?.code ?? "—"} · {activeCountry.default_language ?? "—"}
          </p>
        </div>
        <Badge
          tone={activeCountry.status === "active" ? "success" : activeCountry.status === "paused" ? "warning" : "neutral"}
        >
          {activeCountry.status}
        </Badge>
        <ChevronDown className={`w-4 h-4 text-secondary-400 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <div className="absolute z-40 left-0 right-0 top-full mt-1.5 bg-white rounded-xl shadow-elev border border-secondary-100 py-1.5 max-h-80 overflow-y-auto scrollbar-thin animate-scale-in">
          <div className="px-3 py-2 flex items-center gap-2 text-xs font-600 text-secondary-400 uppercase tracking-wide">
            <Globe2 className="w-3.5 h-3.5" /> Markets
          </div>
          {countries.map((c) => (
            <button
              key={c.id}
              onClick={() => {
                setActiveCountryId(c.id);
                setOpen(false);
              }}
              className="w-full px-3 py-2.5 flex items-center gap-3 hover:bg-secondary-50 transition-colors text-left"
            >
              <div className="w-8 h-8 rounded-md bg-secondary-100 text-secondary-700 flex items-center justify-center font-700 text-xs">
                {c.code}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-600 text-secondary-900 truncate">{c.name}</p>
                <p className="text-xs text-secondary-400">{c.code} · {c.status}</p>
              </div>
              {c.id === activeCountry.id && <Check className="w-4 h-4 text-primary-600" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
