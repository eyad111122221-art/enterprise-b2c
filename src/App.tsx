import { lazy, Suspense, useState, useCallback, type ReactNode } from "react";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { CountryProvider } from "@/context/CountryContext";
import { LanguageProvider } from "@/context/LanguageContext";
import { ToastProvider } from "@/components/ui/Toast";
import ErrorBoundary from "@/components/ui/ErrorBoundary";
import { ShoppingBag } from "lucide-react";

// Lazy-load portal shells for code splitting
const AuthScreen = lazy(() => import("@/components/auth/AuthScreen"));
const AdminShell = lazy(() => import("@/components/admin/AdminShell"));
const FactoryShell = lazy(() => import("@/components/factory/FactoryShell"));
const MerchantShell = lazy(() => import("@/components/merchant/MerchantShell"));
const DropshipperShell = lazy(() => import("@/components/dropshipper/DropshipperShell"));
const CustomerShell = lazy(() => import("@/components/customer/CustomerShell"));
const MarketplaceShell = lazy(() => import("@/components/marketplace/MarketplaceShell"));

// Lazy-load approval screens
const PendingApprovalScreen = lazy(() =>
  import("@/components/auth/ApprovalScreens").then((m) => ({ default: m.PendingApprovalScreen }))
);
const RejectedApprovalScreen = lazy(() =>
  import("@/components/auth/ApprovalScreens").then((m) => ({ default: m.RejectedApprovalScreen }))
);

// Lazy-load all factory pages
const FactoryDashboard = lazy(() => import("@/components/factory/pages/FactoryDashboard"));
const FactoryProductsPage = lazy(() => import("@/components/factory/pages/ProductsPage"));
const FactoryInventoryPage = lazy(() => import("@/components/factory/pages/InventoryPage"));
const FactoryOrdersPage = lazy(() => import("@/components/factory/pages/OrdersPage"));
const FactoryAnalyticsPage = lazy(() => import("@/components/factory/pages/AnalyticsPage"));
const FactoryEmployeesPage = lazy(() => import("@/components/factory/pages/EmployeesPage"));
const FactorySettingsPage = lazy(() => import("@/components/factory/pages/FactorySettingsPage"));
const FactoryProfilePage = lazy(() => import("@/components/factory/pages/FactoryProfilePage"));

// Lazy-load all merchant pages
const MerchantDashboard = lazy(() => import("@/components/merchant/pages/MerchantDashboard"));
const MerchantProfilePage = lazy(() => import("@/components/merchant/pages/MerchantProfilePage"));
const MerchantFactoriesPage = lazy(() => import("@/components/merchant/pages/FactoriesPage"));
const MerchantCatalogPage = lazy(() => import("@/components/merchant/pages/CatalogPage"));
const MerchantFavoritesPage = lazy(() => import("@/components/merchant/pages/FavoritesPage"));
const MerchantRfqPage = lazy(() => import("@/components/merchant/pages/RfqPage"));
const MerchantOrdersPage = lazy(() => import("@/components/merchant/pages/MerchantOrdersPage"));
const MerchantInvoicesPage = lazy(() => import("@/components/merchant/pages/InvoicesPage"));
const MerchantMessagesPage = lazy(() => import("@/components/merchant/pages/MessagesPage"));
const MerchantAnalyticsPage = lazy(() => import("@/components/merchant/pages/MerchantAnalyticsPage"));
const MerchantEmployeesPage = lazy(() => import("@/components/merchant/pages/MerchantEmployeesPage"));
const MerchantSettingsPage = lazy(() => import("@/components/merchant/pages/MerchantSettingsPage"));

// Lazy-load all dropshipper pages
const DropshipperDashboard = lazy(() => import("@/components/dropshipper/pages/DropshipperDashboard"));
const DropshipperProfilePage = lazy(() => import("@/components/dropshipper/pages/DropshipperProfilePage"));
const DropshipperBrowsePage = lazy(() => import("@/components/dropshipper/pages/BrowseProductsPage"));
const DropshipperCatalogPage = lazy(() => import("@/components/dropshipper/pages/DropshipperCatalogPage"));
const DropshipperImportPage = lazy(() => import("@/components/dropshipper/pages/ImportProductsPage"));
const DropshipperOrdersPage = lazy(() => import("@/components/dropshipper/pages/DropshipperOrdersPage"));
const DropshipperCustomersPage = lazy(() => import("@/components/dropshipper/pages/CustomersPage"));
const DropshipperEarningsPage = lazy(() => import("@/components/dropshipper/pages/EarningsPage"));
const DropshipperAnalyticsPage = lazy(() => import("@/components/dropshipper/pages/DropshipperAnalyticsPage"));
const DropshipperEmployeesPage = lazy(() => import("@/components/dropshipper/pages/DropshipperEmployeesPage"));
const DropshipperSettingsPage = lazy(() => import("@/components/dropshipper/pages/DropshipperSettingsPage"));

// Lazy-load all customer pages
const CustomerDashboard = lazy(() => import("@/components/customer/pages/CustomerDashboard"));
const CustomerProfilePage = lazy(() => import("@/components/customer/pages/CustomerProfilePage"));
const CustomerAddressesPage = lazy(() => import("@/components/customer/pages/AddressesPage"));
const CustomerWishlistPage = lazy(() => import("@/components/customer/pages/WishlistPage"));
const CustomerCartPage = lazy(() => import("@/components/customer/pages/CartPage"));
const CustomerCheckoutPage = lazy(() => import("@/components/customer/pages/CheckoutPage"));
const CustomerOrdersPage = lazy(() => import("@/components/customer/pages/CustomerOrdersPage"));
const CustomerInvoicesPage = lazy(() => import("@/components/customer/pages/CustomerInvoicesPage"));
const CustomerReturnsPage = lazy(() => import("@/components/customer/pages/ReturnsPage"));
const CustomerReviewsPage = lazy(() => import("@/components/customer/pages/ReviewsPage"));
const CustomerNotificationsPage = lazy(() => import("@/components/customer/pages/NotificationsPage"));
const CustomerSupportPage = lazy(() => import("@/components/customer/pages/SupportPage"));
const CustomerSettingsPage = lazy(() => import("@/components/customer/pages/CustomerSettingsPage"));

// Lazy-load marketplace pages
const MarketHomePage = lazy(() => import("@/components/marketplace/pages/HomePage"));
const MarketLandingPage = lazy(() => import("@/components/marketplace/pages/LandingPage"));
const MarketCatalogPage = lazy(() => import("@/components/marketplace/pages/CatalogPage"));
const MarketProductDetailsPage = lazy(() => import("@/components/marketplace/pages/ProductDetailsPage"));
const MarketComparePage = lazy(() => import("@/components/marketplace/pages/ComparePage"));
const MarketWishlistPage = lazy(() => import("@/components/marketplace/pages/WishlistPage"));
const MarketFactoryDirectoryPage = lazy(() => import("@/components/marketplace/pages/FactoryDirectoryPage"));
const MarketFactoryProfilePage = lazy(() => import("@/components/marketplace/pages/FactoryProfilePage"));
const MarketBrandsPage = lazy(() => import("@/components/marketplace/pages/BrandsPage"));
const MarketCategoriesPage = lazy(() => import("@/components/marketplace/pages/CategoriesPage"));

function PortalLoader() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-secondary-50 gap-4">
      <div className="w-10 h-10 border-2 border-primary-600 border-t-transparent rounded-full animate-spin" />
      <p className="text-sm text-secondary-400">Loading…</p>
    </div>
  );
}

/* ── Portal wrappers ── */

function FactoryPortal() {
  const [active, setActive] = useState("f-dashboard");
  const navigate = useCallback((id: string) => { setActive(id); window.scrollTo({ top: 0 }); }, []);
  const render = () => {
    switch (active) {
      case "f-dashboard": return <FactoryDashboard onNavigate={navigate} />;
      case "f-products": return <FactoryProductsPage />;
      case "f-inventory": return <FactoryInventoryPage />;
      case "f-orders": return <FactoryOrdersPage />;
      case "f-analytics": return <FactoryAnalyticsPage />;
      case "f-employees": return <FactoryEmployeesPage />;
      case "f-settings": return <FactorySettingsPage />;
      case "f-profile": return <FactoryProfilePage />;
      default: return <FactoryDashboard onNavigate={navigate} />;
    }
  };
  return <FactoryShell active={active} onNavigate={navigate}>{render()}</FactoryShell>;
}

function MerchantPortal() {
  const [active, setActive] = useState("m-dashboard");
  const navigate = useCallback((id: string) => { setActive(id); window.scrollTo({ top: 0 }); }, []);
  const render = () => {
    switch (active) {
      case "m-dashboard": return <MerchantDashboard onNavigate={navigate} />;
      case "m-profile": return <MerchantProfilePage onNavigate={navigate} />;
      case "m-factories": return <MerchantFactoriesPage />;
      case "m-catalog": return <MerchantCatalogPage onNavigate={navigate} />;
      case "m-favorites": return <MerchantFavoritesPage />;
      case "m-rfq": return <MerchantRfqPage />;
      case "m-orders": return <MerchantOrdersPage />;
      case "m-invoices": return <MerchantInvoicesPage />;
      case "m-messages": return <MerchantMessagesPage />;
      case "m-analytics": return <MerchantAnalyticsPage />;
      case "m-employees": return <MerchantEmployeesPage />;
      case "m-settings": return <MerchantSettingsPage />;
      default: return <MerchantDashboard onNavigate={navigate} />;
    }
  };
  return <MerchantShell active={active} onNavigate={navigate}>{render()}</MerchantShell>;
}

function DropshipperPortal() {
  const [active, setActive] = useState("d-dashboard");
  const navigate = useCallback((id: string) => { setActive(id); window.scrollTo({ top: 0 }); }, []);
  const render = () => {
    switch (active) {
      case "d-dashboard": return <DropshipperDashboard onNavigate={navigate} />;
      case "d-profile": return <DropshipperProfilePage onNavigate={navigate} />;
      case "d-browse": return <DropshipperBrowsePage />;
      case "d-catalog": return <DropshipperCatalogPage />;
      case "d-imports": return <DropshipperImportPage />;
      case "d-orders": return <DropshipperOrdersPage />;
      case "d-customers": return <DropshipperCustomersPage />;
      case "d-earnings": return <DropshipperEarningsPage />;
      case "d-analytics": return <DropshipperAnalyticsPage />;
      case "d-employees": return <DropshipperEmployeesPage />;
      case "d-settings": return <DropshipperSettingsPage />;
      default: return <DropshipperDashboard onNavigate={navigate} />;
    }
  };
  return <DropshipperShell active={active} onNavigate={navigate}>{render()}</DropshipperShell>;
}

function CustomerPortal() {
  const [active, setActive] = useState("cu-dashboard");
  const navigate = useCallback((id: string) => { setActive(id); window.scrollTo({ top: 0 }); }, []);
  const render = () => {
    switch (active) {
      case "cu-dashboard": return <CustomerDashboard onNavigate={navigate} />;
      case "cu-profile": return <CustomerProfilePage onNavigate={navigate} />;
      case "cu-addresses": return <CustomerAddressesPage onNavigate={navigate} />;
      case "cu-wishlist": return <CustomerWishlistPage onNavigate={navigate} />;
      case "cu-cart": return <CustomerCartPage onNavigate={navigate} />;
      case "cu-checkout": return <CustomerCheckoutPage onNavigate={navigate} />;
      case "cu-orders": return <CustomerOrdersPage />;
      case "cu-invoices": return <CustomerInvoicesPage />;
      case "cu-returns": return <CustomerReturnsPage />;
      case "cu-reviews": return <CustomerReviewsPage />;
      case "cu-notifications": return <CustomerNotificationsPage />;
      case "cu-support": return <CustomerSupportPage />;
      case "cu-settings": return <CustomerSettingsPage />;
      default: return <CustomerDashboard onNavigate={navigate} />;
    }
  };
  return <CustomerShell active={active} onNavigate={navigate}>{render()}</CustomerShell>;
}

function MarketplacePortal() {
  const [active, setActive] = useState("mp-home");
  const [searchQuery, setSearchQuery] = useState("");
  const [productParams, setProductParams] = useState<Record<string, string> | undefined>(undefined);
  const navigate = useCallback((page: string, params?: Record<string, string>) => {
    setActive(page);
    if (params) setProductParams(params);
    window.scrollTo({ top: 0 });
  }, []);
  const render = () => {
    switch (active) {
      case "mp-home": return <MarketHomePage onNavigate={navigate} />;
      case "mp-landing": return <MarketLandingPage onNavigate={navigate} />;
      case "mp-catalog": return <MarketCatalogPage onNavigate={navigate} initialParams={productParams} />;
      case "mp-product": return <MarketProductDetailsPage productId={productParams?.id ?? ""} onNavigate={navigate} />;
      case "mp-compare": return <MarketComparePage onNavigate={navigate} />;
      case "mp-wishlist": return <MarketWishlistPage onNavigate={navigate} />;
      case "mp-factories": return <MarketFactoryDirectoryPage onNavigate={navigate} />;
      case "mp-factory": return <MarketFactoryProfilePage factoryId={productParams?.id ?? ""} onNavigate={navigate} />;
      case "mp-brands": return <MarketBrandsPage onNavigate={navigate} />;
      case "mp-categories": return <MarketCategoriesPage onNavigate={navigate} />;
      case "mp-signin": return <AuthScreen />;
      default: return <MarketHomePage onNavigate={navigate} />;
    }
  };
  return (
    <MarketplaceShell active={active} onNavigate={navigate} searchQuery={searchQuery} onSearch={setSearchQuery}>
      {render()}
    </MarketplaceShell>
  );
}

/* ── Auth routing ── */

function approvalGate(p: { approval_status?: string } | null) {
  if (!p) return null;
  if (p.approval_status === "pending") return <PendingApprovalScreen />;
  if (p.approval_status === "rejected") return <RejectedApprovalScreen />;
  if (p.approval_status === "suspended") return <PendingApprovalScreen />;
  return null;
}

function AuthedHome() {
  const { profile } = useAuth();
  const effectiveRole = profile?.account_type ?? profile?.role;

  if (effectiveRole === "admin" || effectiveRole === "super_admin") {
    return <AdminShell />;
  }
  if (effectiveRole === "factory") {
    return approvalGate(profile) ?? <FactoryPortal />;
  }
  if (effectiveRole === "merchant") {
    return approvalGate(profile) ?? <MerchantPortal />;
  }
  if (effectiveRole === "dropshipper") {
    return approvalGate(profile) ?? <DropshipperPortal />;
  }
  return <CustomerPortal />;
}

function Gate() {
  const { session, profile, loading } = useAuth();
  const isRecoveryFlow =
    typeof window !== "undefined" && window.location.hash.includes("type=recovery");

  if (loading && !isRecoveryFlow) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-secondary-50 gap-4">
        <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-primary-500 to-primary-700 flex items-center justify-center shadow-lg">
          <ShoppingBag className="w-6 h-6 text-white" />
        </div>
        <div className="w-6 h-6 border-2 border-primary-600 border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-secondary-400">Loading…</p>
      </div>
    );
  }

  if (!session || !profile || isRecoveryFlow) {
    return <MarketplacePortal />;
  }

  return <AuthedHome />;
}

export default function App() {
  return (
    <ToastProvider>
      <LanguageProvider>
        <AuthProvider>
          <CountryProvider>
            <Suspense fallback={<PortalLoader />}>
              <ErrorBoundary>
                <Gate />
              </ErrorBoundary>
            </Suspense>
          </CountryProvider>
        </AuthProvider>
      </LanguageProvider>
    </ToastProvider>
  );
}
