import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { InstitutionBranding, User, UserRole } from '../types';
import API, { apiBaseURL, refreshWebSession, setAccessToken } from '../services/api';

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
  login: (email: string, password: string, portal?: string) => Promise<void>;
  registerUser: (data: RegisterPayload) => Promise<RegisterResult>;
  updateUser: (updatedFields: Partial<User>) => void;
  updateInstitutionBranding: (branding: Partial<InstitutionBranding>) => void;
  refreshInstitutionProfile: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    const savedUser = localStorage.getItem('user');
    return savedUser ? JSON.parse(savedUser) : null;
  });
  const [institution, setInstitution] = useState<InstitutionBranding | null>(() => {
    const saved = localStorage.getItem('institution_branding');
    if (saved) return JSON.parse(saved);
    const savedUser = localStorage.getItem('user');
    const parsedUser = savedUser ? JSON.parse(savedUser) : null;
    return parsedUser?.institution || null;
  });
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const persistBranding = (branding: InstitutionBranding | null | undefined) => {
    if (branding) {
      setInstitution(branding);
      localStorage.setItem('institution_branding', JSON.stringify(branding));
    } else {
      setInstitution(null);
      localStorage.removeItem('institution_branding');
    }
  };

  useEffect(() => {
    const checkAuth = async () => {
      if (token) {
        try {
          const res = await API.get('/auth/me');
          setUser(res.data.user);
          localStorage.setItem('user', JSON.stringify(res.data.user));
          persistBranding(res.data.institution || res.data.user?.institution || null);
        } catch (error) {
          await logout();
        }
      } else {
        try {
          const refreshedToken = await refreshWebSession();
          setToken(refreshedToken);
          const res = await API.get('/auth/me');
          setUser(res.data.user);
          localStorage.setItem('user', JSON.stringify(res.data.user));
          persistBranding(res.data.institution || res.data.user?.institution || null);
        } catch {
          setAccessToken(null);
          setUser(null);
          localStorage.removeItem('token');
          localStorage.removeItem('refreshToken');
          localStorage.removeItem('user');
          localStorage.removeItem('institution_branding');
        }
      }
      setLoading(false);
    };
    checkAuth();
  }, [token]);

  useEffect(() => {
    const onSettingsUpdated = (e: any) => {
      const detail = e?.detail;
      if (!detail) return;
      const merged: InstitutionBranding = {
        ...(institution || { name: 'Campus Institution', code: '' }),
        name: detail.institutionName || detail.name || institution?.name || 'Campus Institution',
        code: detail.institutionCode || detail.code || institution?.code || '',
        logo: detail.logo !== undefined ? detail.logo : institution?.logo,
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
  }, [institution]);

  const refreshInstitutionProfile = useCallback(async () => {
    if (!token) return;
    try {
      const res = await API.get('/auth/me');
      if (res.data?.user) {
        setUser(res.data.user);
        localStorage.setItem('user', JSON.stringify(res.data.user));
      }
      if (res.data?.institution || res.data?.user?.institution) {
        persistBranding(res.data.institution || res.data.user?.institution || null);
      }
    } catch {
      // Ignore silent refresh error
    }
  }, [token]);

  useEffect(() => {
    if (!token || !user || user.role === 'SUPER_ADMIN') return;
    const streamUrl = `${apiBaseURL.replace(/\/+$/, '')}/realtime/stream?token=${encodeURIComponent(token)}`;
    const es = new EventSource(streamUrl);
    es.onmessage = (evt) => {
      try {
        const parsed = JSON.parse(evt.data);
        if (parsed?.event === 'entitlements_updated') {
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

  const login = async (email: string, password: string, portal?: string) => {
    localStorage.removeItem('super_admin_institution_id');
    const res = await API.post('/auth/login', { email, password, portal });
    const loggedUser = res.data.user;
    const branding = res.data.institution || loggedUser?.institution || null;

    setToken(res.data.token);
    setUser(loggedUser);
    persistBranding(branding);

    setAccessToken(res.data.token);
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.setItem('user', JSON.stringify(loggedUser));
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

    setToken(res.data.token);
    setUser(registeredUser);
    persistBranding(branding);

    setAccessToken(res.data.token);
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.setItem('user', JSON.stringify(registeredUser));
    return { pendingActivation: false, message: res.data?.message };
  };

  const updateUser = (updatedFields: Partial<User>) => {
    setUser((prev) => {
      if (!prev) return null;
      const updated = { ...prev, ...updatedFields };
      localStorage.setItem('user', JSON.stringify(updated));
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
    setAccessToken(null);
    setUser(null);
    setToken(null);
    persistBranding(null);
    localStorage.removeItem('token');
    localStorage.removeItem('refreshToken');
    localStorage.removeItem('user');
    localStorage.removeItem('super_admin_institution_id');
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
