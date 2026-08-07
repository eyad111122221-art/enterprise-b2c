import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/context/LanguageContext";
import Badge from "@/components/ui/Badge";
import LanguageToggle from "@/components/ui/LanguageToggle";
import NotificationCenter from "@/components/ui/NotificationCenter";
import GlobalSearch from "@/components/ui/GlobalSearch";
import { ShoppingBag, LogOut, ChevronDown, ShieldCheck, UserCircle } from "lucide-react";
import { useState, useRef, useEffect } from "react";


interface TopbarProps {
  onNavigate?: (section: string) => void;
}

export default function Topbar({ onNavigate }: TopbarProps) {
  const { profile, signOut } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const effectiveProfile = profile;
  if (!effectiveProfile) return null;
  const handleSignOut = () => signOut();

  const initials = (effectiveProfile.full_name || effectiveProfile.email)
    .split(/\s|@/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("");

  return (
    <header className="h-16 shrink-0 bg-white border-b border-secondary-200 flex items-center justify-between px-4 lg:px-6 gap-4">
      <button
        onClick={() => onNavigate?.("overview")}
        className="flex items-center gap-2.5 group lg:hidden"
      >
        <div className="w-9 h-9 rounded-lg bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center">
          <ShoppingBag className="w-5 h-5 text-white" />
        </div>
        <span className="font-display font-700 text-secondary-900">Easy Shopping</span>
      </button>

      <div className="hidden lg:block flex-1 max-w-md">
        <GlobalSearch />
      </div>

      <div className="flex items-center gap-3" ref={ref}>
        <NotificationCenter />
        <LanguageToggle />
        {effectiveProfile.role === "super_admin" && (
          <Badge tone="accent" dot>
            Super Admin
          </Badge>
        )}
        <div className="relative">
          <button
            onClick={() => setMenuOpen((o) => !o)}
            className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-secondary-100 transition-colors"
          >
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 text-white flex items-center justify-center text-xs font-700">
              {initials}
            </div>
            <div className="hidden sm:block text-left">
              <p className="text-sm font-600 text-secondary-900 leading-tight max-w-[160px] truncate">
                {effectiveProfile.full_name || effectiveProfile.email}
              </p>
              <p className="text-xs text-secondary-400 leading-tight capitalize">
                {effectiveProfile.role.replace("_", " ")}
              </p>
            </div>
            <ChevronDown className="w-4 h-4 text-secondary-400" />
          </button>

          {menuOpen && (
            <div className="absolute right-0 top-full mt-1.5 w-64 bg-white rounded-xl shadow-elev border border-secondary-100 py-1.5 animate-scale-in z-50">
              <div className="px-4 py-3 border-b border-secondary-100">
                <p className="text-sm font-600 text-secondary-900 truncate">
                  {effectiveProfile.full_name || "Unnamed"}
                </p>
                <p className="text-xs text-secondary-400 truncate">{effectiveProfile.email}</p>
              </div>
              <div className="px-4 py-2.5 flex items-center gap-2 text-xs text-secondary-500 border-b border-secondary-100">
                <ShieldCheck className="w-4 h-4 text-success-500" />
                <span className="capitalize">{effectiveProfile.role.replace("_", " ")} access</span>
              </div>
              <button
                onClick={() => { setMenuOpen(false); onNavigate?.("profile"); }}
                className="w-full px-4 py-2.5 flex items-center gap-2 text-sm text-secondary-700 hover:bg-secondary-50 transition-colors"
              >
                <UserCircle className="w-4 h-4" />
                My Profile
              </button>
              <button
                onClick={() => handleSignOut()}
                className="w-full px-4 py-2.5 flex items-center gap-2 text-sm text-error-600 hover:bg-error-50 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Sign out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
