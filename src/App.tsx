import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { AuthModal } from './components/AuthModal';
import { CookieNotice } from './components/CookieNotice';
import { Header } from './components/Header';
import { LogoMark } from './components/Logo';
import { Toast } from './components/Toast';
import {
  AppProvider,
  useAppData,
  useAppPreferences,
  useAppReady,
  useAppStorage,
} from './context/AppContext';
import type { Translator } from './i18n';
import { cn } from './lib/utils';

// Route-level code splitting keeps the heavy learning views (React Flow, KaTeX,
// content packs) out of the initial bundle for Dashboard/Explore/Library.
const Dashboard = lazy(() =>
  import('./pages/Dashboard').then((module) => ({ default: module.Dashboard })),
);
const Explore = lazy(() =>
  import('./pages/Explore').then((module) => ({ default: module.Explore })),
);
const Library = lazy(() =>
  import('./pages/Library').then((module) => ({ default: module.Library })),
);
const Learn = lazy(() => import('./pages/Learn').then((module) => ({ default: module.Learn })));
const Community = lazy(() =>
  import('./pages/Community').then((module) => ({ default: module.Community })),
);
const CommunityPath = lazy(() =>
  import('./pages/Community').then((module) => ({ default: module.CommunityPath })),
);
const Pricing = lazy(() => import('./pages/Pricing').then((module) => ({ default: module.Pricing })));
const Billing = lazy(() => import('./pages/Billing').then((module) => ({ default: module.Billing })));
const Profile = lazy(() => import('./pages/Profile').then((module) => ({ default: module.Profile })));
const Progress = lazy(() => import('./pages/Progress').then((module) => ({ default: module.Progress })));
const PrivacyPolicy = lazy(() =>
  import('./pages/Legal').then((module) => ({ default: module.PrivacyPolicy })),
);
const CookiePolicy = lazy(() =>
  import('./pages/Legal').then((module) => ({ default: module.CookiePolicy })),
);
const TermsOfService = lazy(() =>
  import('./pages/Legal').then((module) => ({ default: module.TermsOfService })),
);
const VerifyEmailPage = lazy(() =>
  import('./pages/AccountAction').then((module) => ({ default: module.VerifyEmailPage })),
);
const ResetPasswordPage = lazy(() =>
  import('./pages/AccountAction').then((module) => ({ default: module.ResetPasswordPage })),
);

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    // Bypass CSS smooth scrolling when moving between pages.
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

function NotFound() {
  const { t } = useAppPreferences();
  return (
    <div className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-4 text-center">
      <p className="font-display text-6xl font-bold tracking-tight text-brand-300/80">404</p>
      <h1 className="mt-3 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
        {t("This trail doesn't exist")}
      </h1>
      <p className="mt-2 text-sm leading-6 text-slate-400">
        {t('The page you are looking for may have moved. Head back and pick a goal to learn instead.')}
      </p>
      <Link
        to="/"
        className="btn-primary focus-ring mt-6 inline-flex h-11 items-center justify-center rounded-xl px-5 text-sm font-semibold text-white"
      >
        {t('Back to dashboard')}
      </Link>
    </div>
  );
}

function BootScreen({ t }: { t: Translator }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4">
      <div className="animate-float">
        <LogoMark className="h-12 w-12 rounded-2xl" />
      </div>
      <p className="text-sm text-slate-400">{t('Preparing your learning space...')}</p>
    </div>
  );
}

function RouteFallback({ t }: { t: Translator }) {
  return (
    <div
      className="flex min-h-[60vh] flex-col items-center justify-center gap-3"
      role="status"
      aria-live="polite"
    >
      <div className="animate-float">
        <LogoMark className="h-10 w-10 rounded-xl" />
      </div>
      <p className="text-xs text-slate-500">{t('Preparing your learning space...')}</p>
    </div>
  );
}

function Footer() {
  const { language, t } = useAppPreferences();
  const { user } = useAppData();
  const { saveStatus, storageError } = useAppStorage();
  const savedLabel = user ? t('Saved to your account') : t('Saved to this browser');
  const statusLabel = storageError ?? (saveStatus === 'saving' ? t('Saving…') : savedLabel);
  const buildLabel = new Date(__APP_BUILD_TIME__).toLocaleString(
    language === 'zh' ? 'zh-CN' : 'en-US',
    { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' },
  );
  return (
    <footer className="mt-auto border-t border-[var(--line-subtle)]">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-2.5 px-4 py-7 text-xs leading-5 text-slate-500 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p>{t('Skilltrail — turn any goal into a learning path.')}</p>
          <nav aria-label={t('Legal')} className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <Link to="/privacy" className="transition hover:text-slate-200">
              {t('Privacy Policy')}
            </Link>
            <Link to="/cookies" className="transition hover:text-slate-200">
              {t('Cookie Policy')}
            </Link>
            <Link to="/terms" className="transition hover:text-slate-200">
              {t('Terms of Service')}
            </Link>
          </nav>
        </div>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span>
            {t('Built with React + Tailwind CSS. Progress syncs to your account when signed in.')}
          </span>
          <span
            title={t('Built {time}', { time: buildLabel })}
            className="rounded-md border border-[var(--line-subtle)] bg-[var(--surface-faint)] px-2 py-0.5 font-mono text-[10px] text-slate-500"
          >
            {t('Version {version}', { version: __APP_VERSION__ })}
          </span>
          <span
            role="status"
            aria-live="polite"
            className={cn(
              'inline-flex items-center gap-1.5',
              storageError ? 'text-rose-300' : 'text-slate-500',
            )}
          >
            <span
              aria-hidden="true"
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                storageError
                  ? 'bg-rose-400'
                  : saveStatus === 'saving'
                    ? 'bg-amber-300'
                    : 'bg-emerald-400/70',
              )}
            />
            {statusLabel}
          </span>
        </p>
      </div>
    </footer>
  );
}

function AppShell() {
  const ready = useAppReady();
  const { t } = useAppPreferences();

  if (!ready) return <BootScreen t={t} />;

  return (
    <>
      <Header />
      <main className="min-h-[calc(100vh-4rem)]">
        <Suspense fallback={<RouteFallback t={t} />}>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/explore" element={<Explore />} />
            <Route path="/community" element={<Community />} />
            <Route path="/community/:id" element={<CommunityPath />} />
            <Route path="/library" element={<Library />} />
            <Route path="/pricing" element={<Pricing />} />
            <Route path="/billing" element={<Billing />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/progress" element={<Progress />} />
            <Route path="/privacy" element={<PrivacyPolicy />} />
            <Route path="/cookies" element={<CookiePolicy />} />
            <Route path="/terms" element={<TermsOfService />} />
            <Route
              path="/verify-email"
              element={
                <Suspense fallback={<RouteFallback t={t} />}>
                  <VerifyEmailPage />
                </Suspense>
              }
            />
            <Route
              path="/reset-password"
              element={
                <Suspense fallback={<RouteFallback t={t} />}>
                  <ResetPasswordPage />
                </Suspense>
              }
            />
            <Route path="/learn/:id" element={<Learn />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      <CookieNotice />
      <Footer />
      <AuthModal />
      <Toast />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppProvider>
        <div className="app-backdrop" aria-hidden="true" />
        <div className="relative z-10 flex min-h-screen flex-col">
          <ScrollToTop />
          <AppShell />
        </div>
      </AppProvider>
    </BrowserRouter>
  );
}
