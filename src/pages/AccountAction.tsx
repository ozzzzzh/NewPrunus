import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useAppPreferences } from '../context/AppContext';
import {
  accountErrorMessage,
  resetPasswordRequest,
  verifyEmailToken,
} from '../lib/account';

export function VerifyEmailPage() {
  const { t } = useAppPreferences();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [state, setState] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let cancelled = false;
    if (!token) {
      setState('error');
      setMessage(t('That link is invalid or expired.'));
      return;
    }
    verifyEmailToken(token)
      .then(() => {
        if (cancelled) return;
        setState('success');
      })
      .catch((caught) => {
        if (cancelled) return;
        setState('error');
        setMessage(t(accountErrorMessage(caught)));
      });
    return () => {
      cancelled = true;
    };
  }, [token, t]);

  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-md flex-col items-center justify-center px-4 text-center">
      <h1 className="font-display text-2xl font-bold text-white">{t('Email verification')}</h1>
      {state === 'loading' ? (
        <p className="mt-4 flex items-center gap-2 text-sm text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin" />
          {t('Verifying your email...')}
        </p>
      ) : null}
      {state === 'success' ? (
        <p className="mt-4 text-sm text-emerald-200">{t('Your email is verified.')}</p>
      ) : null}
      {state === 'error' ? <p className="mt-4 text-sm text-rose-200">{message}</p> : null}
      <Link
        to="/"
        className="focus-ring mt-6 inline-flex h-10 items-center rounded-xl border border-[var(--line)] px-4 text-sm text-slate-200 hover:bg-[var(--surface-hover)]"
      >
        {t('Back to dashboard')}
      </Link>
    </div>
  );
}

export function ResetPasswordPage() {
  const { t } = useAppPreferences();
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (busy || done) return;
    setError(null);
    if (!token) {
      setError(t('That link is invalid or expired.'));
      return;
    }
    if (password.length < 8) {
      setError(t('Password must be at least 8 characters.'));
      return;
    }
    if (password !== confirm) {
      setError(t('The passwords do not match.'));
      return;
    }
    setBusy(true);
    try {
      await resetPasswordRequest(token, password);
      setDone(true);
    } catch (caught) {
      setError(t(accountErrorMessage(caught)));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto flex min-h-[60vh] w-full max-w-md flex-col justify-center px-4">
      <h1 className="text-center font-display text-2xl font-bold text-white">
        {t('Reset password')}
      </h1>
      {done ? (
        <div className="mt-5 text-center">
          <p className="text-sm text-emerald-200">
            {t('Password updated. Sign in with your new password.')}
          </p>
          <Link
            to="/"
            className="focus-ring mt-5 inline-flex h-10 items-center rounded-xl border border-[var(--line)] px-4 text-sm text-slate-200 hover:bg-[var(--surface-hover)]"
          >
            {t('Back to dashboard')}
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} className="mt-5 space-y-3">
          <input
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder={t('New password')}
            autoComplete="new-password"
            aria-label={t('New password')}
            className="h-11 w-full rounded-xl border border-[var(--line)] bg-[var(--surface-input)] px-3 text-sm text-white outline-none focus:border-brand-400/60"
          />
          <input
            type="password"
            value={confirm}
            onChange={(event) => setConfirm(event.target.value)}
            placeholder={t('Confirm password')}
            autoComplete="new-password"
            aria-label={t('Confirm password')}
            className="h-11 w-full rounded-xl border border-[var(--line)] bg-[var(--surface-input)] px-3 text-sm text-white outline-none focus:border-brand-400/60"
          />
          {error ? (
            <p role="alert" className="text-sm text-rose-200">
              {error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={busy}
            className="btn-primary focus-ring inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
            {t('Reset password')}
          </button>
        </form>
      )}
    </div>
  );
}
