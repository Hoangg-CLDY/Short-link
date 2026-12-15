import { useEffect } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { ToastProvider, useToast } from './components/Toast';
import { AuthProvider, useAuth } from './lib/auth';
import { I18nProvider, useI18n } from './lib/i18n';
import { ThemeProvider } from './lib/theme';
import PublicLayout from './layouts/PublicLayout';
import AuthLayout from './layouts/AuthLayout';
import AppLayout from './layouts/AppLayout';
import Landing from './pages/Landing';
import { Forgot, Login, Register } from './pages/auth/AuthPages';
import Overview from './pages/app/Overview';
import Links from './pages/app/Links';
import LinkDetail from './pages/app/LinkDetail';
import Workspaces from './pages/app/Workspaces';
import Admin from './pages/app/Admin';
import NotFound from './pages/NotFound';

/** Báo khi phiên đăng nhập hết hạn */
function SessionWatcher() {
  const { expired, clearExpired } = useAuth();
  const toast = useToast();
  const { t } = useI18n();
  useEffect(() => {
    if (expired) {
      toast.warning(t('auth.expired'), t('auth.expiredSub'));
      clearExpired();
    }
  }, [expired, clearExpired, toast, t]);
  return null;
}

/** Cuộn lên đầu khi đổi trang (trừ khi có #neo) */
function ScrollToTop() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (!hash) window.scrollTo(0, 0);
  }, [pathname, hash]);
  return null;
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ThemeProvider>
        <I18nProvider>
          <ToastProvider>
            <AuthProvider>
              <BrowserRouter>
                <SessionWatcher />
                <ScrollToTop />
                <Routes>
                  <Route element={<PublicLayout />}>
                    <Route index element={<Landing />} />
                  </Route>
                  <Route element={<AuthLayout />}>
                    <Route path="login" element={<Login />} />
                    <Route path="register" element={<Register />} />
                    <Route path="forgot" element={<Forgot />} />
                  </Route>
                  <Route path="app" element={<AppLayout />}>
                    <Route index element={<Overview />} />
                    <Route path="links" element={<Links />} />
                    <Route path="links/:code" element={<LinkDetail />} />
                    <Route path="workspaces" element={<Workspaces />} />
                    <Route path="admin" element={<Admin />} />
                  </Route>
                  <Route element={<PublicLayout />}>
                    <Route path="*" element={<NotFound />} />
                  </Route>
                </Routes>
              </BrowserRouter>
            </AuthProvider>
          </ToastProvider>
        </I18nProvider>
      </ThemeProvider>
    </MotionConfig>
  );
}
