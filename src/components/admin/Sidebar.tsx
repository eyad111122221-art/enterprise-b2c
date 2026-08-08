import { LayoutDashboard, Globe as Globe2, Coins, Languages, MapPin, Percent, Truck, CreditCard, Crown, ScrollText, SlidersHorizontal, ShoppingBag, X, ClipboardCheck, CircleUser as UserCircle, FolderTree, Tag, Ruler, Palette, Users, FileClock, Settings, PackageSearch, Bell, Activity, Mail, FolderOpen, ListChecks, Clock, Settings2, Flag, HeartPulse, AlertTriangle, Gauge, ShieldCheck, DatabaseBackup, Webhook, Repeat, FileText, Receipt, Wallet, Sparkles, Bot, MessageSquareText, BarChart3, MessagesSquare, ToggleLeft, LayoutGrid, Building2, KanbanSquare, CheckSquare, Ticket, Boxes, ShoppingCart, Factory, PieChart, Megaphone, Gift, Share2, Zap, TrendingUp, Brain, Calendar, Target, Key, Code, LayoutGrid as Layout, Upload, Shield, Package, DollarSign, Banknote } from "lucide-react";
import CountrySwitcher from "./CountrySwitcher";
import { useAuth } from "@/context/AuthContext";
import Badge from "@/components/ui/Badge";

export interface NavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: string;
  /** true when the item does not depend on a selected country */
  global?: boolean;
}

export const NAV_ITEMS: NavItem[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard, group: "Dashboard", global: true },
  { id: "super-admin-dashboard", label: "Control Center", icon: Shield, group: "Dashboard", global: true },
  { id: "profile", label: "My Profile", icon: UserCircle, group: "Dashboard", global: true },

  { id: "countries", label: "Countries", icon: Globe2, group: "Markets", global: true },
  { id: "currencies", label: "Currencies", icon: Coins, group: "Markets", global: true },
  { id: "languages", label: "Languages", icon: Languages, group: "Markets", global: true },
  { id: "geography", label: "Regions & Cities", icon: MapPin, group: "Markets" },

  { id: "categories", label: "Categories", icon: FolderTree, group: "Commerce" },
  { id: "brands", label: "Brands", icon: Tag, group: "Commerce" },
  { id: "attributes", label: "Product Attributes", icon: Palette, group: "Commerce" },
  { id: "units", label: "Product Units", icon: Ruler, group: "Commerce" },
  { id: "product-tags", label: "Product Tags", icon: Tag, group: "Commerce" },
  { id: "tax", label: "Tax Rules", icon: Percent, group: "Commerce" },
  { id: "shipping", label: "Shipping", icon: Truck, group: "Commerce" },
  { id: "payments", label: "Payment Methods", icon: CreditCard, group: "Commerce" },
  { id: "subscriptions", label: "Subscription Plans", icon: Crown, group: "Commerce" },
  { id: "commissions", label: "Commission Rules", icon: ScrollText, group: "Commerce" },
  { id: "business-rules", label: "Business Rules", icon: SlidersHorizontal, group: "Commerce" },
  { id: "order-monitoring", label: "Order Monitoring", icon: PackageSearch, group: "Commerce", global: true },

  { id: "admin-notifications", label: "Notifications", icon: Bell, group: "Infrastructure", global: true },
  { id: "activity-feed", label: "Activity Feed", icon: Activity, group: "Infrastructure", global: true },
  { id: "email-queue", label: "Email Queue", icon: Mail, group: "Infrastructure", global: true },
  { id: "files", label: "File Management", icon: FolderOpen, group: "Infrastructure", global: true },
  { id: "background-jobs", label: "Background Jobs", icon: ListChecks, group: "Infrastructure", global: true },
  { id: "scheduled-tasks", label: "Scheduled Tasks", icon: Clock, group: "Infrastructure", global: true },
  { id: "global-settings", label: "Global Settings", icon: Settings2, group: "Infrastructure", global: true },
  { id: "feature-flags", label: "Feature Flags", icon: Flag, group: "Infrastructure", global: true },
  { id: "system-health", label: "System Health", icon: HeartPulse, group: "Infrastructure", global: true },
  { id: "error-logs", label: "Error Logs", icon: AlertTriangle, group: "Infrastructure", global: true },
  { id: "performance", label: "Performance", icon: Gauge, group: "Infrastructure", global: true },
  { id: "security-events", label: "Security Events", icon: ShieldCheck, group: "Infrastructure", global: true },
  { id: "backups", label: "Backups", icon: DatabaseBackup, group: "Infrastructure", global: true },

  { id: "payment-providers", label: "Payment Providers", icon: CreditCard, group: "Integrations", global: true },
  { id: "shipping-carriers", label: "Shipping Carriers", icon: Truck, group: "Integrations", global: true },
  { id: "webhooks", label: "Webhooks", icon: Webhook, group: "Integrations", global: true },
  { id: "exchange-rates", label: "Exchange Rates", icon: Repeat, group: "Integrations", global: true },
  { id: "invoice-documents", label: "Invoice Documents", icon: FileText, group: "Integrations", global: true },
  { id: "tax-config", label: "Tax Engine", icon: Receipt, group: "Integrations", global: true },
  { id: "wallets", label: "Wallets", icon: Wallet, group: "Integrations", global: true },
  { id: "ai-dashboard", label: "AI Dashboard", icon: Sparkles, group: "AI Platform", global: true },
  { id: "ai-providers", label: "AI Providers", icon: Bot, group: "AI Platform", global: true },
  { id: "ai-prompts", label: "Prompt Management", icon: MessageSquareText, group: "AI Platform", global: true },
  { id: "ai-analytics", label: "Usage Analytics", icon: BarChart3, group: "AI Platform", global: true },
  { id: "ai-conversations", label: "Conversations", icon: MessagesSquare, group: "AI Platform", global: true },
  { id: "ai-toggles", label: "Feature Toggles", icon: ToggleLeft, group: "AI Platform", global: true },
  { id: "crm-dashboard", label: "CRM Dashboard", icon: LayoutGrid, group: "CRM", global: true },
  { id: "crm-leads", label: "Leads", icon: Users, group: "CRM", global: true },
  { id: "crm-companies", label: "Companies", icon: Building2, group: "CRM", global: true },
  { id: "crm-pipeline", label: "Sales Pipeline", icon: KanbanSquare, group: "CRM", global: true },
  { id: "crm-tasks", label: "Tasks", icon: CheckSquare, group: "CRM", global: true },
  { id: "crm-tickets", label: "Tickets", icon: Ticket, group: "CRM", global: true },
  { id: "crm-success", label: "Customer Success", icon: HeartPulse, group: "CRM", global: true },
  { id: "crm-analytics", label: "CRM Analytics", icon: BarChart3, group: "CRM", global: true },

  { id: "erp-dashboard", label: "ERP Dashboard", icon: LayoutGrid, group: "ERP", global: true },
  { id: "erp-inventory", label: "Inventory & Warehouses", icon: Boxes, group: "ERP", global: true },
  { id: "erp-purchasing", label: "Purchasing", icon: ShoppingCart, group: "ERP", global: true },
  { id: "erp-manufacturing", label: "Manufacturing", icon: Factory, group: "ERP", global: true },
  { id: "erp-quality", label: "Quality Control", icon: ClipboardCheck, group: "ERP", global: true },
  { id: "erp-reports", label: "ERP Reports", icon: PieChart, group: "ERP", global: true },

  { id: "marketing-dashboard", label: "Marketing Dashboard", icon: LayoutGrid, group: "Marketing", global: true },
  { id: "marketing-campaigns", label: "Campaigns", icon: Megaphone, group: "Marketing", global: true },
  { id: "marketing-email", label: "Email & SMS", icon: Mail, group: "Marketing", global: true },
  { id: "marketing-segments", label: "Audience Segments", icon: Users, group: "Marketing", global: true },
  { id: "marketing-coupons", label: "Coupons & Promotions", icon: Ticket, group: "Marketing", global: true },
  { id: "marketing-loyalty", label: "Loyalty Program", icon: Gift, group: "Marketing", global: true },
  { id: "marketing-referrals", label: "Referrals", icon: Share2, group: "Marketing", global: true },
  { id: "marketing-automation", label: "Automation Workflows", icon: Zap, group: "Marketing", global: true },
  { id: "marketing-analytics", label: "Marketing Analytics", icon: BarChart3, group: "Marketing", global: true },

  { id: "bi-executive", label: "Executive Dashboard", icon: LayoutDashboard, group: "Business Intelligence", global: true },
  { id: "bi-reports", label: "BI Reports", icon: BarChart3, group: "Business Intelligence", global: true },
  { id: "bi-forecasting", label: "Forecasting", icon: TrendingUp, group: "Business Intelligence", global: true },
  { id: "bi-insights", label: "AI Insights", icon: Brain, group: "Business Intelligence", global: true },
  { id: "bi-scorecards", label: "KPI Scorecards", icon: Target, group: "Business Intelligence", global: true },
  { id: "bi-alerts", label: "Business Alerts", icon: Bell, group: "Business Intelligence", global: true },
  { id: "bi-scheduled-reports", label: "Scheduled Reports", icon: Calendar, group: "Business Intelligence", global: true },

  { id: "dev-dashboard", label: "Developer Platform", icon: Code, group: "Developer", global: true },
  { id: "dev-api-keys", label: "API Keys", icon: Key, group: "Developer", global: true },
  { id: "dev-oauth", label: "OAuth Apps", icon: Code, group: "Developer", global: true },
  { id: "dev-webhooks", label: "Webhooks", icon: Webhook, group: "Developer", global: true },
  { id: "dev-logs", label: "API Logs", icon: Activity, group: "Developer", global: true },
  { id: "dev-docs", label: "API Documentation", icon: FileText, group: "Developer", global: true },
  { id: "dev-rate-limits", label: "Rate Limiting", icon: Zap, group: "Developer", global: true },

  { id: "theme-studio", label: "Theme Studio", icon: Palette, group: "Super Admin", global: true },
  { id: "website-settings", label: "Website Settings", icon: Settings, group: "Super Admin", global: true },
  { id: "homepage-builder", label: "Homepage Builder", icon: Layout, group: "Super Admin", global: true },
  { id: "advertisements", label: "Advertisements", icon: Megaphone, group: "Super Admin", global: true },
  { id: "free-subscriptions", label: "Free Subscriptions", icon: Gift, group: "Super Admin", global: true },
  { id: "bulk-import", label: "Bulk Import", icon: Upload, group: "Super Admin", global: true },

  { id: "shipping-dashboard", label: "Dashboard", icon: LayoutDashboard, group: "Shipping & Logistics", global: true },
  { id: "shipping-providers", label: "Providers", icon: Truck, group: "Shipping & Logistics", global: true },
  { id: "shipments", label: "Shipments", icon: Package, group: "Shipping & Logistics", global: true },
  { id: "shipping-tracking", label: "Tracking", icon: MapPin, group: "Shipping & Logistics", global: true },
  { id: "shipping-rates", label: "Shipping Rates", icon: DollarSign, group: "Shipping & Logistics" },
  { id: "pickup-management", label: "Pickup Management", icon: Package, group: "Shipping & Logistics", global: true },
  { id: "cod-settlements", label: "COD & Settlements", icon: Banknote, group: "Shipping & Logistics", global: true },
  { id: "shipping-reports", label: "Reports", icon: BarChart3, group: "Shipping & Logistics", global: true },

  { id: "approvals", label: "Factory Approvals", icon: ClipboardCheck, group: "Governance", global: true },
  { id: "users", label: "User Management", icon: Users, group: "Governance", global: true },
  { id: "audit-logs", label: "Audit Logs", icon: FileClock, group: "Governance", global: true },
  { id: "settings", label: "Settings", icon: Settings, group: "Governance", global: true },
];

const GROUPS = ["Dashboard", "Super Admin", "Markets", "Commerce", "Infrastructure", "Integrations", "AI Platform", "CRM", "ERP", "Marketing", "Business Intelligence", "Developer", "Shipping & Logistics", "Governance"];
const ADMIN_ONLY_GROUPS = ["Governance", "Integrations", "Super Admin"];

interface SidebarProps {
  active: string;
  onNavigate: (id: string) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export default function Sidebar({ active, onNavigate, mobileOpen, onCloseMobile }: SidebarProps) {
  const { profile } = useAuth();
  const effectiveProfile = profile;

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-secondary-950/40 backdrop-blur-sm lg:hidden"
          onClick={onCloseMobile}
        />
      )}
      <aside
        className={`fixed lg:sticky top-0 z-40 lg:z-auto h-screen lg:h-[calc(100vh-4rem)] w-72 shrink-0 bg-white border-r border-secondary-200 flex flex-col transition-transform duration-300 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="h-16 shrink-0 flex items-center justify-between px-5 border-b border-secondary-200">
          <button
            onClick={() => onNavigate("overview")}
            className="flex items-center gap-2.5"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center shadow-sm">
              <ShoppingBag className="w-5 h-5 text-white" />
            </div>
            <div className="text-left">
              <p className="font-display font-800 text-secondary-900 leading-tight">Easy Shopping</p>
              <p className="text-[11px] text-primary-600 font-600 leading-tight">EG · Control Center</p>
            </div>
          </button>
          <button
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-secondary-400 hover:bg-secondary-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-3 border-b border-secondary-200">
          <p className="text-xs font-600 text-secondary-400 uppercase tracking-wide mb-2 px-1">
            Active Market
          </p>
          <CountrySwitcher />
        </div>

        <nav className="flex-1 overflow-y-auto scrollbar-thin px-3 py-3 space-y-5">
          {GROUPS.map((group) => {
            const items = NAV_ITEMS.filter(
              (i) => i.group === group && (!ADMIN_ONLY_GROUPS.includes(i.group) || effectiveProfile?.role === "super_admin" || effectiveProfile?.role === "admin")
            );
            if (!items.length) return null;
            return (
              <div key={group}>
                <p className="text-xs font-600 text-secondary-300 uppercase tracking-wider px-3 mb-1.5">
                  {group}
                </p>
                <div className="space-y-0.5">
                  {items.map((item) => {
                    const Icon = item.icon;
                    const isActive = active === item.id;
                    return (
                      <button
                        key={item.id}
                        onClick={() => onNavigate(item.id)}
                        className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-500 transition-all ${
                          isActive
                            ? "bg-primary-50 text-primary-700"
                            : "text-secondary-600 hover:bg-secondary-50 hover:text-secondary-900"
                        }`}
                      >
                        <Icon className={`w-4 h-4 shrink-0 ${isActive ? "text-primary-600" : "text-secondary-400"}`} />
                        <span className="flex-1 text-left">{item.label}</span>
                        {item.global && (
                          <span className="text-[10px] font-600 text-secondary-300 uppercase">global</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>

        <div className="p-3 border-t border-secondary-200">
          <div className="px-3 py-2.5 rounded-lg bg-secondary-50 flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-accent-400 to-accent-600 text-white flex items-center justify-center text-xs font-700">
              {(effectiveProfile?.full_name || effectiveProfile?.email || "U")[0]?.toUpperCase()}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-600 text-secondary-700 truncate">{effectiveProfile?.email}</p>
              <p className="text-[11px] text-secondary-400 capitalize">
                {effectiveProfile?.role?.replace("_", " ")}
              </p>
            </div>
            {effectiveProfile?.role === "super_admin" && <Badge tone="accent">SA</Badge>}
          </div>
        </div>
      </aside>
    </>
  );
}
