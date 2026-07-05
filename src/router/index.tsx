import React, { Suspense } from 'react';
import { createBrowserRouter, RouterProvider, Navigate } from 'react-router-dom';
import { CircularProgress, Box } from '@mui/material';
import { useAuthStore } from '../store/authStore';
import PermissionGuard from '../components/PermissionGuard';
import MainLayout from '../layouts/MainLayout';
import LoginPage from '../pages/auth/LoginPage';
import { PrivacyPage, TermsPage, SupportPage, ApiDocsPage } from '../pages/legal/LegalPages';

const DashboardPage = React.lazy(() => import('../pages/dashboard/DashboardPage'));
const WorksheetsPage = React.lazy(() => import('../pages/worksheets/WorksheetsPage'));
const WorksheetExecutionPage = React.lazy(() => import('../pages/worksheets/WorksheetExecutionPage'));
const WorksheetReviewPage = React.lazy(() => import('../pages/worksheets/WorksheetReviewPage'));
const WorksheetTemplatesPage = React.lazy(() => import('../pages/worksheets/WorksheetTemplatesPage'));
const WorksheetParserPreviewPage = React.lazy(() => import('../pages/worksheets/WorksheetParserPreviewPage'));
const WorksheetAiComparePage = React.lazy(() => import('../pages/worksheets/WorksheetAiComparePage'));
const CoaListPage = React.lazy(() => import('../pages/coa/CoaListPage'));
const CoaDetailPage = React.lazy(() => import('../pages/coa/CoaDetailPage'));
const CoaPreviewPage = React.lazy(() => import('../pages/coa/CoaPreviewPage'));
const CoaTemplatesPage = React.lazy(() => import('../pages/coa/CoaTemplatesPage'));
const DocumentsPage = React.lazy(() => import('../pages/documents/DocumentsPage'));
const DocumentDetailPage = React.lazy(() => import('../pages/documents/DocumentDetailPage'));
const DocumentExecutionPage = React.lazy(() => import('../pages/documents/DocumentExecutionPage'));
const SamplesPage = React.lazy(() => import('../pages/samples/SamplesPage'));
const SampleRegisterPage = React.lazy(() => import('../pages/samples/SampleRegisterPage'));
const SampleDetailPage = React.lazy(() => import('../pages/samples/SampleDetailPage'));
const SampleLifecyclePage = React.lazy(() => import('../pages/samples/SampleLifecyclePage'));
const ChemicalsPage = React.lazy(() => import('../pages/chemicals/ChemicalsPage'));
const ChemicalDetailPage = React.lazy(() => import('../pages/chemicals/ChemicalDetailPage'));
const ChemicalRequestsPage = React.lazy(() => import('../pages/chemicals/ChemicalRequestsPage'));
const ChemicalRequestDetailPage = React.lazy(() => import('../pages/chemicals/ChemicalRequestDetailPage'));
const ChemicalDistributionPage = React.lazy(() => import('../pages/chemicals/ChemicalDistributionPage'));
const ChemicalDistributionDetailPage = React.lazy(() => import('../pages/chemicals/ChemicalDistributionDetailPage'));
const ChemicalStockPage = React.lazy(() => import('../pages/chemicals/ChemicalStockPage'));
const InstrumentsPage = React.lazy(() => import('../pages/instruments/InstrumentsPage'));
const CalibrationsPage = React.lazy(() => import('../pages/instruments/CalibrationsPage'));
const InstrumentReservationPage = React.lazy(() => import('../pages/instruments/InstrumentReservationPage'));
const InstrumentCategoriesPage = React.lazy(() => import('../pages/instruments/InstrumentCategoriesPage'));
const ManufacturersPage = React.lazy(() => import('../pages/instruments/ManufacturersPage'));
const InstrumentLifecyclePage = React.lazy(() => import('../pages/instruments/InstrumentLifecyclePage'));
const InstrumentManagementPage = React.lazy(() => import('../pages/instruments/InstrumentManagementPage'));
const InstrumentLifecycleDetailPage = React.lazy(() => import('../pages/instruments/InstrumentLifecycleDetailPage'));
const InstrumentOnboardingPage = React.lazy(() => import('../pages/instruments/InstrumentOnboardingPage'));
const InstrumentOnboardingTemplatesPage = React.lazy(() => import('../pages/instruments/InstrumentOnboardingTemplatesPage'));
const InstrumentTypesPage = React.lazy(() => import('../pages/instruments/InstrumentTypesPage'));
const DeviationsPage = React.lazy(() => import('../pages/qa/DeviationsPage'));
const OOSPage = React.lazy(() => import('../pages/qa/OOSPage'));
const CapaPage = React.lazy(() => import('../pages/qa/CapaPage'));
const EmployeesPage = React.lazy(() => import('../pages/employees/EmployeesPage'));
const TrainingPage = React.lazy(() => import('../pages/employees/TrainingPage'));
const UsersPage = React.lazy(() => import('../pages/admin/UsersPage'));
const RolesPage = React.lazy(() => import('../pages/admin/RolesPage'));
const PermissionsPage = React.lazy(() => import('../pages/admin/PermissionsPage'));
const CategoriesPage = React.lazy(() => import('../pages/admin/CategoriesPage'));
const GradesPage = React.lazy(() => import('../pages/admin/GradesPage'));
const ELNPage = React.lazy(() => import('../pages/eln/ELNPage'));
const ContainersPage = React.lazy(() => import('../pages/inventory/ContainersPage'));
const StoragePage = React.lazy(() => import('../pages/inventory/StoragePage'));
const InventoryLockPage = React.lazy(() => import('../pages/inventory/InventoryLockPage'));
const ContainerDetailPage = React.lazy(() => import('../pages/inventory/ContainerDetailPage'));
const OrderRequestsPage = React.lazy(() => import('../pages/procurement/OrderRequestsPage'));
const SuppliersPage = React.lazy(() => import('../pages/procurement/SuppliersPage'));
const ProductsPage = React.lazy(() => import('../pages/products/ProductsPage'));
const ProductDetailPage = React.lazy(() => import('../pages/products/ProductDetailPage'));
const SpecificationParserPreviewPage = React.lazy(() => import('../pages/products/SpecificationParserPreviewPage'));
const TasksPage = React.lazy(() => import('../pages/tasks/TasksPage'));
const AnalyticsDashboardPage = React.lazy(() => import('../pages/analytics/AnalyticsDashboardPage'));
const AnalyticsPage = React.lazy(() => import('../pages/analytics/AnalyticsPage'));
const AIPage = React.lazy(() => import('../pages/analytics/AIPage'));
const AuditPage = React.lazy(() => import('../pages/audit/AuditPage'));
const StabilityStudiesPage = React.lazy(() => import('../pages/stability/StabilityStudiesPage'));
const ProfilePage = React.lazy(() => import('../pages/profile/ProfilePage'));
const SettingsPage = React.lazy(() => import('../pages/profile/SettingsPage'));
const NotFoundPage = React.lazy(() => import('../pages/NotFoundPage'));
const UnauthorizedPage = React.lazy(() => import('../pages/UnauthorizedPage'));

function PageLoader() {
  return (
    <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
      <CircularProgress />
    </Box>
  );
}

function RequireAuth({ children }: { children: React.ReactNode }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function Lazy({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<PageLoader />}>{children}</Suspense>;
}

function Guard({ permission, children }: { permission: string; children: React.ReactNode }) {
  return (
    <PermissionGuard permission={permission}>
      <Lazy>{children}</Lazy>
    </PermissionGuard>
  );
}

const router = createBrowserRouter([
  { path: '/login', element: <LoginPage /> },
  { path: '/unauthorized', element: <Lazy><UnauthorizedPage /></Lazy> },
  { path: '/legal/privacy', element: <PrivacyPage /> },
  { path: '/legal/terms', element: <TermsPage /> },
  { path: '/legal/support', element: <SupportPage /> },
  { path: '/legal/api-docs', element: <ApiDocsPage /> },
  {
    path: '/',
    element: <RequireAuth><MainLayout /></RequireAuth>,
    children: [
      { index: true, element: <Navigate to="/dashboard" replace /> },
      { path: 'dashboard', element: <Lazy><DashboardPage /></Lazy> },
      { path: 'tasks', element: <Lazy><TasksPage /></Lazy> },
      { path: 'profile', element: <Lazy><ProfilePage /></Lazy> },
      { path: 'settings', element: <Lazy><SettingsPage /></Lazy> },

      { path: 'worksheets', element: <Guard permission="WORKSHEET_VIEW"><WorksheetsPage /></Guard> },
      { path: 'worksheets/templates', element: <Guard permission="WORKSHEET_VIEW"><WorksheetTemplatesPage /></Guard> },
      { path: 'worksheets/templates/:id/parser-preview', element: <Guard permission="WORKSHEET_VIEW"><WorksheetParserPreviewPage /></Guard> },
      { path: 'worksheets/templates/:templateId/ai-compare', element: <Guard permission="WORKSHEET_VIEW"><WorksheetAiComparePage /></Guard> },
      { path: 'worksheets/templates/:id', element: <Guard permission="WORKSHEET_VIEW"><WorksheetTemplatesPage /></Guard> },
      { path: 'worksheets/:id/execute', element: <Guard permission="WORKSHEET_VIEW"><WorksheetExecutionPage /></Guard> },
      { path: 'worksheets/:id/review', element: <Guard permission="WORKSHEET_VIEW"><WorksheetReviewPage /></Guard> },
      { path: 'worksheets/:id', element: <Guard permission="WORKSHEET_VIEW"><WorksheetExecutionPage /></Guard> },

      { path: 'documents', element: <Guard permission="DOCUMENT_VIEW"><DocumentsPage /></Guard> },
      { path: 'documents/:id', element: <Guard permission="DOCUMENT_VIEW"><DocumentDetailPage /></Guard> },
      { path: 'documents/:docId/executions/:execId', element: <Guard permission="DOCUMENT_VIEW"><DocumentExecutionPage /></Guard> },

      { path: 'eln', element: <Guard permission="ELN_VIEW"><ELNPage /></Guard> },

      { path: 'samples', element: <Guard permission="SAMPLE_VIEW"><SamplesPage /></Guard> },
      { path: 'samples/register', element: <Guard permission="SAMPLE_VIEW"><SampleRegisterPage /></Guard> },
      { path: 'samples/:id', element: <Guard permission="SAMPLE_VIEW"><SampleDetailPage /></Guard> },
      { path: 'samples/lifecycle', element: <Guard permission="SAMPLE_VIEW"><SampleLifecyclePage /></Guard> },

      { path: 'chemicals', element: <Guard permission="CHEMICAL_VIEW"><ChemicalsPage /></Guard> },
      { path: 'chemicals/:id', element: <Guard permission="CHEMICAL_VIEW"><ChemicalDetailPage /></Guard> },
      { path: 'chemicals/requests', element: <Guard permission="CHEMICAL_VIEW"><ChemicalRequestsPage /></Guard> },
      { path: 'chemicals/requests/:id', element: <Guard permission="CHEMICAL_VIEW"><ChemicalRequestDetailPage /></Guard> },
      { path: 'chemicals/distribution', element: <Guard permission="CHEMICAL_VIEW"><ChemicalDistributionPage /></Guard> },
      { path: 'chemicals/distribution/:id', element: <Guard permission="CHEMICAL_VIEW"><ChemicalDistributionDetailPage /></Guard> },
      { path: 'chemicals/stock', element: <Guard permission="CHEMICAL_VIEW"><ChemicalStockPage /></Guard> },
      { path: 'containers', element: <Guard permission="CONTAINER_VIEW"><ContainersPage /></Guard> },
      { path: 'inventory/containers/:id', element: <Guard permission="CONTAINER_VIEW"><ContainerDetailPage /></Guard> },
      { path: 'inventory/locks', element: <Guard permission="CHEMICAL_VIEW"><InventoryLockPage /></Guard> },
      { path: 'storage', element: <Guard permission="STORAGE_VIEW"><StoragePage /></Guard> },

      { path: 'manufacturers', element: <Guard permission="INSTRUMENT_VIEW"><ManufacturersPage /></Guard> },
      {
        path: 'instruments',
        children: [
          { index: true, element: <Guard permission="INSTRUMENT_VIEW"><InstrumentsPage /></Guard> },
          { path: 'lifecycle', element: <Guard permission="INSTRUMENT_VIEW"><InstrumentLifecyclePage /></Guard> },
          { path: 'active', element: <Guard permission="INSTRUMENT_VIEW"><InstrumentManagementPage /></Guard> },
          { path: 'categories', element: <Guard permission="INSTRUMENT_VIEW"><InstrumentCategoriesPage /></Guard> },
          { path: 'types', element: <Guard permission="INSTRUMENT_VIEW"><InstrumentTypesPage /></Guard> },
          { path: 'reservations', element: <Guard permission="INSTRUMENT_VIEW"><InstrumentReservationPage /></Guard> },
          { path: ':id/lifecycle', element: <Guard permission="INSTRUMENT_VIEW"><InstrumentLifecycleDetailPage /></Guard> },
          { path: 'onboarding', element: <Guard permission="INSTRUMENT_VIEW"><InstrumentOnboardingPage /></Guard> },
          { path: 'onboarding/templates', element: <Guard permission="INSTRUMENT_VIEW"><InstrumentOnboardingTemplatesPage /></Guard> },
        ],
      },
      { path: 'calibrations', element: <Guard permission="CALIBRATION_VIEW"><CalibrationsPage /></Guard> },

      { path: 'qa/deviations', element: <Guard permission="DEVIATION_VIEW"><DeviationsPage /></Guard> },
      { path: 'qa/oos', element: <Guard permission="OOS_VIEW"><OOSPage /></Guard> },
      { path: 'qa/capa', element: <Guard permission="CAPA_VIEW"><CapaPage /></Guard> },
      { path: 'qa/coa', element: <Navigate to="/coa" replace /> },

      { path: 'coa', element: <Guard permission="COA_VIEW"><CoaListPage /></Guard> },
      { path: 'coa/templates', element: <Guard permission="COA_TEMPLATE_MANAGE"><CoaTemplatesPage /></Guard> },
      { path: 'coa/:id', element: <Guard permission="COA_VIEW"><CoaDetailPage /></Guard> },
      { path: 'coa/:id/preview', element: <Guard permission="COA_VIEW"><CoaPreviewPage /></Guard> },

      { path: 'stability', element: <Guard permission="STABILITY_VIEW"><StabilityStudiesPage /></Guard> },

      { path: 'employees', element: <Guard permission="EMPLOYEE_VIEW"><EmployeesPage /></Guard> },
      { path: 'training', element: <Guard permission="TRAINING_VIEW"><TrainingPage /></Guard> },

      { path: 'orders', element: <Guard permission="ORDER_VIEW"><OrderRequestsPage /></Guard> },
      { path: 'suppliers', element: <Guard permission="SUPPLIER_VIEW"><SuppliersPage /></Guard> },

      { path: 'products', element: <Guard permission="PRODUCT_VIEW"><ProductsPage /></Guard> },
      { path: 'products/:id', element: <Guard permission="PRODUCT_VIEW"><ProductDetailPage /></Guard> },
      { path: 'products/:productId/specifications/:specId/parser-preview', element: <Guard permission="PRODUCT_VIEW"><SpecificationParserPreviewPage /></Guard> },

      { path: 'analytics', element: <Guard permission="ANALYTICS_VIEW"><AnalyticsDashboardPage /></Guard> },
      { path: 'analytics/legacy', element: <Guard permission="ANALYTICS_VIEW"><AnalyticsPage /></Guard> },
      { path: 'ai', element: <Guard permission="ANALYTICS_VIEW"><AIPage /></Guard> },

      { path: 'audit', element: <Guard permission="AUDIT_VIEW"><AuditPage /></Guard> },

      { path: 'admin/users', element: <Guard permission="USER_VIEW"><UsersPage /></Guard> },
      { path: 'admin/roles', element: <Guard permission="ROLE_VIEW"><RolesPage /></Guard> },
      { path: 'admin/permissions', element: <Guard permission="PERMISSION_VIEW"><PermissionsPage /></Guard> },
      { path: 'admin/categories', element: <Guard permission="USER_VIEW"><CategoriesPage /></Guard> },
      { path: 'admin/grades', element: <Guard permission="USER_VIEW"><GradesPage /></Guard> },

      { path: 'users', element: <Navigate to="/admin/users" replace /> },
      { path: '*', element: <Lazy><NotFoundPage /></Lazy> },
    ],
  },
]);

export default function AppRouter() {
  return <RouterProvider router={router} />;
}
