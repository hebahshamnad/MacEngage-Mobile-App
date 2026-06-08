import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import {
  API_BASE_URL,
  ADMIN_API_BASE_URL,
  setToken,
  setAdminToken,
  apiFetch,
} from '../constants/api';
import { registerPushTokenForCurrentUser } from '../lib/pushNotifications';
import { secureStorage } from '../lib/secureStorage';

export type UserRole = 'user' | 'admin';

interface AuthUser {
  id: number;
  email: string;
  role: UserRole;
}

type OtpResult = {
  success: boolean;
  error?: string;
  devOtp?: string;
  noAdminAccess?: boolean;
  requestedAdminAccess?: boolean;
};

interface AuthContextType {
  user: AuthUser | null;
  requestOtp: (email: string, role: UserRole) => Promise<OtpResult>;
  verifyOtp: (email: string, otp: string, role: UserRole) => Promise<OtpResult>;
  requestAdminAccess: (email: string) => Promise<OtpResult>;
  logout: () => Promise<void>;
  forceLogout: () => Promise<void>;
  isLoading: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);
const AUTH_USER_KEY = 'auth-user';
const AUTH_TOKEN_KEY = 'auth-token';
const AUTH_ADMIN_TOKEN_KEY = 'auth-admin-token';

function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

function getRoleFromUserPayload(payload: any, requestedRole: UserRole): UserRole {
  if (requestedRole === 'user') return 'user';
  if (payload?.admin === true) return 'admin';
  return 'user';
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    checkAuth();
  }, []);

  useEffect(() => {
    if (!user) return;
    void registerPushTokenForCurrentUser().catch((error) => {
      console.log('[push] token registration failed:', error);
    });
  }, [user?.id, user?.email]);

  const checkAuth = async () => {
    try {
      const storedUserRaw = await secureStorage.getItem(AUTH_USER_KEY);
      const storedToken = await secureStorage.getItem(AUTH_TOKEN_KEY);
      const storedAdminToken = await secureStorage.getItem(AUTH_ADMIN_TOKEN_KEY);

      if (!storedUserRaw) {
        setToken(null);
        setAdminToken(null);
        return;
      }

      let parsedUser: AuthUser | null = null;
      try {
        const candidate = JSON.parse(storedUserRaw) as AuthUser;
        if (candidate?.email && (candidate.role === 'user' || candidate.role === 'admin')) {
          parsedUser = candidate;
        }
      } catch {
        parsedUser = null;
      }

      if (!parsedUser) {
        await secureStorage.deleteItem(AUTH_USER_KEY);
        await secureStorage.deleteItem(AUTH_TOKEN_KEY);
        await secureStorage.deleteItem(AUTH_ADMIN_TOKEN_KEY);
        setToken(null);
        setAdminToken(null);
        return;
      }

      if (!storedToken) {
        await secureStorage.deleteItem(AUTH_USER_KEY);
        await secureStorage.deleteItem(AUTH_ADMIN_TOKEN_KEY);
        setToken(null);
        setAdminToken(null);
        return;
      }

      setToken(storedToken);
      setAdminToken(storedAdminToken || (parsedUser.role === 'admin' ? storedToken : null));

      const response = await fetch(`${API_BASE_URL}/api/auth/me`, {
        headers: {
          'x-auth-token': storedToken,
          Authorization: `Bearer ${storedToken}`,
        },
      });

      if (!response.ok) {
        await secureStorage.deleteItem(AUTH_USER_KEY);
        await secureStorage.deleteItem(AUTH_TOKEN_KEY);
        await secureStorage.deleteItem(AUTH_ADMIN_TOKEN_KEY);
        setToken(null);
        setAdminToken(null);
        return;
      }

      const data = await response.json();
      if (!data?.user?.email) {
        await secureStorage.deleteItem(AUTH_USER_KEY);
        await secureStorage.deleteItem(AUTH_TOKEN_KEY);
        await secureStorage.deleteItem(AUTH_ADMIN_TOKEN_KEY);
        setToken(null);
        setAdminToken(null);
        return;
      }

      const restoredUser: AuthUser = {
        id: Number(data.user.id || parsedUser.id || 0),
        email: String(data.user.email),
        role: parsedUser.role,
      };

      setUser(restoredUser);
      await secureStorage.setItem(AUTH_USER_KEY, JSON.stringify(restoredUser));
    } catch (error) {
      console.log('[auth] checkAuth error:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const requestOtp = async (email: string, role: UserRole): Promise<OtpResult> => {
    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail) {
      return { success: false, error: 'Please enter your email address.' };
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/request-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalizedEmail, role }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        return {
          success: false,
          error: data.error || 'Failed to send OTP.',
          noAdminAccess: Boolean(data.noAdminAccess),
          requestedAdminAccess: Boolean(data.requestedAdminAccess),
        };
      }

      return {
        success: true,
        devOtp: data.devOtp || '',
      };
    } catch {
      return { success: false, error: 'An error occurred while sending OTP. Please try again.' };
    }
  };

  const verifyOtp = async (email: string, otp: string, role: UserRole): Promise<OtpResult> => {
    const normalizedEmail = normalizeEmail(email);
    const otpValue = String(otp || '').trim().toUpperCase();
    if (!normalizedEmail) {
      return { success: false, error: 'Please enter your email address.' };
    }
    if (!/^[A-Z0-9]{6}$/.test(otpValue)) {
      return { success: false, error: 'Please enter a valid 6-character alphanumeric OTP.' };
    }

    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/verify-otp`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalizedEmail, otp: otpValue, role }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        return {
          success: false,
          error: data.error || 'Verification failed.',
          noAdminAccess: Boolean(data.noAdminAccess),
          requestedAdminAccess: Boolean(data.requestedAdminAccess),
        };
      }

      if (!data?.user || !data?.token) {
        return { success: false, error: 'Invalid response from server.' };
      }

      const resolvedRole = getRoleFromUserPayload(data.user, role);
      const loggedInUser: AuthUser = {
        id: Number(data.user.id || 0),
        email: String(data.user.email || normalizedEmail),
        role: resolvedRole,
      };

      await secureStorage.setItem(AUTH_TOKEN_KEY, data.token);
      setToken(data.token);

      if (resolvedRole === 'admin') {
        await secureStorage.setItem(AUTH_ADMIN_TOKEN_KEY, data.token);
        setAdminToken(data.token);
      } else {
        await secureStorage.deleteItem(AUTH_ADMIN_TOKEN_KEY);
        setAdminToken(null);
      }

      await secureStorage.setItem(AUTH_USER_KEY, JSON.stringify(loggedInUser));
      setUser(loggedInUser);

      return { success: true };
    } catch {
      return { success: false, error: 'An error occurred during verification. Please try again.' };
    }
  };

  const requestAdminAccess = async (email: string): Promise<OtpResult> => {
    const normalizedEmail = normalizeEmail(email);
    if (!normalizedEmail) {
      return { success: false, error: 'Please enter your email address.' };
    }

    try {
      const response = await fetch(`${ADMIN_API_BASE_URL}/api/auth/admin-access/request`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalizedEmail }),
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        return { success: false, error: data.error || 'Failed to request admin access.' };
      }

      return { success: true };
    } catch {
      return { success: false, error: 'Failed to request admin access.' };
    }
  };

  const logout = async () => {
    try {
      await apiFetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // ignore network errors on logout
    } finally {
      await secureStorage.deleteItem(AUTH_TOKEN_KEY);
      await secureStorage.deleteItem(AUTH_ADMIN_TOKEN_KEY);
      await secureStorage.deleteItem(AUTH_USER_KEY);
      setToken(null);
      setAdminToken(null);
      setUser(null);
    }
  };

  const forceLogout = async () => {
    await secureStorage.deleteItem(AUTH_TOKEN_KEY);
    await secureStorage.deleteItem(AUTH_ADMIN_TOKEN_KEY);
    await secureStorage.deleteItem(AUTH_USER_KEY);
    setToken(null);
    setAdminToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{ user, requestOtp, verifyOtp, requestAdminAccess, logout, forceLogout, isLoading }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
