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

let accessToken: string | null = null;
let refreshPromise: Promise<string> | null = null;

export function getAccessToken() {
  return accessToken;
}

export function setAccessToken(token: string | null) {
  accessToken = token;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('eduos_auth_token_ready', { detail: { hasToken: Boolean(token) } }));
  }
}

export function refreshWebSession(): Promise<string> {
  if (!refreshPromise) {
    const pending = axios
      .post(`${apiBaseURL}/auth/refresh-token`, {}, {
        withCredentials: true,
        headers: { 'X-Client-Type': 'web' },
      })
      .then((res) => {
        if (!res.data?.token) throw new Error('Session refresh failed');
        setAccessToken(res.data.token);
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
    const storedUser = localStorage.getItem('user');
    let storedRole = '';
    try {
      storedRole = String(storedUser ? JSON.parse(storedUser)?.role || '' : '').toUpperCase();
    } catch {
      storedRole = '';
    }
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
    const originalRequest = error.config;
    const url = originalRequest?.url || '';

    // Never intercept auth endpoints (login, register, forgot-password, reset-password)
    const isAuthRoute =
      url.includes('/auth/login') ||
      url.includes('/auth/register') ||
      url.includes('/auth/forgot-password') ||
      url.includes('/auth/reset-password') ||
      url.includes('/auth/refresh-token');

    if (error.response?.status === 401 && !originalRequest._retry && !isAuthRoute) {
      originalRequest._retry = true;
      try {
        const nextToken = await refreshWebSession();
        originalRequest.headers = originalRequest.headers || {};
        originalRequest.headers.Authorization = `Bearer ${nextToken}`;
        return API(originalRequest);
      } catch {
        setAccessToken(null);
        localStorage.removeItem('token');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('user');
        localStorage.removeItem('institution_branding');
        window.location.href = '/login';
      }
    }
    if (error.response?.status === 403 && error.response?.data?.code === 'INSTITUTION_SUSPENDED' && !isAuthRoute) {
      setAccessToken(null);
      localStorage.removeItem('token');
      localStorage.removeItem('refreshToken');
      localStorage.removeItem('user');
      localStorage.removeItem('institution_branding');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default API;
