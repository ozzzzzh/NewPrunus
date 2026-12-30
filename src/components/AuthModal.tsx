import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import {
  useAppActions,
  useAppData,
  useAppPreferences,
  type AuthMode,
} from '../context/AppContext';
import { useLockBodyScroll } from '../hooks/useLockBodyScroll';
import {
  ApiError,
  accountErrorMessage,
  forgotPasswordRequest,
  resendVerificationEmail,
} from '../lib/account';
import { cn } from '../lib/utils';
import { LogoMark } from './Logo';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const INPUT_CLASS =
  'h-12 w-full rounded-xl border border-[var(--line)] bg-[var(--surface-input)] pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-slate-600 focus:border-brand-400/70 focus:ring-4 focus:ring-brand-500/10';

const PERKS = [
  'Courses and quizzes from one goal',
  'Progress saved automatically to your account',
  'Guest work moves with you when you sign in',
];

export function AuthModal() {
  const { authMode } = useAppData();
  const { closeAuth, signIn, signUp, signInDemo } = useAppActions();
  const { t } = useAppPreferences();
  const [mode, setMode] = useState<AuthMode>('signin');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);
  const [submitting, setSubmitting] = useState<'form' | 'demo' | null>(null);

  const open = authMode !== null;
  useLockBodyScroll(open);

  useEffect(() => {
    if (!open) return;
    setMode(authMode ?? 'signin');
    setName('');
    setEmail('');
    setPassword('');
    setConfirm('');
    setShowPassword(false);
    setError(null);
    setNotice(null);
    setNeedsVerification(false);
    setSubmitting(null);
  }, [authMode, open]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !submitting) closeAuth();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, submitting, closeAuth]);

  if (!open) return null;

  const switchMode = (next: AuthMode) => {
    if (submitting) return;
    setMode(next);
    setError(null);
    setNotice(null);
    setNeedsVerification(false);
    setPassword('');
    setConfirm('');
    setShowPassword(false);
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting) return;
    setError(null);

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();

    if (mode === 'signup' && cleanName.length < 2) {
      setError(t('Enter your name (at least 2 characters).'));
      return;
    }
    if (!EMAIL_PATTERN.test(cleanEmail)) {
      setError(t('Enter a valid email address.'));
      return;
    }
    if (mode === 'signup') {
      if (password.length < 8) {
        setError(t('Password must be at least 8 characters.'));
        return;
      }
      if (password !== confirm) {
        setError(t('The passwords do not match.'));
        return;
      }
    } else if (!password) {
      setError(t('Enter your password.'));
      return;
    }

    setSubmitting('form');
    setNeedsVerification(false);
    setNotice(null);
    try {
      if (mode === 'signup') await signUp(cleanName, cleanEmail, password);
      else await signIn(cleanEmail, password);
    } catch (caught) {
      setNeedsVerification(caught instanceof ApiError && caught.code === 'email_not_verified');
      setError(t(accountErrorMessage(caught)));
      setSubmitting(null);
    }
  };

  const handleResendVerification = async () => {
    if (submitting) return;
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(cleanEmail)) {
      setError(t('Enter a valid email address.'));
      return;
    }
    setError(null);
    setNotice(null);
    try {
      const result = await resendVerificationEmail(cleanEmail);
      setNotice(
        result.sent === false
          ? t('Verification email could not be sent. Try resending it later.')
          : t('Verification email sent. Check your inbox.'),
      );
    } catch (caught) {
      setError(t(accountErrorMessage(caught)));
    }
  };

  const handleForgotPassword = async () => {
    if (submitting) return;
    const cleanEmail = email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(cleanEmail)) {
      setError(t('Enter a valid email address.'));
      return;
    }
    setError(null);
    setNotice(null);
    try {
      await forgotPasswordRequest(cleanEmail);
      setNotice(t('If an account exists for that email, a reset link has been sent.'));
    } catch (caught) {
      setError(t(accountErrorMessage(caught)));
    }
  };

  const handleDemo = async () => {
    if (submitting) return;
    setError(null);
    setSubmitting('demo');
    try {
      await signInDemo();
    } catch (caught) {
      setError(t(accountErrorMessage(caught)));
      setSubmitting(null);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-5">
      <div
        className="absolute inset-0 animate-fade-in bg-slate-950/85"
        onClick={() => {
          if (!submitting) closeAuth();
        }}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-title"
        className="custom-scroll relative max-h-[94vh] w-full max-w-4xl animate-scale-in overflow-y-auto rounded-[var(--radius-panel)] border border-[var(--line)] bg-[var(--surface-modal)] shadow-[var(--shadow-modal)]"
      >
        <div className="grid md:grid-cols-[0.92fr_1.08fr]">
          <div className="theme-inverse relative hidden flex-col justify-between overflow-hidden bg-[var(--surface-auth-hero)] p-8 md:flex">
            <div className="absolute inset-0 bg-[radial-gradient(120%_80%_at_0%_0%,rgba(126,163,117,0.30),transparent_55%),radial-gradient(90%_70%_at_100%_100%,rgba(34,211,238,0.14),transparent_60%)]" />
            <div className="absolute -left-24 top-1/4 h-80 w-80 bg-[radial-gradient(closest-side,rgba(217,70,239,0.18),transparent_72%)]" />
            <div className="relative flex items-center gap-2.5">
              <LogoMark className="h-10 w-10 rounded-2xl" />
              <span className="font-display text-lg font-bold tracking-tight text-white">
                skill<span className="text-brand-300">trail</span>
              </span>
            </div>

            <div className="relative my-10">
              <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-brand-200/80">
                {t('Your learning space')}
              </p>
              <h2 className="mt-3 font-display text-[32px] font-bold leading-[1.12] tracking-tight text-white">
                {t('A clear path beats a long list of tabs.')}
              </h2>
              <p className="mt-4 text-sm leading-6 text-slate-400">
                {t('Turn any goal into a course or quiz — then keep your momentum in one calm place.')}
              </p>
              <ul className="mt-7 space-y-3.5">
                {PERKS.map((perk) => (
                  <li key={perk} className="flex items-start gap-2.5 text-sm leading-5 text-slate-300">
                    <CheckCircle2
                      className="mt-0.5 h-4 w-4 shrink-0 text-brand-300"
                      strokeWidth={2}
                    />
                    <span>{t(perk)}</span>
                  </li>
                ))}
              </ul>
            </div>

            <p className="relative text-xs leading-5 text-slate-500">
              {t('Accounts and progress sync securely with the Skilltrail server.')}
            </p>
          </div>

          <div className="relative flex flex-col px-6 py-6 sm:px-9 sm:py-8">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 md:hidden">
                <LogoMark className="h-8 w-8" />
                <span className="font-display text-base font-bold tracking-tight text-white">
                  skill<span className="text-brand-300">trail</span>
                </span>
              </div>
              <div className="hidden md:block" />
              <button
                type="button"
                onClick={closeAuth}
                disabled={Boolean(submitting)}
                aria-label={t('Close sign in dialog')}
                className="focus-ring grid h-9 w-9 place-items-center rounded-xl border border-[var(--line)] bg-[var(--surface-faint)] text-slate-400 transition hover:bg-[var(--surface-hover)] hover:text-white disabled:opacity-50"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 md:mt-1">
              <h2 id="auth-title" className="font-display text-2xl font-bold tracking-tight text-white">
                {mode === 'signin' ? t('Welcome back') : t('Create your account')}
              </h2>
              <p className="mt-1.5 text-sm text-slate-400">
                {mode === 'signin'
                  ? t('Pick up your paths exactly where you left them.')
                  : t('Start with a goal — we will shape the path around it.')}
              </p>
            </div>

            <div className="mt-5 grid grid-cols-2 rounded-xl border border-[var(--line)] bg-[var(--surface-faint)] p-1">
              {(['signin', 'signup'] as AuthMode[]).map((entry) => (
                <button
                  key={entry}
                  type="button"
                  disabled={Boolean(submitting)}
                  onClick={() => switchMode(entry)}
                  className={cn(
                    'focus-ring h-9 rounded-lg text-sm font-medium transition disabled:opacity-60',
                    mode === entry
                      ? 'tab-active shadow-sm'
                      : 'text-slate-400 hover:text-white',
                  )}
                >
                  {entry === 'signin' ? t('Sign in') : t('Create account')}
                </button>
              ))}
            </div>

            <form key={mode} onSubmit={handleSubmit} noValidate className="mt-5 space-y-3.5">
              {mode === 'signup' ? (
                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-slate-300">{t('Name')}</span>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-500" />
                    <input
                      autoFocus
                      type="text"
                      name="name"
                      value={name}
                      onChange={(event) => setName(event.target.value)}
                      placeholder={t('Alex Morgan')}
                      autoComplete="name"
                      className={INPUT_CLASS}
                    />
                  </div>
                </label>
              ) : null}

              <label className="block">
                <span className="mb-1.5 block text-xs font-medium text-slate-300">{t('Email')}</span>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-500" />
                  <input
                    autoFocus={mode === 'signin'}
                    type="email"
                    name="email"
                    value={email}
                    onChange={(event) => {
                      setEmail(event.target.value);
                      if (needsVerification) setNeedsVerification(false);
                    }}
                    placeholder="you@example.com"
                    autoComplete="email"
                    className={INPUT_CLASS}
                  />
                </div>
              </label>

              <label className="block">
                <span className="mb-1.5 flex items-center justify-between text-xs font-medium text-slate-300">
                  <span>{t('Password')}</span>
                  {mode === 'signup' ? (
                    <span className="font-normal text-slate-500">
                      {t('At least 8 characters')}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={handleForgotPassword}
                      className="focus-ring font-normal text-brand-300 transition hover:text-brand-200"
                    >
                      {t('Forgot password?')}
                    </button>
                  )}
                </span>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-500" />
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder={
                      mode === 'signin' ? t('Your password') : t('Create a password')
                    }
                    autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                    className={cn(INPUT_CLASS, 'pr-11')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    aria-label={showPassword ? t('Hide password') : t('Show password')}
                    className="focus-ring absolute right-2.5 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-slate-500 transition hover:bg-[var(--surface-subtle)] hover:text-slate-200"
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </label>

              {mode === 'signup' ? (
                <label className="block">
                  <span className="mb-1.5 block text-xs font-medium text-slate-300">
                    {t('Confirm password')}
                  </span>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-slate-500" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      name="confirm-password"
                      value={confirm}
                      onChange={(event) => setConfirm(event.target.value)}
                      placeholder={t('Repeat your password')}
                      autoComplete="new-password"
                      className={cn(INPUT_CLASS, 'pr-4')}
                    />
                  </div>
                </label>
              ) : null}

              {notice ? (
                <div
                  role="status"
                  className="flex items-start gap-2 rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-3 text-sm text-emerald-200"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{notice}</span>
                </div>
              ) : null}

              {error ? (
                <div
                  role="alert"
                  className="flex flex-col gap-2 rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 py-3 text-sm text-rose-200"
                >
                  <span className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </span>
                  {needsVerification ? (
                    <button
                      type="button"
                      onClick={handleResendVerification}
                      className="focus-ring ml-6 self-start rounded-lg border border-rose-300/30 px-2.5 py-1 text-xs font-medium text-rose-100 transition hover:bg-rose-500/10"
                    >
                      {t('Resend verification email')}
                    </button>
                  ) : null}
                </div>
              ) : null}

              <button
                type="submit"
                disabled={Boolean(submitting)}
                className="btn-primary focus-ring flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white"
              >
                {submitting === 'form' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {mode === 'signin' ? t('Signing in...') : t('Creating account...')}
                  </>
                ) : (
                  <>
                    {mode === 'signin' ? t('Sign in') : t('Create account')}
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </form>

            <div className="my-5 flex items-center gap-3 text-[11px] uppercase tracking-[0.16em] text-slate-600">
              <span className="h-px flex-1 bg-[var(--surface-hover)]" />
              {t('or')}
              <span className="h-px flex-1 bg-[var(--surface-hover)]" />
            </div>

            <button
              type="button"
              onClick={handleDemo}
              disabled={Boolean(submitting)}
              className="focus-ring flex h-12 w-full items-center justify-center gap-2 rounded-xl border border-[var(--line)] bg-[var(--surface-faint)] text-sm font-medium text-slate-200 transition hover:border-brand-400/30 hover:bg-[var(--surface-hover)] disabled:opacity-60"
            >
              {submitting === 'demo' ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4 text-brand-300" />
              )}
              {t('Explore the demo workspace')}
            </button>
            <p className="mt-2.5 text-center text-xs leading-5 text-slate-500">
              {t('Demo workspaces are temporary and separate from your account.')}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
