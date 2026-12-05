import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';
import { deleteSecureItem, getSecureItem, setSecureItem } from './storage';

export const TOKEN_KEY = 'eduos_access_token';
export const REFRESH_TOKEN_KEY = 'eduos_refresh_token';
export const USER_KEY = 'eduos_user_json';
export const STUDENT_TYPE_KEY = 'eduos_student_type';
export const CUSTOM_API_URL_KEY = 'eduos_custom_api_url';
export const PRODUCTION_API_URL = 'https://sms-backend-api-cxrb.onrender.com/api/v1';

export function normalizeApiUrl(raw: string): string {
  const cleaned = raw.trim().replace(/\/+$/, '');
  if (!cleaned) return '';
  if (/\/api\/v1$/i.test(cleaned)) return cleaned;
  if (/\/api$/i.test(cleaned)) return `${cleaned}/v1`;
  return `${cleaned}/api/v1`;
}

export function resolveDefaultApiUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  if (envUrl && envUrl.trim().length > 0 && !/:5000\b/.test(envUrl)) {
    return normalizeApiUrl(envUrl);
  }
  return PRODUCTION_API_URL;
}

let activeBaseUrl = resolveDefaultApiUrl();

export function getActiveApiUrl(): string {
  return activeBaseUrl;
}

export async function hydrateCustomApiUrl(): Promise<string> {
  const custom = await getSecureItem(CUSTOM_API_URL_KEY);
  const isStaleLocalUrl =
    Boolean(custom) &&
    (/^http:\/\/(localhost|127\.0\.0\.1|10\.|192\.168\.|172\.)/i.test(custom || '') || /:5000\b/.test(custom || ''));

  if (isStaleLocalUrl) {
    await deleteSecureItem(CUSTOM_API_URL_KEY);
    activeBaseUrl = resolveDefaultApiUrl();
  } else if (custom && custom.trim().length > 0) {
    activeBaseUrl = normalizeApiUrl(custom);
  } else {
    activeBaseUrl = resolveDefaultApiUrl();
  }
  API.defaults.baseURL = activeBaseUrl;
  return activeBaseUrl;
}

export async function setCustomApiUrl(url: string | null): Promise<string> {
  if (!url || !url.trim()) {
    await deleteSecureItem(CUSTOM_API_URL_KEY);
    activeBaseUrl = resolveDefaultApiUrl();
  } else {
    const cleaned = normalizeApiUrl(url);
    await setSecureItem(CUSTOM_API_URL_KEY, cleaned);
    activeBaseUrl = cleaned;
  }
  API.defaults.baseURL = activeBaseUrl;
  return activeBaseUrl;
}

type UnauthorizedListener = () => void;
const unauthorizedListeners = new Set<UnauthorizedListener>();

export function onSessionExpired(listener: UnauthorizedListener): () => void {
  unauthorizedListeners.add(listener);
  return () => {
    unauthorizedListeners.delete(listener);
  };
}

function notifySessionExpired() {
  unauthorizedListeners.forEach((fn) => fn());
}

const API = axios.create({
  baseURL: activeBaseUrl,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

API.interceptors.request.use(
  async (config: InternalAxiosRequestConfig) => {
    config.baseURL = activeBaseUrl;
    const token = await getSecureItem(TOKEN_KEY);
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

interface RetryableConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

let isRefreshing = false;
let refreshWaitQueue: Array<{
  resolve: (token: string) => void;
  reject: (err: unknown) => void;
}> = [];

function flushRefreshQueue(err: unknown, token: string | null) {
  refreshWaitQueue.forEach((p) => {
    if (err || !token) {
      p.reject(err);
    } else {
      p.resolve(token);
    }
  });
  refreshWaitQueue = [];
}

API.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as RetryableConfig | undefined;
    const url = originalRequest?.url || '';

    const isAuthRoute =
      url.includes('/auth/login') ||
      url.includes('/auth/register') ||
      url.includes('/auth/forgot-password') ||
      url.includes('/auth/reset-password') ||
      url.includes('/auth/refresh-token');

    if (error.response?.status === 401 && originalRequest && !originalRequest._retry && !isAuthRoute) {
      originalRequest._retry = true;

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          refreshWaitQueue.push({
            resolve: (newToken: string) => {
              if (originalRequest.headers) {
                originalRequest.headers.Authorization = `Bearer ${newToken}`;
              }
              resolve(API(originalRequest));
            },
            reject,
          });
        });
      }

      isRefreshing = true;
      try {
        const refreshToken = await getSecureItem(REFRESH_TOKEN_KEY);
        if (!refreshToken) {
          throw new Error('No refresh token available');
        }
        const res = await axios.post(`${activeBaseUrl}/auth/refresh-token`, { refreshToken }, { timeout: 30000 });
        const newToken = res.data?.token;
        const newRefresh = res.data?.refreshToken;
        if (!newToken) {
          throw new Error('Token refresh failed');
        }
        await setSecureItem(TOKEN_KEY, newToken);
        if (newRefresh) {
          await setSecureItem(REFRESH_TOKEN_KEY, newRefresh);
        }
        flushRefreshQueue(null, newToken);
        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${newToken}`;
        }
        return API(originalRequest);
      } catch (refreshErr) {
        flushRefreshQueue(refreshErr, null);
        const status = (refreshErr as AxiosError)?.response?.status;
        const isMissingRefresh =
          refreshErr instanceof Error && refreshErr.message === 'No refresh token available';
        if (isMissingRefresh || status === 400 || status === 401 || status === 403) {
          await deleteSecureItem(TOKEN_KEY);
          await deleteSecureItem(REFRESH_TOKEN_KEY);
          await deleteSecureItem(USER_KEY);
          notifySessionExpired();
        }
        return Promise.reject(refreshErr);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  }
);

export default API;
