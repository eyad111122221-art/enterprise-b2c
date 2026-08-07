import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/context/AuthContext";
import AIChatWidget from "@/components/ui/AIChatWidget";
import { useLang } from "@/context/LanguageContext";
import LanguageToggle from "@/components/ui/LanguageToggle";
import Badge from "@/components/ui/Badge";
import {
  LayoutDashboard,
  UserCircle,
  MapPin,
  Heart,
  ShoppingCart,
  Package,
  RotateCcw,
  Star,
  Bell,
  LifeBuoy,
  Settings,
  FileText,
  ShoppingBag,
  Menu,
  X,
  LogOut,
  ChevronDown,
} from "lucide-react";

export interface CustomerNavItem {
  id: string;
  labelKey: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeKey?: string;
}

export const CUSTOMER_NAV: CustomerNavItem[] = [
  { id: "cu-dashboard", labelKey: "customer.dash", icon: LayoutDashboard },
  { id: "cu-profile", labelKey: "customer.profile", icon: UserCircle },
  { id: "cu-addresses", labelKey: "customer.addresses", icon: MapPin },
  { id: "cu-wishlist", labelKey: "customer.wishlist", icon: Heart },
  { id: "cu-cart", labelKey: "customer.cart", icon: ShoppingCart, badgeKey: "cart" },
  { id: "cu-checkout", labelKey: "customer.checkoutPrep", icon: ShoppingBag },
  { id: "cu-orders", labelKey: "customer.orders", icon: Package },
  { id: "cu-invoices", labelKey: "order.invoices", icon: FileText },
  { id: "cu-returns", labelKey: "customer.returns", icon: RotateCcw },
  { id: "cu-reviews", labelKey: "customer.reviews", icon: Star },
  { id: "cu-notifications", labelKey: "customer.notifications", icon: Bell, badgeKey: "notifications" },
  { id: "cu-support", labelKey: "customer.support", icon: LifeBuoy },
  { id: "cu-settings", labelKey: "customer.settings", icon: Settings },
];

interface CustomerShellProps {
  active: string;
  onNavigate: (id: string) => void;
  children: React.ReactNode;
}

export default function CustomerShell({ active, onNavigate, children }: CustomerShellProps) {
  const { profile, signOut } = useAuth();
  const effectiveProfile = profile;
  const handleSignOut = () => signOut();
  const { t } = useLang();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [cartCount, setCartCount] = useState(0);
  const [notifCount, setNotifCount] = useState(0);

  const loadCounts = useCallback(async () => {
    if (!effectiveProfile) return;
    const [cartRes, notifRes] = await Promise.all([
      supabase.from("customer_cart").select("id", { count: "exact", head: true }).eq("customer_id", effectiveProfile.id),
      supabase.from("customer_notifications").select("id", { count: "exact", head: true }).eq("customer_id", effectiveProfile.id).is("read_at", null),
    ]);
    setCartCount(cartRes.count ?? 0);
    setNotifCount(notifRes.count ?? 0);
  }, [effectiveProfile]);

  useEffect(() => { loadCounts(); }, [loadCounts]);

  const badgeFor = (key?: string) => {
    if (!key) return 0;
    if (key === "cart") return cartCount;
    if (key === "notifications") return notifCount;
    return 0;
  };

  const name = effectiveProfile?.full_name ?? effectiveProfile?.email ?? "Customer";
  const initials = (effectiveProfile?.full_name || effectiveProfile?.email || "C").split(/\s|@/).filter(Boolean).slice(0, 2).map((s) => s[0]?.toUpperCase()).join("");

  const navigate = (id: string) => {
    onNavigate(id);
    setMobileOpen(false);
    window.scrollTo({ top: 0 });
  };

  return (
    <div className="min-h-screen flex bg-secondary-50">
      {mobileOpen && (
        <div className="fixed inset-0 z-30 bg-secondary-950/40 backdrop-blur-sm lg:hidden" onClick={() => setMobileOpen(false)} />
      )}

      <aside className={`fixed lg:sticky top-0 z-40 lg:z-auto h-screen w-64 shrink-0 bg-white border-r border-secondary-200 flex flex-col transition-transform duration-300 ${mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"}`}>
        <div className="h-16 shrink-0 flex items-center justify-between px-5 border-b border-secondary-200">
          <button onClick={() => navigate("cu-dashboard")} className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-accent-500 to-accent-700 flex items-center justify-center shadow-sm">
              <ShoppingBag className="w-5 h-5 text-white" />
            </div>
            <div className="text-left">
              <p className="font-display font-800 text-secondary-900 leading-tight text-sm truncate max-w-[140px]">{name}</p>
              <p className="text-[11px] text-accent-600 font-600 leading-tight">Customer</p>
            </div>
          </button>
          <button onClick={() => setMobileOpen(false)} className="lg:hidden p-1.5 rounded-lg text-secondary-400 hover:bg-secondary-100">
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto scrollbar-thin px-3 py-3 space-y-0.5">
          {CUSTOMER_NAV.map((item) => {
            const Icon = item.icon;
            const isActive = active === item.id;
            const badge = badgeFor(item.badgeKey);
            return (
              <button key={item.id} onClick={() => navigate(item.id)} className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-500 transition-all ${isActive ? "bg-accent-50 text-accent-700" : "text-secondary-600 hover:bg-secondary-50 hover:text-secondary-900"}`}>
                <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-accent-600" : "text-secondary-400"}`} />
                <span className="flex-1 text-left">{t(item.labelKey)}</span>
                {badge > 0 && <span className="w-5 h-5 bg-accent-600 text-white text-[10px] font-700 rounded-full flex items-center justify-center">{badge}</span>}
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-secondary-200">
          <div className="px-3 py-2.5 rounded-lg bg-secondary-50 flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-accent-400 to-accent-600 text-white flex items-center justify-center text-xs font-700">{initials}</div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-600 text-secondary-700 truncate">{effectiveProfile?.email}</p>
              <p className="text-[11px] text-secondary-400">Customer</p>
            </div>
          </div>
        </div>
      </aside>

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="h-16 shrink-0 bg-white border-b border-secondary-200 flex items-center justify-between px-4 lg:px-6 gap-4">
          <div className="flex items-center gap-3">
            <button onClick={() => setMobileOpen(true)} className="lg:hidden p-2 rounded-lg text-secondary-500 hover:bg-secondary-100">
              <Menu className="w-5 h-5" />
            </button>
            <p className="text-sm font-600 text-secondary-900">{t(CUSTOMER_NAV.find((n) => n.id === active)?.labelKey ?? "customer.dash")}</p>
          </div>
          <div className="flex items-center gap-3">
            <LanguageToggle />
            <div className="relative">
              <button onClick={() => setMenuOpen((o) => !o)} className="flex items-center gap-2.5 px-2 py-1.5 rounded-lg hover:bg-secondary-100 transition-colors">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-accent-400 to-accent-600 text-white flex items-center justify-center text-xs font-700">{initials}</div>
                <ChevronDown className="w-4 h-4 text-secondary-400" />
              </button>
              {menuOpen && (
                <div className="absolute right-0 top-full mt-1.5 w-56 bg-white rounded-xl shadow-elev border border-secondary-100 py-1.5 animate-scale-in z-50">
                  <div className="px-4 py-3 border-b border-secondary-100">
                    <p className="text-sm font-600 text-secondary-900 truncate">{effectiveProfile?.full_name ?? "—"}</p>
                    <p className="text-xs text-secondary-400 truncate">{effectiveProfile?.email}</p>
                  </div>
                  <button onClick={() => { setMenuOpen(false); navigate("cu-profile"); }} className="w-full px-4 py-2.5 flex items-center gap-2 text-sm text-secondary-700 hover:bg-secondary-50 transition-colors">
                    <UserCircle className="w-4 h-4" /> {t("customer.profile")}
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
      <AIChatWidget feature="customer_support" title="AI Customer Support" />
    </div>
  );
}
