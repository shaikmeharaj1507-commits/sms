import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { WEB_ONLY_ROLES, type InstitutionBranding, type StudentType, type User, type UserRole } from '../types';
import API, {
  TOKEN_KEY,
  REFRESH_TOKEN_KEY,
  USER_KEY,
  STUDENT_TYPE_KEY,
  hydrateCustomApiUrl,
  onSessionExpired,
} from '../services/api';
import { deleteSecureItem, getSecureItem, setSecureItem } from '../services/storage';

interface RegisterPayload {
  name: string;
  email: string;
  password: string;
  role: UserRole;
  phone?: string;
  institutionCode?: string;
  institutionId?: string;
}

interface RegisterResult {
  pendingApproval?: boolean;
  message?: string;
  user?: User;
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  studentType: StudentType;
  institutionName: string;
  institutionBranding: InstitutionBranding | null;
  academicYear: string;
  isAuthenticated: boolean;
  loading: boolean;
  login: (email: string, password: string, portal?: 'PARENT', rememberSession?: boolean) => Promise<User>;
  registerUser: (data: RegisterPayload) => Promise<RegisterResult>;
  updateUser: (updatedFields: Partial<User>) => Promise<void>;
  setStudentTypeMode: (type: StudentType) => Promise<void>;
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [studentType, setStudentType] = useState<StudentType>('');
  const [institutionName, setInstitutionName] = useState<string>('Campus Institution');
  const [institutionBranding, setInstitutionBranding] = useState<InstitutionBranding | null>(null);
  const [academicYear, setAcademicYear] = useState<string>('');
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(async () => {
    setUser(null);
    setToken(null);
    setInstitutionBranding(null);
    setInstitutionName('Campus Institution');
    await Promise.all([
      deleteSecureItem(TOKEN_KEY),
      deleteSecureItem(REFRESH_TOKEN_KEY),
      deleteSecureItem(USER_KEY),
      deleteSecureItem(STUDENT_TYPE_KEY),
    ]);
  }, []);

  const syncInstitutionBranding = useCallback(async (seedBranding?: InstitutionBranding | null) => {
    if (seedBranding?.name) {
      setInstitutionBranding(seedBranding);
      setInstitutionName(seedBranding.name);
      if (seedBranding.academicYear) setAcademicYear(seedBranding.academicYear);
    }
    try {
      const res = await API.get('/admin/settings');
      const s = res.data?.data;
      const b = res.data?.branding as InstitutionBranding | undefined;
      if (b) {
        setInstitutionBranding(b);
        if (b.name) setInstitutionName(b.name);
        if (b.academicYear) setAcademicYear(b.academicYear);
      } else if (s) {
        const fallbackBranding: InstitutionBranding = {
          name: s.institutionName || seedBranding?.name || 'Campus Institution',
          code: s.institutionCode || seedBranding?.code || '',
          logo: s.logo || seedBranding?.logo || '',
          affiliation: s.affiliation || '',
          address: s.address || '',
          phone: s.contactPhone || '',
          email: s.contactEmail || '',
          academicYear: s.academicYear || '',
          currencySymbol: s.currencySymbol || '₹',
          receiptFooterNote: s.receiptFooterNote,
          signatureLabel: s.signatureLabel,
        };
        setInstitutionBranding(fallbackBranding);
        if (fallbackBranding.name) setInstitutionName(fallbackBranding.name);
        if (fallbackBranding.academicYear) setAcademicYear(fallbackBranding.academicYear);
      }
    } catch {
      // Keep default fallback when offline
    }
  }, []);

  const syncStudentResidency = useCallback(async (role?: UserRole) => {
    if (role !== 'STUDENT' && role !== 'PARENT') return;
    try {
      const res = await API.get('/students/me');
      const value = res.data?.student?.studentType;
      const resolvedType: StudentType = value === 'Hostel' || value === 'Day Scholar' ? value : '';
      setStudentType(resolvedType);
      if (resolvedType) await setSecureItem(STUDENT_TYPE_KEY, resolvedType);
      else await deleteSecureItem(STUDENT_TYPE_KEY);
    } catch {
      // Keep previously persisted studentType if offline
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    const bootstrap = async () => {
      try {
        await hydrateCustomApiUrl();
        const [savedToken, savedUserJson] = await Promise.all([
          getSecureItem(TOKEN_KEY),
          getSecureItem(USER_KEY),
        ]);

        if (!mounted) return;
        setStudentType('');

        if (savedToken) {
          if (savedUserJson) {
            try {
              const parsed = JSON.parse(savedUserJson) as User;
              if (WEB_ONLY_ROLES.includes(parsed.role)) {
                await clearSession();
                return;
              }
              setUser(parsed);
            } catch {}
          }
          setToken(savedToken);

          try {
            const meRes = await API.get('/auth/me');
            const freshUser = meRes.data?.user as User | undefined;
            const latestToken = await getSecureItem(TOKEN_KEY);
            if (mounted && latestToken) {
              setToken(latestToken);
            }
            if (mounted && freshUser) {
              if (WEB_ONLY_ROLES.includes(freshUser.role)) {
                await clearSession();
                return;
              }
              setUser(freshUser);
              await setSecureItem(USER_KEY, JSON.stringify(freshUser));
              await Promise.all([
                syncStudentResidency(freshUser.role),
                syncInstitutionBranding(meRes.data?.institution || freshUser.institution || null),
              ]);
            }
          } catch (err: unknown) {
            const status = (err as { response?: { status?: number } })?.response?.status;
            if (status === 401 || status === 403) {
              await clearSession();
            }
          }
        }
      } finally {
        if (mounted) setLoading(false);
      }
    };

    bootstrap();
    const unsubscribe = onSessionExpired(() => {
      clearSession();
    });

    return () => {
      mounted = false;
      unsubscribe();
    };
  }, [clearSession, syncInstitutionBranding, syncStudentResidency]);

  const login = async (
    email: string,
    password: string,
    portal?: 'PARENT',
    rememberSession = true
  ): Promise<User> => {
    const res = await API.post('/auth/login', { email, password, portal, rememberSession });
    const loggedUser: User = res.data.user;

    if (WEB_ONLY_ROLES.includes(loggedUser.role)) {
      await clearSession();
      throw new Error(
        'Super Admin and Admin portals are available on the Edu Sync AI Web Dashboard only.'
      );
    }

    const accessToken: string = res.data.token;
    const refreshToken: string = res.data.refreshToken;

    await setSecureItem(TOKEN_KEY, accessToken);
    if (rememberSession && refreshToken) {
      await setSecureItem(REFRESH_TOKEN_KEY, refreshToken);
    } else {
      await deleteSecureItem(REFRESH_TOKEN_KEY);
    }
    await setSecureItem(USER_KEY, JSON.stringify(loggedUser));

    setToken(accessToken);
    setUser(loggedUser);
    await Promise.all([
      syncStudentResidency(loggedUser.role),
      syncInstitutionBranding(res.data?.institution || loggedUser.institution || null),
    ]);

    return loggedUser;
  };

  const registerUser = async (data: RegisterPayload): Promise<RegisterResult> => {
    if (WEB_ONLY_ROLES.includes(data.role)) {
      throw new Error(
        'Super Admin and Admin accounts can only be used on the Edu Sync AI Web Dashboard.'
      );
    }

    const res = await API.post('/auth/register', data);
    if (res.data?.pendingApproval || !res.data?.token) {
      return {
        pendingApproval: Boolean(res.data?.pendingApproval),
        message: res.data?.message || 'Your account request was sent for institution approval.',
      };
    }
    const registeredUser: User = res.data.user;

    if (WEB_ONLY_ROLES.includes(registeredUser.role)) {
      await clearSession();
      throw new Error(
        'Super Admin and Admin portals are available on the Edu Sync AI Web Dashboard only.'
      );
    }

    const accessToken: string = res.data.token;
    const refreshToken: string = res.data.refreshToken;

    await setSecureItem(TOKEN_KEY, accessToken);
    if (refreshToken) await setSecureItem(REFRESH_TOKEN_KEY, refreshToken);
    await setSecureItem(USER_KEY, JSON.stringify(registeredUser));

    setToken(accessToken);
    setUser(registeredUser);
    await Promise.all([
      syncStudentResidency(registeredUser.role),
      syncInstitutionBranding(res.data?.institution || registeredUser.institution || null),
    ]);

    return { pendingApproval: false, user: registeredUser, message: res.data?.message };
  };

  const updateUser = async (updatedFields: Partial<User>) => {
    setUser((prev) => {
      if (!prev) return null;
      const updated = { ...prev, ...updatedFields };
      setSecureItem(USER_KEY, JSON.stringify(updated));
      return updated;
    });
  };

  const setStudentTypeMode = async (type: StudentType) => {
    setStudentType(type);
    if (type) await setSecureItem(STUDENT_TYPE_KEY, type);
    else await deleteSecureItem(STUDENT_TYPE_KEY);
  };

  const refreshProfile = async () => {
    const res = await API.get('/auth/me');
    if (res.data?.user) {
      if (WEB_ONLY_ROLES.includes(res.data.user.role)) {
        await clearSession();
        return;
      }
      setUser(res.data.user);
      await setSecureItem(USER_KEY, JSON.stringify(res.data.user));
      await Promise.all([
        syncStudentResidency(res.data.user.role),
        syncInstitutionBranding(),
      ]);
    }
  };

  const logout = async () => {
    try {
      await API.post('/auth/logout');
    } catch {
      // Local sign-out still succeeds when the API is unavailable.
    }
    await clearSession();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        studentType,
        institutionName,
        institutionBranding,
        academicYear,
        isAuthenticated: !!user && !!token,
        loading,
        login,
        registerUser,
        updateUser,
        setStudentTypeMode,
        refreshProfile,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextType {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
