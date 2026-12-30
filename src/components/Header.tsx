import { useEffect, useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import {
  ChevronDown,
  CreditCard,
  Languages,
  LogOut,
  Moon,
  Sun,
  UserRound,
} from 'lucide-react';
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

const menuItemClass =
  'folio-menu-item focus-ring flex min-h-9 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-[13px] transition';

export function Header() {
  const { user, account } = useAppData();
  const { openAuth, signOut } = useAppActions();
  const { language, toggleLanguage, theme, toggleTheme, t } = useAppPreferences();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMenuOpen(false);
  }, [user?.id]);

  useEffect(() => {
    if (!menuOpen) return;
    const handlePointerDown = (event: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false);
    };
    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [menuOpen]);

  const navItems: NavItem[] = [
    { to: '/', label: t('Dashboard'), end: true },
    { to: '/explore', label: t('Explore') },
    { to: '/library', label: t('Library') },
    { to: '/progress', label: t('Progress') },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--line)] bg-[var(--header-bg)]">
      <div className="flex min-h-16 w-full flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2 sm:px-6 lg:px-8">
        <Logo />

        <nav
          aria-label={t('Primary')}
          className="no-scrollbar order-3 flex w-full items-center gap-0.5 overflow-x-auto sm:order-none sm:ml-4 sm:w-auto sm:flex-1"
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
                    ? 'bg-[var(--folio-paper-3)] text-[var(--folio-ink)]'
                    : 'text-slate-400 hover:bg-[var(--surface-subtle)] hover:text-slate-100',
                )
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-1">
          {user ? (
            <div ref={menuRef} className="relative">
              <button
                type="button"
                aria-haspopup="menu"
                aria-expanded={menuOpen}
                aria-label={t('Account menu')}
                onClick={() => setMenuOpen((open) => !open)}
                className="folio-account-trigger focus-ring inline-flex h-10 items-center gap-2 py-1 pl-1 pr-2.5 text-sm"
              >
                <UserAvatar name={user.name} avatar={user.avatar} className="h-8 w-8 text-[11px]" />
                <span className="max-w-[140px] truncate font-medium">{user.name}</span>
                <ChevronDown
                  className={cn(
                    'h-4 w-4 text-[var(--folio-muted)] transition-transform',
                    menuOpen && 'rotate-180',
                  )}
                />
              </button>

              {menuOpen ? (
                <div
                  role="menu"
                  aria-label={t('Account menu')}
                  className="folio-menu absolute right-0 top-[calc(100%+8px)] z-50 w-56 p-1.5"
                >
                  <div className="px-3 py-2">
                    <p className="truncate text-[13px] font-semibold text-[var(--folio-ink)]">{user.name}</p>
                    <p className="mt-0.5 truncate text-xs text-[var(--folio-muted)]">{user.email}</p>
                  </div>
                  <div className="my-1 h-px bg-[var(--folio-hairline)]" role="separator" />

                  <Link
                    to="/profile"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className={menuItemClass}
                  >
                    <UserRound className="h-4 w-4 text-[var(--folio-muted)]" strokeWidth={1.8} />
                    {t('Profile')}
                  </Link>
                  <Link
                    to="/billing"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className={menuItemClass}
                  >
                    <CreditCard className="h-4 w-4 text-[var(--folio-muted)]" strokeWidth={1.8} />
                    <span className="flex-1">{t('Plan and usage')}</span>
                    {account?.plan ? (
                      <span className="rounded-md bg-[var(--folio-paper-3)] px-2 py-0.5 text-xs font-medium text-[var(--folio-ink)]">
                        {planDisplayName(account.plan, language)}
                      </span>
                    ) : null}
                  </Link>

                  <div className="my-1 h-px bg-[var(--folio-hairline)]" role="separator" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={toggleLanguage}
                    className={menuItemClass}
                  >
                    <Languages className="h-4 w-4 text-[var(--folio-muted)]" strokeWidth={1.8} />
                    <span className="flex-1">{t('Switch language')}</span>
                    <span className="text-xs text-[var(--folio-muted)]">
                      {language === 'zh' ? 'English' : '中文'}
                    </span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={toggleTheme}
                    className={menuItemClass}
                  >
                    {theme === 'light' ? (
                      <Moon className="h-4 w-4 text-[var(--folio-muted)]" strokeWidth={1.8} />
                    ) : (
                      <Sun className="h-4 w-4 text-[var(--folio-muted)]" strokeWidth={1.8} />
                    )}
                    {theme === 'light' ? t('Switch to dark mode') : t('Switch to light mode')}
                  </button>

                  <div className="my-1 h-px bg-[var(--folio-hairline)]" role="separator" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      signOut();
                    }}
                    className={cn(menuItemClass, 'folio-menu-item--danger')}
                  >
                    <LogOut className="h-4 w-4 text-[var(--folio-muted)]" strokeWidth={1.8} />
                    {t('Sign out')}
                  </button>
                </div>
              ) : null}
            </div>
          ) : (
            <>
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
                className="focus-ring grid h-9 w-9 place-items-center rounded-lg text-slate-400 transition hover:bg-[var(--surface-faint)] hover:text-white"
              >
                {theme === 'light' ? (
                  <Moon className="h-4 w-4" strokeWidth={1.8} />
                ) : (
                  <Sun className="h-4 w-4" strokeWidth={1.8} />
                )}
              </button>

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
                className="focus-ring inline-flex h-9 items-center rounded-xl border border-[var(--folio-hairline)] bg-[var(--folio-paper)] px-4 text-sm font-semibold text-[var(--folio-ink)] shadow-sm transition hover:-translate-y-px"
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
