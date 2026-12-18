import { useEffect } from 'react';
import { BrowserRouter, Link, Route, Routes, useLocation } from 'react-router-dom';
import { AuthModal } from './components/AuthModal';
import { Header } from './components/Header';
import { LogoMark } from './components/Logo';
import { Toast } from './components/Toast';
import { AppProvider, useApp } from './context/AppContext';
import type { Translator } from './i18n';
import { Dashboard } from './pages/Dashboard';
import { Explore } from './pages/Explore';
import { Learn } from './pages/Learn';
import { Library } from './pages/Library';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    // Bypass CSS smooth scrolling when moving between pages.
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

function NotFound() {
  const { t } = useApp();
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

function Footer() {
  const { t } = useApp();
  return (
    <footer className="mt-auto border-t border-white/[0.05]">
      <div className="mx-auto flex max-w-7xl flex-col gap-1.5 px-4 py-7 text-xs leading-5 text-slate-500 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p>{t('Skilltrail — turn any goal into a learning path.')}</p>
        <p>{t('Built with React + Tailwind CSS. Progress stays in this browser.')}</p>
      </div>
    </footer>
  );
}

function AppShell() {
  const { ready, t } = useApp();

  if (!ready) return <BootScreen t={t} />;

  return (
    <>
      <Header />
      <main className="min-h-[calc(100vh-4rem)]">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/explore" element={<Explore />} />
          <Route path="/library" element={<Library />} />
          <Route path="/learn/:id" element={<Learn />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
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
