import * as React from 'react';
import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '@mobile/lib/theme';
import { AuthProvider } from '@mobile/auth/auth-context';
import { NativeBridge } from '@mobile/native/native-bridge';
import { AppShell } from '@mobile/components/app-shell';
import { LaunchIntro } from '@mobile/components/launch-intro';
import {
  RedirectIfAuthed,
  RequireAuth,
  RequireOnboarded,
} from '@mobile/components/auth-guard';
import { LoadingState } from '@mobile/components/ui-helpers';
import { LoginPage } from '@mobile/pages/login-page';
import { SignupPage } from '@mobile/pages/signup-page';
import { ForgotPasswordPage } from '@mobile/pages/forgot-password-page';

// Lazy-load feature screens to keep initial APK boot bundle small and fast
const OnboardingPage = React.lazy(() =>
  import('@mobile/pages/onboarding-page').then((m) => ({ default: m.OnboardingPage }))
);
const DashboardPage = React.lazy(() =>
  import('@mobile/pages/dashboard-page').then((m) => ({ default: m.DashboardPage }))
);
const DealsPage = React.lazy(() =>
  import('@mobile/pages/deals-page').then((m) => ({ default: m.DealsPage }))
);
const DealFormPage = React.lazy(() =>
  import('@mobile/pages/deal-form-page').then((m) => ({ default: m.DealFormPage }))
);
const DealDetailPage = React.lazy(() =>
  import('@mobile/pages/deal-detail-page').then((m) => ({ default: m.DealDetailPage }))
);
const BrandsPage = React.lazy(() =>
  import('@mobile/pages/brands-page').then((m) => ({ default: m.BrandsPage }))
);
const BrandDetailPage = React.lazy(() =>
  import('@mobile/pages/brand-detail-page').then((m) => ({ default: m.BrandDetailPage }))
);
const InvoicesPage = React.lazy(() =>
  import('@mobile/pages/invoices-page').then((m) => ({ default: m.InvoicesPage }))
);
const InvoiceFormPage = React.lazy(() =>
  import('@mobile/pages/invoice-form-page').then((m) => ({ default: m.InvoiceFormPage }))
);
const InvoiceDetailPage = React.lazy(() =>
  import('@mobile/pages/invoice-detail-page').then((m) => ({ default: m.InvoiceDetailPage }))
);
const SettingsPage = React.lazy(() =>
  import('@mobile/pages/settings-page').then((m) => ({ default: m.SettingsPage }))
);

function RouteSuspense({ children }: { children: React.ReactNode }) {
  return (
    <React.Suspense fallback={<LoadingState label="Loading screen…" />}>
      {children}
    </React.Suspense>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <LaunchIntro />
        <HashRouter>
          <NativeBridge />
          <Routes>
            {/* Public Auth Routes */}
            <Route element={<RedirectIfAuthed />}>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            </Route>

            {/* Authenticated Routes */}
            <Route element={<RequireAuth />}>
              <Route
                path="/onboarding"
                element={
                  <RouteSuspense>
                    <OnboardingPage />
                  </RouteSuspense>
                }
              />

              {/* Onboarded Creator App Shell */}
              <Route element={<RequireOnboarded />}>
                <Route element={<AppShell />}>
                  <Route
                    path="/dashboard"
                    element={
                      <RouteSuspense>
                        <DashboardPage />
                      </RouteSuspense>
                    }
                  />
                  <Route
                    path="/deals"
                    element={
                      <RouteSuspense>
                        <DealsPage />
                      </RouteSuspense>
                    }
                  />
                  <Route
                    path="/deals/new"
                    element={
                      <RouteSuspense>
                        <DealFormPage />
                      </RouteSuspense>
                    }
                  />
                  <Route
                    path="/deals/:id"
                    element={
                      <RouteSuspense>
                        <DealDetailPage />
                      </RouteSuspense>
                    }
                  />
                  <Route
                    path="/deals/:id/edit"
                    element={
                      <RouteSuspense>
                        <DealFormPage />
                      </RouteSuspense>
                    }
                  />
                  <Route
                    path="/brands"
                    element={
                      <RouteSuspense>
                        <BrandsPage />
                      </RouteSuspense>
                    }
                  />
                  <Route
                    path="/brands/:id"
                    element={
                      <RouteSuspense>
                        <BrandDetailPage />
                      </RouteSuspense>
                    }
                  />
                  <Route
                    path="/invoices"
                    element={
                      <RouteSuspense>
                        <InvoicesPage />
                      </RouteSuspense>
                    }
                  />
                  <Route
                    path="/invoices/new"
                    element={
                      <RouteSuspense>
                        <InvoiceFormPage />
                      </RouteSuspense>
                    }
                  />
                  <Route
                    path="/invoices/:id"
                    element={
                      <RouteSuspense>
                        <InvoiceDetailPage />
                      </RouteSuspense>
                    }
                  />
                  <Route
                    path="/settings"
                    element={
                      <RouteSuspense>
                        <SettingsPage />
                      </RouteSuspense>
                    }
                  />
                </Route>
              </Route>
            </Route>

            {/* Default fallback */}
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </HashRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
