import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Cookie } from 'lucide-react';
import { useAppPreferences } from '../context/AppContext';

const STORAGE_KEY = 'skilltrail.cookie-notice.v1';

export function CookieNotice() {
  const { t } = useAppPreferences();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return window.localStorage.getItem(STORAGE_KEY) === '1';
    } catch {
      return false;
    }
  });

  if (dismissed) return null;

  const accept = () => {
    try {
      window.localStorage.setItem(STORAGE_KEY, '1');
    } catch {
      // Storage can be unavailable in private browsing; the notice still closes.
    }
    setDismissed(true);
  };

  return (
    <div className="border-t border-[var(--line-subtle)] bg-[var(--surface-faint)]">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-2 px-4 py-3 text-xs leading-5 text-slate-400 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <p className="flex items-start gap-2">
          <Cookie className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-300" />
          <span>
            {t(
              'We use essential cookies and local storage to keep you signed in, remember preferences and save your learning work.',
            )}{' '}
            <Link to="/cookies" className="font-medium text-brand-200 underline-offset-2 hover:underline">
              {t('Cookie Policy')}
            </Link>
          </span>
        </p>
        <button
          type="button"
          onClick={accept}
          className="focus-ring shrink-0 self-start rounded-lg border border-[var(--line)] px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:bg-[var(--surface-hover)] sm:self-auto"
        >
          {t('Understood')}
        </button>
      </div>
    </div>
  );
}
