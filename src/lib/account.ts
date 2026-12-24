import type {
  AccountOverview,
  AuthUser,
  PlanInfo,
  UiLanguage,
  UserData,
} from '../types';

export class ApiError extends Error {
  code: string;
  status: number;
  payload: unknown;

  constructor(message: string, code = 'request_failed', status = 0, payload: unknown = null) {
    super(message);
    this.name = 'ApiError';
    this.code = code;
    this.status = status;
    this.payload = payload;
  }
}

export async function apiRequest<T>(
  url: string,
  init: RequestInit = {},
  timeoutMs = 20_000,
): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  const external = init.signal;
  const abortFromExternal = () => controller.abort();
  if (external) {
    if (external.aborted) controller.abort();
    else external.addEventListener('abort', abortFromExternal, { once: true });
  }
  let response: Response;
  let text = '';
  try {
    response = await fetch(url, {
      credentials: 'same-origin',
      ...init,
      headers: {
        Accept: 'application/json',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
        ...(init.headers ?? {}),
      },
      signal: controller.signal,
    });
    text = await response.text();
  } catch {
    if (external?.aborted) throw new ApiError('Request cancelled.', 'cancelled', 0);
    if (controller.signal.aborted) {
      throw new ApiError('The request timed out. Try again.', 'timeout', 0);
    }
    throw new ApiError('Could not reach the server.', 'network_error', 0);
  } finally {
    window.clearTimeout(timer);
    if (external) external.removeEventListener('abort', abortFromExternal);
  }
  let data: unknown = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }
  if (!response.ok) {
    const record = data && typeof data === 'object' ? (data as Record<string, unknown>) : null;
    const error =
      record && record.error && typeof record.error === 'object'
        ? (record.error as Record<string, unknown>)
        : null;
    throw new ApiError(
      typeof error?.message === 'string' ? error.message : `Server error (HTTP ${response.status}).`,
      typeof error?.code === 'string' ? error.code : 'request_failed',
      response.status,
      data,
    );
  }
  return data as T;
}

const ERROR_KEYS: Record<string, string> = {
  invalid_credentials: 'Incorrect email or password. Try again.',
  email_taken: 'An account with this email already exists. Try signing in instead.',
  invalid_email: 'Enter a valid email address.',
  invalid_name: 'Enter your name (at least 2 characters).',
  weak_password: 'Password must be at least 8 characters.',
  email_not_verified: 'Verify your email before signing in.',
  rate_limited: 'Too many requests. Try again in a moment.',
  auth_required: 'Sign in to continue.',
  invalid_token: 'That link is invalid or expired.',
  billing_disabled: 'Payments are not enabled yet.',
  billing_not_configured: 'Payments are not configured yet.',
  concurrency_limited: 'A previous AI request is still running. Wait for it to finish and try again.',
  quota_exceeded: 'Your monthly AI quota is used up. Upgrade your plan or wait for the next period.',
  course_limit_reached: 'You have used all courses in this month’s plan. Upgrade to keep generating.',
  plan_upgrade_required: 'This feature is not included in your current plan. Upgrade to use it.',
  invalid_plan: 'Choose a paid plan to continue.',
  no_active_subscription: 'There is no active subscription to cancel.',
};

export function accountErrorMessage(error: unknown): string {
  if (error instanceof ApiError) return ERROR_KEYS[error.code] ?? error.message;
  if (error instanceof Error) return error.message;
  return 'Something went wrong. Try again.';
}

export function planDisplayName(plan: Pick<PlanInfo, 'name' | 'nameZh'>, language: UiLanguage) {
  return language === 'zh' && plan.nameZh ? plan.nameZh : plan.name;
}

export function formatMoney(cents: number, currency: string, language: UiLanguage) {
  try {
    return new Intl.NumberFormat(language === 'zh' ? 'zh-CN' : 'en-US', {
      style: 'currency',
      currency: currency || 'CNY',
      maximumFractionDigits: 2,
    }).format(cents / 100);
  } catch {
    return `${(cents / 100).toFixed(2)} ${currency || ''}`.trim();
  }
}

export function fetchAccountOverview(): Promise<AccountOverview> {
  return apiRequest<AccountOverview>('/api/account/overview');
}

export function fetchPlans(): Promise<{ plans: PlanInfo[]; billingMode: string }> {
  return apiRequest<{ plans: PlanInfo[]; billingMode: string }>('/api/billing/plans');
}

export function fetchSessionUser(): Promise<{ user: AuthUser | null }> {
  return apiRequest<{ user: AuthUser | null }>('/api/auth/me');
}

export function signInAccount(email: string, password: string): Promise<{ user: AuthUser }> {
  return apiRequest<{ user: AuthUser }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  });
}

export function signUpAccount(
  name: string,
  email: string,
  password: string,
): Promise<{ user: AuthUser; requiresVerification?: boolean; emailSent?: boolean }> {
  return apiRequest<{ user: AuthUser; requiresVerification?: boolean; emailSent?: boolean }>(
    '/api/auth/register',
    {
      method: 'POST',
      body: JSON.stringify({ name, email, password }),
    },
  );
}

export function signInDemoAccount(): Promise<{ user: AuthUser }> {
  return apiRequest<{ user: AuthUser }>('/api/auth/demo', { method: 'POST' });
}

export async function signOutAccount(): Promise<void> {
  await apiRequest<{ ok: boolean }>('/api/auth/logout', { method: 'POST' });
}

export interface RemoteUserData {
  data: UserData;
  version: number;
  updatedAt: string | null;
}

export function fetchRemoteUserData(): Promise<RemoteUserData> {
  return apiRequest<RemoteUserData>('/api/data');
}

export function saveRemoteUserData(
  data: UserData,
  version: number,
): Promise<{ version: number; updatedAt: string }> {
  return apiRequest<{ version: number; updatedAt: string }>('/api/data', {
    method: 'PUT',
    body: JSON.stringify({ data, version }),
  });
}

export type CheckoutResult =
  | { mode: 'mock'; orderId: string; planId: string; amountCents: number; currency: string }
  | { mode: 'stripe'; url: string };

export function startCheckout(planId: string): Promise<CheckoutResult> {
  return apiRequest<CheckoutResult>('/api/billing/checkout', {
    method: 'POST',
    body: JSON.stringify({ planId }),
  });
}

export function completeMockCheckout(orderId: string): Promise<AccountOverview> {
  return apiRequest<AccountOverview>('/api/billing/mock/complete', {
    method: 'POST',
    body: JSON.stringify({ orderId }),
  });
}

export function cancelMockSubscription(): Promise<AccountOverview> {
  return apiRequest<AccountOverview>('/api/billing/mock/cancel', { method: 'POST' });
}

export function openBillingPortal(): Promise<{ mode: string; url: string | null }> {
  return apiRequest<{ mode: string; url: string | null }>('/api/billing/portal', {
    method: 'POST',
  });
}

export function forgotPasswordRequest(email: string): Promise<{ ok: boolean; message?: string }> {
  return apiRequest<{ ok: boolean; message?: string }>('/api/auth/forgot-password', {
    method: 'POST',
    body: JSON.stringify({ email }),
  });
}

export function verifyEmailToken(token: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>('/api/auth/verify-email', {
    method: 'POST',
    body: JSON.stringify({ token }),
  });
}

export function updateAccountProfile(
  input: { name?: string; avatar?: string | null },
): Promise<{ user: AuthUser }> {
  return apiRequest<{ user: AuthUser }>('/api/account/profile', {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function resendVerificationEmail(
  email?: string,
): Promise<{ ok: boolean; sent?: boolean }> {
  return apiRequest<{ ok: boolean; sent?: boolean }>('/api/auth/resend-verification', {
    method: 'POST',
    ...(email ? { body: JSON.stringify({ email }) } : {}),
  });
}

export function resetPasswordRequest(token: string, password: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>('/api/auth/reset-password', {
    method: 'POST',
    body: JSON.stringify({ token, password }),
  });
}

export function deleteAccountRequest(password: string): Promise<{ ok: boolean }> {
  return apiRequest<{ ok: boolean }>('/api/auth/delete-account', {
    method: 'POST',
    body: JSON.stringify({ password }),
  });
}
