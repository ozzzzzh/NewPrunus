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
  'focus-ring flex min-h-9 w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-slate-300 transition hover:bg-[var(--surface-hover)] hover:text-white';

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
                    ? 'bg-brand-500/10 text-brand-100'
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
                className="focus-ring inline-flex h-10 items-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface-faint)] py-1 pl-1 pr-2.5 text-sm text-slate-200 transition hover:border-[var(--line-strong)] hover:text-white"
              >
                <UserAvatar name={user.name} avatar={user.avatar} className="h-8 w-8 text-[11px]" />
                <span className="max-w-[140px] truncate font-medium">{user.name}</span>
                <ChevronDown
                  className={cn(
                    'h-4 w-4 text-slate-400 transition-transform',
                    menuOpen && 'rotate-180',
                  )}
                />
              </button>

              {menuOpen ? (
                <div
                  role="menu"
                  aria-label={t('Account menu')}
                  className="absolute right-0 top-[calc(100%+8px)] z-50 w-64 rounded-xl border border-[var(--line)] bg-[var(--surface-popover)] p-1.5 shadow-[var(--elev-2)]"
                >
                  <div className="px-3 py-2">
                    <p className="truncate text-sm font-semibold text-white">{user.name}</p>
                    <p className="mt-0.5 truncate text-[13px] text-slate-400">{user.email}</p>
                  </div>
                  <div className="my-1 h-px bg-[var(--line-subtle)]" role="separator" />

                  <Link
                    to="/profile"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className={menuItemClass}
                  >
                    <UserRound className="h-4 w-4 text-slate-500" strokeWidth={1.8} />
                    {t('Profile')}
                  </Link>
                  <Link
                    to="/billing"
                    role="menuitem"
                    onClick={() => setMenuOpen(false)}
                    className={menuItemClass}
                  >
                    <CreditCard className="h-4 w-4 text-slate-500" strokeWidth={1.8} />
                    <span className="flex-1">{t('Plan and usage')}</span>
                    {account?.plan ? (
                      <span className="rounded-md bg-brand-500/10 px-2 py-0.5 text-[11px] font-medium text-brand-200">
                        {planDisplayName(account.plan, language)}
                      </span>
                    ) : null}
                  </Link>

                  <div className="my-1 h-px bg-[var(--line-subtle)]" role="separator" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={toggleLanguage}
                    className={menuItemClass}
                  >
                    <Languages className="h-4 w-4 text-slate-500" strokeWidth={1.8} />
                    <span className="flex-1">{t('Switch language')}</span>
                    <span className="text-xs text-slate-500">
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
                      <Moon className="h-4 w-4 text-slate-500" strokeWidth={1.8} />
                    ) : (
                      <Sun className="h-4 w-4 text-slate-500" strokeWidth={1.8} />
                    )}
                    {theme === 'light' ? t('Switch to dark mode') : t('Switch to light mode')}
                  </button>

                  <div className="my-1 h-px bg-[var(--line-subtle)]" role="separator" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMenuOpen(false);
                      signOut();
                    }}
                    className={cn(menuItemClass, 'hover:bg-rose-500/10 hover:text-rose-200')}
                  >
                    <LogOut className="h-4 w-4 text-slate-500" strokeWidth={1.8} />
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
                className="focus-ring inline-flex h-9 items-center rounded-lg bg-brand-500/10 px-4 text-sm font-semibold text-brand-200 ring-1 ring-inset ring-brand-400/25 transition hover:bg-brand-500/15"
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
