import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell';
import { AuthProvider, useAuth } from './context/AuthContext';
import { isAdminUser } from './services/exchangeService';
import { AuthPage } from './pages/AuthPage';
import { DrawPoolPage } from './pages/DrawPoolPage';
import { MyGiftPage } from './pages/MyGiftPage';
import { RevealCardPage } from './pages/RevealCardPage';

function ProtectedShell({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-light-surface text-light-on-surface-variant font-body text-body-lg">
        Loading Secret Santa...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  return <AppShell>{children}</AppShell>;
}

function PublicAuthRoute() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-light-surface text-light-on-surface-variant font-body text-body-lg">
        Loading Secret Santa...
      </div>
    );
  }
  if (user) {
    return <Navigate to={isAdminUser(user) ? '/draw-pool' : '/my-gift'} replace />;
  }
  return <AuthPage />;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/auth" element={<PublicAuthRoute />} />
          <Route
            path="/my-gift"
            element={
              <ProtectedShell>
                <MyGiftPage />
              </ProtectedShell>
            }
          />
          <Route
            path="/draw-pool"
            element={
              <ProtectedShell>
                <DrawPoolPage />
              </ProtectedShell>
            }
          />
          <Route
            path="/reveal"
            element={
              <ProtectedShell>
                <RevealCardPage />
              </ProtectedShell>
            }
          />
          <Route path="*" element={<Navigate to="/auth" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
