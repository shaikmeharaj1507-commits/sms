import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import type { StudentType, User, UserRole } from '../types';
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
}

interface AuthContextType {
  user: User | null;
  token: string | null;
  studentType: StudentType;
  isAuthenticated: boolean;
  loading: boolean;
  login: (email: string, password: string, portal?: 'PARENT') => Promise<User>;
  registerUser: (data: RegisterPayload) => Promise<User>;
  updateUser: (updatedFields: Partial<User>) => Promise<void>;
  setStudentTypeMode: (type: StudentType) => Promise<void>;
  refreshProfile: () => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [studentType, setStudentType] = useState<StudentType>('Day Scholar');
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(async () => {
    setUser(null);
    setToken(null);
    await Promise.all([
      deleteSecureItem(TOKEN_KEY),
      deleteSecureItem(REFRESH_TOKEN_KEY),
      deleteSecureItem(USER_KEY),
      deleteSecureItem(STUDENT_TYPE_KEY),
    ]);
  }, []);

  const syncStudentResidency = useCallback(async (role?: UserRole) => {
    if (role !== 'STUDENT' && role !== 'PARENT') return;
    try {
      const res = await API.get('/students/me');
      const resolvedType = res.data?.student?.studentType === 'Hostel' ? 'Hostel' : 'Day Scholar';
      setStudentType(resolvedType);
      await setSecureItem(STUDENT_TYPE_KEY, resolvedType);
    } catch {
      // Keep previously persisted studentType if offline
    }
  }, []);

  useEffect(() => {
    let mounted = true;

    const bootstrap = async () => {
      try {
        await hydrateCustomApiUrl();
        const [savedToken, savedUserJson, savedStudentType] = await Promise.all([
          getSecureItem(TOKEN_KEY),
          getSecureItem(USER_KEY),
          getSecureItem(STUDENT_TYPE_KEY),
        ]);

        if (!mounted) return;
        if (savedStudentType === 'Hostel' || savedStudentType === 'Day Scholar') {
          setStudentType(savedStudentType);
        }

        if (savedToken) {
          setToken(savedToken);
          if (savedUserJson) {
            try {
              setUser(JSON.parse(savedUserJson));
            } catch {}
          }
          try {
            const meRes = await API.get('/auth/me');
            const freshUser = meRes.data?.user as User | undefined;
            if (mounted && freshUser) {
              setUser(freshUser);
              await setSecureItem(USER_KEY, JSON.stringify(freshUser));
              await syncStudentResidency(freshUser.role);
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
  }, [clearSession, syncStudentResidency]);

  const login = async (email: string, password: string, portal?: 'PARENT'): Promise<User> => {
    const res = await API.post('/auth/login', { email, password, portal });
    const loggedUser: User = res.data.user;
    const accessToken: string = res.data.token;
    const refreshToken: string = res.data.refreshToken;

    await setSecureItem(TOKEN_KEY, accessToken);
    if (refreshToken) await setSecureItem(REFRESH_TOKEN_KEY, refreshToken);
    await setSecureItem(USER_KEY, JSON.stringify(loggedUser));

    setToken(accessToken);
    setUser(loggedUser);
    await syncStudentResidency(loggedUser.role);

    return loggedUser;
  };

  const registerUser = async (data: RegisterPayload): Promise<User> => {
    const res = await API.post('/auth/register', data);
    const registeredUser: User = res.data.user;
    const accessToken: string = res.data.token;
    const refreshToken: string = res.data.refreshToken;

    await setSecureItem(TOKEN_KEY, accessToken);
    if (refreshToken) await setSecureItem(REFRESH_TOKEN_KEY, refreshToken);
    await setSecureItem(USER_KEY, JSON.stringify(registeredUser));

    setToken(accessToken);
    setUser(registeredUser);
    await syncStudentResidency(registeredUser.role);

    return registeredUser;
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
    await setSecureItem(STUDENT_TYPE_KEY, type);
  };

  const refreshProfile = async () => {
    const res = await API.get('/auth/me');
    if (res.data?.user) {
      setUser(res.data.user);
      await setSecureItem(USER_KEY, JSON.stringify(res.data.user));
      await syncStudentResidency(res.data.user.role);
    }
  };

  const logout = async () => {
    await clearSession();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        studentType,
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
