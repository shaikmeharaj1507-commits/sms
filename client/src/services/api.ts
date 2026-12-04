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
    const token = localStorage.getItem('token');
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    const selectedTenant = localStorage.getItem('super_admin_institution_id');
    if (selectedTenant && config.headers) {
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
        const refreshToken = localStorage.getItem('refreshToken');
        if (refreshToken) {
          const res = await axios.post(`${apiBaseURL}/auth/refresh-token`, { refreshToken });
          if (res.data?.token) {
            localStorage.setItem('token', res.data.token);
            originalRequest.headers.Authorization = `Bearer ${res.data.token}`;
            return API(originalRequest);
          }
        }
      } catch (refreshErr) {
        localStorage.removeItem('token');
        localStorage.removeItem('refreshToken');
        localStorage.removeItem('user');
        localStorage.removeItem('institution_branding');
        window.location.href = '/login';
      }
    }
    if (error.response?.status === 403 && error.response?.data?.code === 'INSTITUTION_SUSPENDED' && !isAuthRoute) {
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
