import axios from 'axios';

export function resolveApiBaseUrl(raw = import.meta.env.VITE_API_BASE_URL): string {
  const cleaned = String(raw || '').trim().replace(/\/+$/, '');
  if (!cleaned) return '/api/v1';
  if (/\/api\/v1$/i.test(cleaned)) return cleaned;
  if (/\/api$/i.test(cleaned)) return `${cleaned}/v1`;
  if (/^https?:\/\//i.test(cleaned)) return `${cleaned}/api/v1`;
  return cleaned;
}

export const apiBaseURL = resolveApiBaseUrl();

const REMEMBER_SESSION_KEY = 'eduos_remember_session';
const REFRESH_TOKEN_KEY = 'refreshToken';
const USER_KEY = 'user';
const BRANDING_KEY = 'institution_branding';

let accessToken: string | null = null;
let refreshPromise: Promise<string> | null = null;
let warmUpPromise: Promise<void> | null = null;

export function warmUpBackend(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (!warmUpPromise) {
    const healthUrl = /^https?:\/\//i.test(apiBaseURL)
      ? `${apiBaseURL.replace(/\/api\/v1$/i, '')}/health`
      : `${apiBaseURL}/health`;
    warmUpPromise = fetch(healthUrl, { method: 'GET', cache: 'no-store' })
      .then(() => undefined)
      .catch(() => undefined)
      .finally(() => {
        setTimeout(() => {
          warmUpPromise = null;
        }, 15000);
      });
  }
  return warmUpPromise;
}

export function getAccessToken() {
  return accessToken;
}

export function setAccessToken(token: string | null) {
  accessToken = token;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('eduos_auth_token_ready', { detail: { hasToken: Boolean(token) } }));
  }
}

export function isRememberSessionEnabled(): boolean {
  if (typeof window === 'undefined') return true;
  return localStorage.getItem(REMEMBER_SESSION_KEY) !== '0';
}

export function setRememberSessionPreference(remember: boolean) {
  if (typeof window === 'undefined') return;
  localStorage.setItem(REMEMBER_SESSION_KEY, remember ? '1' : '0');
}

export function getStoredRefreshToken(): string {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem(REFRESH_TOKEN_KEY) || sessionStorage.getItem(REFRESH_TOKEN_KEY) || '';
}

export function persistRefreshToken(refreshToken: string | null | undefined, remember?: boolean) {
  if (typeof window === 'undefined') return;
  if (!refreshToken) {
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    sessionStorage.removeItem(REFRESH_TOKEN_KEY);
    return;
  }
  const usePersistent = remember ?? (localStorage.getItem(REFRESH_TOKEN_KEY) ? true : isRememberSessionEnabled());
  if (usePersistent) {
    localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    sessionStorage.removeItem(REFRESH_TOKEN_KEY);
  } else {
    sessionStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
  }
}

export function readSessionJson<T = any>(key: string): T | null {
  if (typeof window === 'undefined') return null;
  const raw = localStorage.getItem(key) || sessionStorage.getItem(key);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

export function persistSessionJson(key: string, value: any, remember?: boolean) {
  if (typeof window === 'undefined') return;
  if (value === null || value === undefined) {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
    return;
  }
  const serialized = JSON.stringify(value);
  const usePersistent = remember ?? (localStorage.getItem(USER_KEY) ? true : isRememberSessionEnabled());
  if (usePersistent) {
    localStorage.setItem(key, serialized);
    sessionStorage.removeItem(key);
  } else {
    sessionStorage.setItem(key, serialized);
    localStorage.removeItem(key);
  }
}

export function clearWebSessionStorage() {
  setAccessToken(null);
  if (typeof window === 'undefined') return;
  [
    'token',
    REFRESH_TOKEN_KEY,
    USER_KEY,
    BRANDING_KEY,
    'super_admin_institution_id',
  ].forEach((k) => {
    localStorage.removeItem(k);
    sessionStorage.removeItem(k);
  });
}

function isAuthInvalidStatus(status?: number) {
  return status === 400 || status === 401 || status === 403;
}

export function refreshWebSession(): Promise<string> {
  if (!refreshPromise) {
    const storedRefreshToken = getStoredRefreshToken();
    const pending = axios
      .post(
        `${apiBaseURL}/auth/refresh-token`,
        storedRefreshToken ? { refreshToken: storedRefreshToken } : {},
        {
          withCredentials: true,
          timeout: 30000,
          headers: { 'X-Client-Type': 'web' },
        }
      )
      .then((res) => {
        if (!res.data?.token) throw new Error('Session refresh failed');
        setAccessToken(res.data.token);
        if (res.data?.refreshToken) {
          const hadPersistent = Boolean(localStorage.getItem(REFRESH_TOKEN_KEY) || localStorage.getItem(USER_KEY));
          const hadSessionOnly = Boolean(sessionStorage.getItem(REFRESH_TOKEN_KEY) || sessionStorage.getItem(USER_KEY));
          const usePersistent = hadPersistent ? true : hadSessionOnly ? false : isRememberSessionEnabled();
          persistRefreshToken(res.data.refreshToken, usePersistent);
        }
        return res.data.token as string;
      });
    refreshPromise = pending.then(
      (token) => {
        refreshPromise = null;
        return token;
      },
      (error) => {
        refreshPromise = null;
        throw error;
      }
    );
  }
  return refreshPromise;
}

const API = axios.create({
  baseURL: apiBaseURL,
  timeout: 45000,
  headers: {
    'Content-Type': 'application/json',
  },
  withCredentials: true,
});

// Request interceptor to attach bearer token
API.interceptors.request.use(
  (config) => {
    if (accessToken && config.headers) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
    config.headers['X-Client-Type'] = 'web';
    const selectedTenant = localStorage.getItem('super_admin_institution_id');
    const storedUser = readSessionJson<{ role?: string }>(USER_KEY);
    const storedRole = String(storedUser?.role || '').toUpperCase();
    if (storedRole === 'SUPER_ADMIN' && selectedTenant && config.headers && !config.headers['X-Institution-Id']) {
      config.headers['X-Institution-Id'] = selectedTenant;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle token refresh / authorization errors
API.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config as any;
    const url = originalRequest?.url || '';

    // Retry transient network / cold-start 502-504 errors (e.g. Render free-tier wake-up)
    const isTransientWakeError =
      originalRequest &&
      (!error.response || [502, 503, 504].includes(error.response?.status)) &&
      error.code !== 'ERR_CANCELED';
    const retryCount = Number(originalRequest?._coldRetryCount || 0);
    if (isTransientWakeError && retryCount < 2) {
      originalRequest._coldRetryCount = retryCount + 1;
      await warmUpBackend();
      await new Promise((resolve) => setTimeout(resolve, retryCount === 0 ? 1800 : 3200));
      return API(originalRequest);
    }

    // Never intercept auth or public showcase endpoints (login, register, public plans/campus-image, etc.)
    const isAuthRoute =
      url.includes('/auth/login') ||
      url.includes('/auth/register') ||
      url.includes('/auth/forgot-password') ||
      url.includes('/auth/reset-password') ||
      url.includes('/auth/refresh-token');

    const isPublicEndpoint =
      url.includes('/plans/public') ||
      url.includes('/institutions/public') ||
      url.includes('/institutions/verify-code') ||
      url.includes('/institutions/demo-terms') ||
      url.includes('/institutions/demo-requests') ||
      url.includes('/health');

    const isAlreadyOnPublicPage =
      typeof window !== 'undefined' &&
      ['/', '/explore', '/login', '/register', '/demo-request', '/forgot-password', '/reset-password'].includes(
        window.location.pathname
      );

    if (error.response?.status === 401 && !originalRequest._retry && !isAuthRoute && !isPublicEndpoint) {
      originalRequest._retry = true;
      try {
        const nextToken = await refreshWebSession();
        originalRequest.headers = originalRequest.headers || {};
        originalRequest.headers.Authorization = `Bearer ${nextToken}`;
        return API(originalRequest);
      } catch (refreshError: any) {
        const status = refreshError?.response?.status;
        if (isAuthInvalidStatus(status)) {
          clearWebSessionStorage();
          if (!isAlreadyOnPublicPage) {
            window.location.href = '/login';
          }
        }
      }
    }
    if (error.response?.status === 403 && error.response?.data?.code === 'INSTITUTION_SUSPENDED' && !isAuthRoute && !isPublicEndpoint) {
      clearWebSessionStorage();
      if (!isAlreadyOnPublicPage) {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default API;
