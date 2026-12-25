import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { ToastProvider } from '@/contexts/ToastContext';
import { AuthProvider } from '@/contexts/AuthContext';
import { DataProvider } from '@/contexts/DataContext';
import { ProtectedRoute } from '@/routes/ProtectedRoute';
import { AppLayout } from '@/layouts/AppLayout';
import { LoginPage } from '@/pages/LoginPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { LeadsPage } from '@/pages/LeadsPage';
import { PipelinePage } from '@/pages/PipelinePage';
import { LeadDetailsPage } from '@/pages/LeadDetailsPage';
import { TargetsPage } from '@/pages/TargetsPage';
import { MeetingsPage } from '@/pages/MeetingsPage';
import { StaleLeadsPage } from '@/pages/StaleLeadsPage';
import { ReportsPage } from '@/pages/ReportsPage';
import { AgentsPage } from '@/pages/AgentsPage';
import { DOsPage } from '@/pages/DOsPage';
import { MasterDataPage } from '@/pages/MasterDataPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { NotFoundPage, UnauthorizedPage } from '@/pages/SystemPages';

export function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <DataProvider>
          <BrowserRouter>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/unauthorized" element={<UnauthorizedPage />} />

              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <AppLayout />
                  </ProtectedRoute>
                }
              >
                <Route index element={<DashboardPage />} />
                <Route path="leads" element={<LeadsPage />} />
                <Route path="leads/:id" element={<LeadDetailsPage />} />
                <Route path="pipeline" element={<PipelinePage />} />
                <Route path="targets" element={<TargetsPage />} />
                <Route path="meetings" element={<MeetingsPage />} />
                <Route path="stale-leads" element={<StaleLeadsPage />} />

                <Route
                  path="reports"
                  element={
                    <ProtectedRoute allowedRoles={['master_admin', 'do']}>
                      <ReportsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="agents"
                  element={
                    <ProtectedRoute allowedRoles={['master_admin', 'do']}>
                      <AgentsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="dos"
                  element={
                    <ProtectedRoute allowedRoles={['master_admin']}>
                      <DOsPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="master-data"
                  element={
                    <ProtectedRoute allowedRoles={['master_admin']}>
                      <MasterDataPage />
                    </ProtectedRoute>
                  }
                />
                <Route
                  path="settings"
                  element={
                    <ProtectedRoute allowedRoles={['master_admin']}>
                      <SettingsPage />
                    </ProtectedRoute>
                  }
                />
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </BrowserRouter>
        </DataProvider>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
