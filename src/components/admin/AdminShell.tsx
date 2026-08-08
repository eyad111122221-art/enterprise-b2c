import { useState } from "react";
import { Menu } from "lucide-react";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";
import OverviewPage from "./pages/OverviewPage";
import CountriesPage from "./pages/CountriesPage";
import CurrenciesPage from "./pages/CurrenciesPage";
import LanguagesPage from "./pages/LanguagesPage";
import GeographyPage from "./pages/GeographyPage";
import TaxPage from "./pages/TaxPage";
import ShippingPage from "./pages/ShippingPage";
import PaymentsPage from "./pages/PaymentsPage";
import SubscriptionsPage from "./pages/SubscriptionsPage";
import CommissionsPage from "./pages/CommissionsPage";
import BusinessRulesPage from "./pages/BusinessRulesPage";
import ApprovalsPage from "./pages/ApprovalsPage";
import CategoriesPage from "./pages/CategoriesPage";
import BrandsPage from "./pages/BrandsPage";
import AttributesPage from "./pages/AttributesPage";
import UnitsPage from "./pages/UnitsPage";
import TagsPage from "./pages/TagsPage";
import UsersPage from "./pages/UsersPage";
import AuditLogsPage from "./pages/AuditLogsPage";
import SettingsPage from "./pages/SettingsPage";
import OrderMonitoringPage from "./pages/OrderMonitoringPage";
import NotificationsAdminPage from "./pages/NotificationsAdminPage";
import ActivityFeedPage from "./pages/ActivityFeedPage";
import FilesAdminPage from "./pages/FilesAdminPage";
import BackgroundJobsPage from "./pages/BackgroundJobsPage";
import ScheduledTasksPage from "./pages/ScheduledTasksPage";
import GlobalSettingsPage from "./pages/GlobalSettingsPage";
import FeatureFlagsPage from "./pages/FeatureFlagsPage";
import SystemHealthPage from "./pages/SystemHealthPage";
import ErrorLogsPage from "./pages/ErrorLogsPage";
import PerformancePage from "./pages/PerformancePage";
import SecurityEventsPage from "./pages/SecurityEventsPage";
import BackupsPage from "./pages/BackupsPage";
import EmailQueuePage from "./pages/EmailQueuePage";
import PaymentProvidersPage from "./pages/PaymentProvidersPage";
import ShippingCarriersPage from "./pages/ShippingCarriersPage";
import WebhooksPage from "./pages/WebhooksPage";
import ExchangeRatesPage from "./pages/ExchangeRatesPage";
import InvoiceDocumentsPage from "./pages/InvoiceDocumentsPage";
import TaxConfigPage from "./pages/TaxConfigPage";
import WalletsPage from "./pages/WalletsPage";
import AIDashboardPage from "./pages/AIDashboardPage";
import AIProvidersPage from "./pages/AIProvidersPage";
import AIPromptsPage from "./pages/AIPromptsPage";
import AIAnalyticsPage from "./pages/AIAnalyticsPage";
import AIConversationsPage from "./pages/AIConversationsPage";
import AIFeatureTogglesPage from "./pages/AIFeatureTogglesPage";
import CRMDashboardPage from "./pages/CRMDashboardPage";
import CRMLeadsPage from "./pages/CRMLeadsPage";
import CRMCompaniesPage from "./pages/CRMCompaniesPage";
import CRMPipelinePage from "./pages/CRMPipelinePage";
import CRMTasksPage from "./pages/CRMTasksPage";
import CRMTicketsPage from "./pages/CRMTicketsPage";
import CRMCustomerSuccessPage from "./pages/CRMCustomerSuccessPage";
import CRMAnalyticsPage from "./pages/CRMAnalyticsPage";
import ERPDashboardPage from "./pages/ERPDashboardPage";
import ERPInventoryPage from "./pages/ERPInventoryPage";
import ERPPurchasingPage from "./pages/ERPPurchasingPage";
import ERPManufacturingPage from "./pages/ERPManufacturingPage";
import ERPQualityControlPage from "./pages/ERPQualityControlPage";
import ERPReportsPage from "./pages/ERPReportsPage";
import MarketingDashboardPage from "./pages/MarketingDashboardPage";
import MarketingCampaignsPage from "./pages/MarketingCampaignsPage";
import MarketingEmailPage from "./pages/MarketingEmailPage";
import MarketingSegmentsPage from "./pages/MarketingSegmentsPage";
import MarketingCouponsPage from "./pages/MarketingCouponsPage";
import MarketingLoyaltyPage from "./pages/MarketingLoyaltyPage";
import MarketingReferralsPage from "./pages/MarketingReferralsPage";
import MarketingAutomationPage from "./pages/MarketingAutomationPage";
import MarketingAnalyticsPage from "./pages/MarketingAnalyticsPage";
import BIExecutiveDashboardPage from "./pages/BIExecutiveDashboardPage";
import BIReportsPage from "./pages/BIReportsPage";
import BIForecastingPage from "./pages/BIForecastingPage";
import BIAIInsightsPage from "./pages/BIAIInsightsPage";
import BIScorecardsPage from "./pages/BIScorecardsPage";
import BIAlertsPage from "./pages/BIAlertsPage";
import BIScheduledReportsPage from "./pages/BIScheduledReportsPage";
import DevPlatformDashboardPage from "./pages/DevPlatformDashboardPage";
import DevAPIKeysPage from "./pages/DevAPIKeysPage";
import DevOAuthAppsPage from "./pages/DevOAuthAppsPage";
import DevWebhooksPage from "./pages/DevWebhooksPage";
import DevAPILogsPage from "./pages/DevAPILogsPage";
import DevAPIDocsPage from "./pages/DevAPIDocsPage";
import DevRateLimitsPage from "./pages/DevRateLimitsPage";
import SuperAdminDashboardPage from "./pages/SuperAdminDashboardPage";
import ThemeStudioPage from "./pages/ThemeStudioPage";
import WebsiteSettingsPage from "./pages/WebsiteSettingsPage";
import HomepageBuilderPage from "./pages/HomepageBuilderPage";
import AdvertisementsPage from "./pages/AdvertisementsPage";
import FreeSubscriptionsPage from "./pages/SubscriptionsPage";
import BulkImportPage from "./pages/BulkImportPage";
import ShippingDashboardPage from "./pages/ShippingDashboardPage";
import ShippingProvidersPage from "./pages/ShippingProvidersPage";
import ShipmentsPage from "./pages/ShipmentsPage";
import ShippingTrackingPage from "./pages/ShippingTrackingPage";
import ShippingRatesPage from "./pages/ShippingRatesPage";
import PickupManagementPage from "./pages/PickupManagementPage";
import CodSettlementsPage from "./pages/CodSettlementsPage";
import ShippingReportsPage from "./pages/ShippingReportsPage";
import AIChatWidget from "@/components/ui/AIChatWidget";
import ProfilePage from "@/components/portal/ProfilePage";

export default function AdminShell() {
  const [section, setSection] = useState("overview");
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const navigate = (id: string) => {
    setSection(id);
    setMobileNavOpen(false);
    window.scrollTo({ top: 0 });
  };

  const renderSection = () => {
    switch (section) {
      case "overview": return <OverviewPage onNavigate={navigate} />;
      case "super-admin-dashboard": return <SuperAdminDashboardPage />;
      case "countries": return <CountriesPage />;
      case "currencies": return <CurrenciesPage />;
      case "languages": return <LanguagesPage />;
      case "geography": return <GeographyPage />;
      case "tax": return <TaxPage />;
      case "shipping": return <ShippingPage />;
      case "payments": return <PaymentsPage />;
      case "subscriptions": return <SubscriptionsPage />;
      case "commissions": return <CommissionsPage />;
      case "business-rules": return <BusinessRulesPage />;
      case "approvals": return <ApprovalsPage />;
      case "categories": return <CategoriesPage />;
      case "brands": return <BrandsPage />;
      case "attributes": return <AttributesPage />;
      case "units": return <UnitsPage />;
      case "product-tags": return <TagsPage />;
      case "users": return <UsersPage />;
      case "audit-logs": return <AuditLogsPage />;
      case "order-monitoring": return <OrderMonitoringPage />;
      case "admin-notifications": return <NotificationsAdminPage />;
      case "activity-feed": return <ActivityFeedPage />;
      case "files": return <FilesAdminPage />;
      case "background-jobs": return <BackgroundJobsPage />;
      case "scheduled-tasks": return <ScheduledTasksPage />;
      case "global-settings": return <GlobalSettingsPage />;
      case "feature-flags": return <FeatureFlagsPage />;
      case "system-health": return <SystemHealthPage />;
      case "error-logs": return <ErrorLogsPage />;
      case "performance": return <PerformancePage />;
      case "security-events": return <SecurityEventsPage />;
      case "backups": return <BackupsPage />;
      case "email-queue": return <EmailQueuePage />;
      case "payment-providers": return <PaymentProvidersPage />;
      case "shipping-carriers": return <ShippingCarriersPage />;
      case "webhooks": return <WebhooksPage />;
      case "exchange-rates": return <ExchangeRatesPage />;
      case "invoice-documents": return <InvoiceDocumentsPage />;
      case "tax-config": return <TaxConfigPage />;
      case "wallets": return <WalletsPage />;
      case "ai-dashboard": return <AIDashboardPage />;
      case "ai-providers": return <AIProvidersPage />;
      case "ai-prompts": return <AIPromptsPage />;
      case "ai-analytics": return <AIAnalyticsPage />;
      case "ai-conversations": return <AIConversationsPage />;
      case "ai-toggles": return <AIFeatureTogglesPage />;
      case "crm-dashboard": return <CRMDashboardPage />;
      case "crm-leads": return <CRMLeadsPage />;
      case "crm-companies": return <CRMCompaniesPage />;
      case "crm-pipeline": return <CRMPipelinePage />;
      case "crm-tasks": return <CRMTasksPage />;
      case "crm-tickets": return <CRMTicketsPage />;
      case "crm-success": return <CRMCustomerSuccessPage />;
      case "crm-analytics": return <CRMAnalyticsPage />;
      case "erp-dashboard": return <ERPDashboardPage />;
      case "erp-inventory": return <ERPInventoryPage />;
      case "erp-purchasing": return <ERPPurchasingPage />;
      case "erp-manufacturing": return <ERPManufacturingPage />;
      case "erp-quality": return <ERPQualityControlPage />;
      case "erp-reports": return <ERPReportsPage />;
      case "marketing-dashboard": return <MarketingDashboardPage />;
      case "marketing-campaigns": return <MarketingCampaignsPage />;
      case "marketing-email": return <MarketingEmailPage />;
      case "marketing-segments": return <MarketingSegmentsPage />;
      case "marketing-coupons": return <MarketingCouponsPage />;
      case "marketing-loyalty": return <MarketingLoyaltyPage />;
      case "marketing-referrals": return <MarketingReferralsPage />;
      case "marketing-automation": return <MarketingAutomationPage />;
      case "marketing-analytics": return <MarketingAnalyticsPage />;
      case "bi-executive": return <BIExecutiveDashboardPage />;
      case "bi-reports": return <BIReportsPage />;
      case "bi-forecasting": return <BIForecastingPage />;
      case "bi-insights": return <BIAIInsightsPage />;
      case "bi-scorecards": return <BIScorecardsPage />;
      case "bi-alerts": return <BIAlertsPage />;
      case "bi-scheduled-reports": return <BIScheduledReportsPage />;
      case "dev-dashboard": return <DevPlatformDashboardPage />;
      case "dev-api-keys": return <DevAPIKeysPage />;
      case "dev-oauth": return <DevOAuthAppsPage />;
      case "dev-webhooks": return <DevWebhooksPage />;
      case "dev-logs": return <DevAPILogsPage />;
      case "dev-docs": return <DevAPIDocsPage />;
      case "dev-rate-limits": return <DevRateLimitsPage />;
      case "theme-studio": return <ThemeStudioPage />;
      case "website-settings": return <WebsiteSettingsPage />;
      case "homepage-builder": return <HomepageBuilderPage />;
      case "advertisements": return <AdvertisementsPage />;
      case "free-subscriptions": return <FreeSubscriptionsPage />;
      case "bulk-import": return <BulkImportPage />;
      case "shipping-dashboard": return <ShippingDashboardPage />;
      case "shipping-providers": return <ShippingProvidersPage />;
      case "shipments": return <ShipmentsPage />;
      case "shipping-tracking": return <ShippingTrackingPage />;
      case "shipping-rates": return <ShippingRatesPage />;
      case "pickup-management": return <PickupManagementPage />;
      case "cod-settlements": return <CodSettlementsPage />;
      case "shipping-reports": return <ShippingReportsPage />;
      case "settings": return <SettingsPage />;
      case "profile": return <ProfilePage />;
      default: return <OverviewPage onNavigate={navigate} />;
    }
  };

  return (
    <div className="min-h-screen flex bg-secondary-50">
      <Sidebar
        active={section}
        onNavigate={navigate}
        mobileOpen={mobileNavOpen}
        onCloseMobile={() => setMobileNavOpen(false)}
      />
      <div className="flex-1 min-w-0 flex flex-col">
        <Topbar onNavigate={navigate} />
        <button
          onClick={() => setMobileNavOpen(true)}
          className="fixed bottom-5 right-5 z-20 w-12 h-12 rounded-xl bg-primary-600 text-white shadow-elev flex items-center justify-center lg:hidden"
          aria-label="Open menu"
        >
          <Menu className="w-5 h-5" />
        </button>
        <main className="flex-1 p-4 lg:p-7 max-w-[1600px] w-full mx-auto">
          <div key={section} className="animate-fade-in">{renderSection()}</div>
        </main>
        <AIChatWidget feature="admin_assistant" title="Admin AI Assistant" />
      </div>
    </div>
  );
}
