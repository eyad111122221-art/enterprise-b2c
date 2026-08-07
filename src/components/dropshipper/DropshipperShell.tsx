import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import AIChatWidget from "@/components/ui/AIChatWidget";
import { useLang } from "@/context/LanguageContext";
import type { DropshipperEmployeePermissions } from "@/lib/types";
import LanguageToggle from "@/components/ui/LanguageToggle";
import Badge from "@/components/ui/Badge";
import {
  LayoutDashboard,
  Search,
  Package,
  Download,
  ShoppingCart,
  Users,
  DollarSign,
  BarChart3,
  UserCog,
  Settings,
  Store,
  Menu,
  X,
  LogOut,
  ChevronDown,
  UserCircle,
} from "lucide-react";

export interface DropshipperNavItem {
  id: string;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
  permKey?: keyof DropshipperEmployeePermissions;
}

export const DROPSHIPPER_NAV: DropshipperNavItem[] = [
  { id: "d-dashboard", labelKey: "dropshipper.dash", icon: LayoutDashboard },
  { id: "d-profile", labelKey: "dropshipper.profile", icon: Store },
  { id: "d-browse", labelKey: "dropshipper.browse", icon: Search, permKey: "catalog" },
  { id: "d-catalog", labelKey: "dropshipper.catalog", icon: Package, permKey: "catalog" },
  { id: "d-imports", labelKey: "dropshipper.imports", icon: Download, permKey: "imports" },
  { id: "d-orders", labelKey: "dropshipper.orders", icon: ShoppingCart, permKey: "orders" },
  { id: "d-customers", labelKey: "dropshipper.customers", icon: Users, permKey: "customers" },
  { id: "d-earnings", labelKey: "dropshipper.earningsPage", icon: DollarSign, permKey: "earnings" },
  { id: "d-analytics", labelKey: "dropshipper.analytics", icon: BarChart3, permKey: "analytics" },
  { id: "d-employees", labelKey: "dropshipper.employees", icon: UserCog, permKey: "employees" },
  { id: "d-settings", labelKey: "dropshipper.settings", icon: Settings, permKey: "settings" },
];

interface DropshipperShellProps {
  active: string;
  onNavigate: (id: string) => void;
  children: React.ReactNode;
}

export default function DropshipperShell({ active, onNavigate, children }: DropshipperShellProps) {
  const { profile, dropshipperEmployee, signOut } = useAuth();
  const effectiveProfile = profile;
  const handleSignOut = () => signOut();
  const { t } = useLang();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const isOwner = effectiveProfile?.account_type === "dropshipper";
  const perms = dropshipperEmployee?.permissions;
  const canAccess = (permKey?: keyof DropshipperEmployeePermissions) => {
    if (!permKey) return true;
    if (isOwner) return true;
    if (!perms) return false;
    return perms[permKey] === true;
  };

  const visibleNav = DROPSHIPPER_NAV.filter((item) => canAccess(item.permKey));
  const companyName = effectiveProfile?.company_name ?? effectiveProfile?.full_name ?? effectiveProfile?.email ?? "Dropshipper";

  const navigate = (id: string) => {
    onNavigate(id);
    setMobileOpen(false);
    window.scrollTo({ top: 0 });
  };

  const initials = (effectiveProfile?.full_name || effectiveProfile?.email || "D")
    .split(/\s|@/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase())
    .join("");

  return (
    <div className="min-h-screen flex bg-secondary-50">
      {mobileOpen && (
        <div className="fixed inset-0 z-30 bg-secondary-950/40 backdrop-blur-sm lg:hidden" onClick={() => setMobileOpen(false)} />
      )}

      <aside
        className={`fixed lg:sticky top-0 z-40 lg:z-auto h-screen w-64 shrink-0 bg-white border-r border-secondary-200 flex flex-col transition-transform duration-300 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="h-16 shrink-0 flex items-center justify-between px-5 border-b border-secondary-200">
          <button onClick={() => navigate("d-dashboard")} className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-success-500 to-success-700 flex items-center justify-center shadow-sm">
              <Store className="w-5 h-5 text-white" />
            </div>
            <div className="text-left">
              <p className="font-display font-800 text-secondary-900 leading-tight text-sm truncate max-w-[140px]">{companyName}</p>
              <p className="text-[11px] text-success-600 font-600 leading-tight">Dropshipper</p>
            </div>
          </button>
          <button onClick={() => setMobileOpen(false)} className="lg:hidden p-1.5 rounded-lg text-secondary-400 hover:bg-secondary-100">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto scrollbar-thin px-3 py-3 space-y-0.5">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const isActive = active === item.id;
            return (
              <button
                key={item.id}
                onClick={() => navigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-500 transition-all ${
                  isActive ? "bg-success-50 text-success-700" : "text-secondary-600 hover:bg-secondary-50 hover:text-secondary-900"
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-success-600" : "text-secondary-400"}`} />
                <span className="flex-1 text-left">{t(item.labelKey)}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-secondary-200">
          <div className="px-3 py-2.5 rounded-lg bg-secondary-50 flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 text-white flex items-center justify-center text-xs font-700">
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-600 text-secondary-700 truncate">{effectiveProfile?.email}</p>
              <p className="text-[11px] text-secondary-400">
                {isOwner ? t("auth.type.dropshipper") : `${t(`dropshipper.${dropshipperEmployee?.role ?? "staff"}`)} · ${t("auth.type.dropshipper")}`}
              </p>
            </div>
            {!isOwner && <Badge tone="success">{t(`dropshipper.${dropshipperEmployee?.role ?? "staff"}`)}</Badge>}
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 shrink-0 bg-white border-b border-secondary-200 flex items-center justify-between px-4 lg:px-6 gap-4">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileOpen(true)} className="lg:hidden p-2 rounded-lg text-secondary-500 hover:bg-secondary-100">
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <p className="text-sm font-600 text-secondary-900">{t(DROPSHIPPER_NAV.find((n) => n.id === active)?.labelKey ?? "dropshipper.dash")}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <LanguageToggle />
            <div className="relative">
              <button onClick={() => setMenuOpen((o) => !o)} className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-secondary-100 transition-colors">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-success-400 to-success-600 text-white flex items-center justify-center text-xs font-700">
                  {initials}
                </div>
                <ChevronDown className="w-4 h-4 text-secondary-400" />
              </button>
              {menuOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-56 bg-white rounded-xl shadow-elev border border-secondary-100 py-1.5 animate-scale-in z-50">
                  <div className="px-4 py-3 border-b border-secondary-100">
                    <p className="text-sm font-600 text-secondary-900 truncate">{effectiveProfile?.full_name ?? "—"}</p>
                    <p className="text-xs text-secondary-400 truncate">{effectiveProfile?.email}</p>
                  </div>
                  <button onClick={() => { setMenuOpen(false); navigate("d-profile"); }} className="w-full px-4 py-2.5 flex items-center gap-2 text-sm text-secondary-700 hover:bg-secondary-50 transition-colors">
                    <UserCircle className="w-4 h-4" /> {t("dropshipper.profile")}
                  </button>
                  <button onClick={() => handleSignOut()} className="w-full px-4 py-2.5 flex items-center gap-2 text-sm text-error-600 hover:bg-error-50 transition-colors">
                    <LogOut className="w-4 h-4" /> {t("nav.signout")}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-7 max-w-[1400px] w-full mx-auto">
          <div key={active} className="animate-fade-in">{children}</div>
        </main>
      </div>
      <AIChatWidget feature="dropshipper_assistant" title="Dropshipper AI Assistant" />
    </div>
  );
}
