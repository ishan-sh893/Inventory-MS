import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import axiosInstance from '../services/axios';
import { getProfile } from '../lib/api';
import { setToken as setTokenInStore, clearToken as clearTokenInStore, getToken as getTokenFromStore } from '../services/tokenStore';

interface User {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface AuthContextType {
  token: string | null;
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  authVersion: number;
  login: (accessToken: string, options?: { user?: User }) => void;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [token, setToken] = useState<string | null>(getTokenFromStore());
  const [user, setUser] = useState<User | null>(null);
  const [authVersion, setAuthVersion] = useState(0);
  const [isLoading, setIsLoading] = useState(true);

  // On mount, attempt to refresh access token from httpOnly refresh cookie.
  useEffect(() => {
    let mounted = true;
    const init = async () => {
      try {
        const { data } = await axiosInstance.post<{ token: string }>('/auth/refresh', {}, { withCredentials: true } as any);
        if (!mounted) return;
        setTokenInStore(data.token);
        setToken(data.token);
        const prof = await getProfile();
        if (!mounted) return;
        setUser(prof);
      } catch (err) {
        // no-op; user not logged in or refresh failed
      } finally {
        if (mounted) setIsLoading(false);
      }
    };
    init();
    return () => {
      mounted = false;
    };
  }, []);

  const login = (accessToken: string, options?: { user?: User }) => {
    // Store access token in memory only. Server will set httpOnly refresh cookie.
    setTokenInStore(accessToken);
    setToken(accessToken);
    setAuthVersion((v) => v + 1);
    if (options?.user) setUser(options.user);
  };

  const logout = async () => {
    try {
      await axiosInstance.post('/auth/logout');
    } catch {
      /* still clear client session */
    }
    clearTokenInStore();
    setToken(null);
    setAuthVersion((v) => v + 1);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ token, user, isAuthenticated: !!token, isLoading, authVersion, login, logout }}>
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
