import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import type { InstitutionBranding, User, UserRole } from '../types';
import API, {
  apiBaseURL,
  clearWebSessionStorage,
  getStoredRefreshToken,
  isRememberSessionEnabled,
  persistRefreshToken,
  persistSessionJson,
  readSessionJson,
  refreshWebSession,
  setAccessToken,
  setRememberSessionPreference,
} from '../services/api';

interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  phone?: string;
  institutionCode?: string;
  institutionId?: string;
  institutionName?: string;
  gradeRange?: '1-10' | '1-5' | '5-10';
  planCode?: string;
  billingCycle?: 'MONTHLY' | 'YEARLY';
  setupKey?: string;
}

interface RegisterResult {
  pendingActivation?: boolean;
  pendingApproval?: boolean;
  message?: string;
}

interface AuthContextType {
  user: User | null;
  institution: InstitutionBranding | null;
  token: string | null;
  isAuthenticated: boolean;
  loading: boolean;
  login: (email: string, password: string, portal?: string, rememberSession?: boolean) => Promise<void>;
  registerUser: (data: RegisterPayload) => Promise<RegisterResult>;
  updateUser: (updatedFields: Partial<User>) => void;
  updateInstitutionBranding: (branding: Partial<InstitutionBranding>) => void;
  refreshInstitutionProfile: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => readSessionJson<User>('user'));
  const [institution, setInstitution] = useState<InstitutionBranding | null>(() => {
    const saved = readSessionJson<InstitutionBranding>('institution_branding');
    if (saved) return saved;
    const savedUser = readSessionJson<User>('user');
    return savedUser?.institution || null;
  });
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const rememberRef = useRef<boolean>(isRememberSessionEnabled());

  const persistBranding = useCallback((branding: InstitutionBranding | null | undefined, remember?: boolean) => {
    if (branding) {
      setInstitution(branding);
      persistSessionJson('institution_branding', branding, remember ?? rememberRef.current);
    } else {
      setInstitution(null);
      persistSessionJson('institution_branding', null, remember ?? rememberRef.current);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    const bootstrapAuth = async () => {
      // Skip hitting /auth/refresh-token when visitor has no saved session (avoids noisy 400 + preflight on / & /login)
      if (!getStoredRefreshToken() && !readSessionJson('user')) {
        if (mounted) setLoading(false);
        return;
      }
      try {
        const refreshedToken = await refreshWebSession();
        if (!mounted) return;
        setToken(refreshedToken);
        const res = await API.get('/auth/me');
        if (!mounted) return;
        const freshUser = res.data.user;
        const usePersistent = Boolean(localStorage.getItem('refreshToken') || localStorage.getItem('user')) || rememberRef.current;
        rememberRef.current = usePersistent;
        setUser(freshUser);
        persistSessionJson('user', freshUser, usePersistent);
        persistBranding(res.data.institution || freshUser?.institution || null, usePersistent);
      } catch (err: any) {
        if (!mounted) return;
        const status = err?.response?.status;
        // Only invalidate persisted session on explicit auth denial (400/401/403),
        // not on transient Render cold-start timeouts or offline network errors.
        if (status === 400 || status === 401 || status === 403 || !getStoredRefreshToken()) {
          clearWebSessionStorage();
          setUser(null);
          setToken(null);
          persistBranding(null);
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };
    void bootstrapAuth();

    const onStorageSync = (e: StorageEvent) => {
      if (e.key === 'user' && !e.newValue && !sessionStorage.getItem('user')) {
        setAccessToken(null);
        setUser(null);
        setToken(null);
        setInstitution(null);
      }
    };
    window.addEventListener('storage', onStorageSync);

    return () => {
      mounted = false;
      window.removeEventListener('storage', onStorageSync);
    };
  }, [persistBranding]);

  useEffect(() => {
    const onSettingsUpdated = (e: any) => {
      const detail = e?.detail;
      if (!detail) return;
      const merged: InstitutionBranding = {
        ...(institution || { name: 'Campus Institution', code: '' }),
        name: detail.institutionName || detail.name || institution?.name || 'Campus Institution',
        code: detail.institutionCode || detail.code || institution?.code || '',
        logo: detail.logo !== undefined ? detail.logo : institution?.logo,
        campusImage: detail.campusImage !== undefined ? detail.campusImage : institution?.campusImage,
        campusImageMeta: detail.campusImageMeta !== undefined ? detail.campusImageMeta : institution?.campusImageMeta,
        affiliation: detail.affiliation !== undefined ? detail.affiliation : institution?.affiliation,
        principalName: detail.principalName !== undefined ? detail.principalName : institution?.principalName,
        address: detail.address !== undefined ? detail.address : institution?.address,
        phone: detail.contactPhone !== undefined ? detail.contactPhone : (detail.phone ?? institution?.phone),
        email: detail.contactEmail !== undefined ? detail.contactEmail : (detail.email ?? institution?.email),
        website: detail.website !== undefined ? detail.website : institution?.website,
        academicYear: detail.academicYear || institution?.academicYear,
        currencySymbol: detail.currencySymbol || institution?.currencySymbol || '₹',
        receiptFooterNote: detail.receiptFooterNote !== undefined ? detail.receiptFooterNote : institution?.receiptFooterNote,
        signatureLabel: detail.signatureLabel !== undefined ? detail.signatureLabel : institution?.signatureLabel,
      };
      persistBranding(merged);
    };
    window.addEventListener('eduos_institution_settings_updated', onSettingsUpdated);
    return () => window.removeEventListener('eduos_institution_settings_updated', onSettingsUpdated);
  }, [institution, persistBranding]);

  const refreshInstitutionProfile = useCallback(async () => {
    try {
      const res = await API.get('/auth/me');
      if (res.data?.user) {
        setUser(res.data.user);
        persistSessionJson('user', res.data.user, rememberRef.current);
      }
      if (res.data?.institution || res.data?.user?.institution) {
        persistBranding(res.data.institution || res.data.user?.institution || null, rememberRef.current);
      }
    } catch {
      // Ignore silent refresh error
    }
  }, [persistBranding]);

  useEffect(() => {
    if (!token || !user || user.role === 'SUPER_ADMIN') return;
    const streamUrl = `${apiBaseURL.replace(/\/+$/, '')}/realtime/stream?token=${encodeURIComponent(token)}`;
    const es = new EventSource(streamUrl);
    es.onmessage = (evt) => {
      try {
        const parsed = JSON.parse(evt.data);
        if (parsed?.event === 'entitlements_updated' || parsed?.event === 'branding_updated') {
          if (!parsed.institutionId || String(parsed.institutionId) === String(user.institutionId || '')) {
            void refreshInstitutionProfile();
          }
        }
      } catch {
        // Ignore keepalive chunks
      }
    };
    const onFocus = () => void refreshInstitutionProfile();
    window.addEventListener('focus', onFocus);
    return () => {
      es.close();
      window.removeEventListener('focus', onFocus);
    };
  }, [token, user?.institutionId, user?.role, refreshInstitutionProfile]);

  const login = async (email: string, password: string, portal?: string, rememberSession = true) => {
    localStorage.removeItem('super_admin_institution_id');
    rememberRef.current = rememberSession;
    setRememberSessionPreference(rememberSession);

    const res = await API.post('/auth/login', { email, password, portal, rememberSession });
    const loggedUser = res.data.user;
    const branding = res.data.institution || loggedUser?.institution || null;

    setAccessToken(res.data.token);
    setToken(res.data.token);
    setUser(loggedUser);
    persistRefreshToken(res.data.refreshToken, rememberSession);
    persistSessionJson('user', loggedUser, rememberSession);
    persistBranding(branding, rememberSession);
    localStorage.removeItem('token');
  };

  const registerUser = async (data: RegisterPayload): Promise<RegisterResult> => {
    localStorage.removeItem('super_admin_institution_id');
    const res = await API.post('/auth/register', data);
    if (res.data?.pendingActivation || res.data?.pendingApproval || !res.data?.token) {
      return {
        pendingActivation: Boolean(res.data?.pendingActivation),
        pendingApproval: Boolean(res.data?.pendingApproval),
        message: res.data?.message || 'Registration submitted for institution approval.',
      };
    }

    const registeredUser = res.data.user;
    const branding = res.data.institution || registeredUser?.institution || null;
    rememberRef.current = true;
    setRememberSessionPreference(true);

    setAccessToken(res.data.token);
    setToken(res.data.token);
    setUser(registeredUser);
    persistRefreshToken(res.data.refreshToken, true);
    persistSessionJson('user', registeredUser, true);
    persistBranding(branding, true);
    localStorage.removeItem('token');
    return { pendingActivation: false, message: res.data?.message };
  };

  const updateUser = (updatedFields: Partial<User>) => {
    setUser((prev) => {
      if (!prev) return null;
      const updated = { ...prev, ...updatedFields };
      persistSessionJson('user', updated, rememberRef.current);
      return updated;
    });
  };

  const updateInstitutionBranding = (branding: Partial<InstitutionBranding>) => {
    const next: InstitutionBranding = {
      ...(institution || { name: 'Campus Institution', code: '' }),
      ...branding,
    };
    persistBranding(next);
  };

  const logout = async () => {
    const currentToken = token;
    if (currentToken) {
      await API.post('/auth/logout', {}, {
        headers: { Authorization: `Bearer ${currentToken}` },
      }).catch(() => undefined);
    }
    clearWebSessionStorage();
    setUser(null);
    setToken(null);
    setInstitution(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        institution,
        token,
        isAuthenticated: !!user,
        loading,
        login,
        registerUser,
        updateUser,
        updateInstitutionBranding,
        refreshInstitutionProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
