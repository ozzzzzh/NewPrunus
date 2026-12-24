import { Link, NavLink } from 'react-router-dom';
import { Moon, Sun } from 'lucide-react';
import { useAppActions, useAppData, useAppPreferences } from '../context/AppContext';
import { planDisplayName } from '../lib/account';
import { cn } from '../lib/utils';
import { Logo } from './Logo';
import { UserAvatar } from './UserAvatar';

interface NavItem {
  to: string;
  label: string;
  end?: boolean;
}

export function Header() {
  const { user, account } = useAppData();
  const { openAuth, signOut } = useAppActions();
  const { language, toggleLanguage, theme, toggleTheme, t } = useAppPreferences();

  const navItems: NavItem[] = [
    { to: '/', label: t('Dashboard'), end: true },
    { to: '/explore', label: t('Explore') },
    { to: '/community', label: t('Shared paths') },
    { to: '/library', label: t('Library') },
    { to: '/progress', label: t('Progress') },
    { to: '/profile', label: t('Profile') },
    { to: '/pricing', label: t('Pricing') },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--line)] bg-[var(--header-bg)]">
      <div className="flex min-h-16 w-full flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2 sm:px-6 lg:px-8">
        <Logo />

        <nav
          aria-label={t('Primary')}
          className="no-scrollbar order-3 flex w-full items-center gap-1 overflow-x-auto sm:order-none sm:ml-4 sm:w-auto sm:flex-1"
        >
          {navItems.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'focus-ring whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition',
                  isActive
                    ? 'bg-brand-500/10 text-brand-200 ring-1 ring-inset ring-brand-400/20'
                    : 'text-slate-400 hover:bg-[var(--surface-subtle)] hover:text-white',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={toggleLanguage}
            aria-label={t('Switch language')}
            title={t('Switch language')}
            className="focus-ring inline-flex h-9 items-center rounded-lg px-2 text-xs font-medium text-slate-400 transition hover:text-white"
          >
            {language === 'zh' ? 'English' : '中文'}
          </button>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'light' ? t('Switch to dark mode') : t('Switch to light mode')}
            title={theme === 'light' ? t('Switch to dark mode') : t('Switch to light mode')}
            className="focus-ring grid h-9 w-9 place-items-center rounded-full text-slate-500 transition hover:text-white"
          >
            {theme === 'light' ? (
              <Moon className="h-4 w-4" strokeWidth={1.8} />
            ) : (
              <Sun className="h-4 w-4" strokeWidth={1.8} />
            )}
          </button>

          {user ? (
            <>
              <Link
                to="/profile"
                className="focus-ring hidden items-center gap-2 rounded-full py-1 pl-1 pr-2 text-sm text-slate-400 transition hover:text-white md:inline-flex"
              >
                <UserAvatar name={user.name} avatar={user.avatar} className="h-7 w-7 text-[11px]" />
                <span className="max-w-[140px] truncate">{user.name}</span>
              </Link>
              {account?.plan ? (
                <Link
                  to="/billing"
                  title={t('Plan and usage')}
                  className="focus-ring hidden items-center rounded-full border border-brand-400/20 bg-brand-500/10 px-2.5 py-1 text-[11px] font-medium text-brand-200 transition hover:bg-brand-500/15 sm:inline-flex"
                >
                  {planDisplayName(account.plan, language)}
                </Link>
              ) : null}
              <button
                type="button"
                onClick={signOut}
                className="focus-ring inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium text-slate-400 transition hover:text-white"
              >
                {t('Sign out')}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => openAuth('signin')}
                className="focus-ring inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium text-slate-300 transition hover:text-white"
              >
                {t('Sign in')}
              </button>
              <button
                type="button"
                onClick={() => openAuth('signup')}
                className="focus-ring inline-flex h-9 items-center rounded-full bg-brand-500/10 px-4 text-sm font-semibold text-brand-200 ring-1 ring-inset ring-brand-400/25 transition hover:bg-brand-500/15"
              >
                {t('Get started')}
              </button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
