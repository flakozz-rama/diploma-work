"use client";

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { authService, UserInfo } from '@/lib/services/auth.service';
import { storage } from '@/lib/storage';
import { loginOneSignal, logoutOneSignal } from '@/lib/onesignal';
import { toast } from 'sonner';

interface AuthContextType {
  user: UserInfo | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  loginWithGoogle: (idToken: string) => Promise<void>;
  loginWithApple: (identityToken: string) => Promise<void>;
  register: (email: string, password: string, firstName?: string, lastName?: string) => Promise<void>;
  logout: () => Promise<void>;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [loading, setLoading] = useState(false);

  // useEffect(() => {
  //   // Initialize storage first to load tokens into cache
  //   const initializeAuth = async () => {
  //     try {
  //       await storage.init();
  //       console.log('Storage initialized');

  //       // Don't check auth on public pages
  //       if (typeof window !== 'undefined') {
  //         const publicPaths = ['/login', '/register', '/forgot-password', '/reset-password'];
  //         const pathname = window.location.pathname;

  //         const isPublicPage = publicPaths.some(path =>
  //           pathname.startsWith(path)
  //         );

  //         if (!isPublicPage) {
  //           await checkAuth();
  //         } else {
  //           setLoading(false);
  //         }
  //       } else {
  //         setLoading(false);
  //       }
  //     } catch (error) {
  //       console.error('Auth init failed:', error);
  //       setLoading(false);
  //     }
  //   };

  //   initializeAuth();
  // }, []);

  const checkAuth = async () => {
    try {
      // Cookies are sent automatically, just try to get user info
      const userInfo = await authService.me();
      setUser(userInfo);
      await loginOneSignal(userInfo.id);
    } catch (error) {
      console.error('Auth check failed:', error);
      // User is not authenticated
    } finally {
      setLoading(false);
    }
  };

  const login = async (email: string, password: string) => {
    try {
      await authService.login({ email, password });
      // Cookies are set by backend, just get user info
      const userInfo = await authService.me();
      setUser(userInfo);
      await loginOneSignal(userInfo.id);
      toast.success('Successfully logged in!');
    } catch (error: any) {
      const message = error.response?.data?.message || 'Login failed';
      toast.error(message);
      throw error;
    }
  };

  const loginWithGoogle = async (idToken: string) => {
    try {
      await authService.loginWithGoogle({ idToken });
      const userInfo = await authService.me();
      setUser(userInfo);
      await loginOneSignal(userInfo.id);
      toast.success('Successfully logged in with Google!');
    } catch (error: any) {
      const message = error.response?.data?.message || 'Google login failed';
      toast.error(message);
      throw error;
    }
  };

  const loginWithApple = async (identityToken: string) => {
    try {
      await authService.loginWithApple({ identityToken });
      const userInfo = await authService.me();
      setUser(userInfo);
      await loginOneSignal(userInfo.id);
      toast.success('Successfully logged in with Apple!');
    } catch (error: any) {
      const message = error.response?.data?.message || 'Apple login failed';
      toast.error(message);
      throw error;
    }
  };

  const register = async (email: string, password: string, firstName?: string, lastName?: string) => {
    try {
      await authService.register({ email, password, firstName, lastName });
      // Cookies are set by backend, just get user info
      const userInfo = await authService.me();
      setUser(userInfo);
      await loginOneSignal(userInfo.id);
      toast.success('Successfully registered!');
    } catch (error: any) {
      const message = error.response?.data?.message || 'Registration failed';
      toast.error(message);
      throw error;
    }
  };

  const logout = async () => {
    try {
      await authService.logout();
      setUser(null);
      await logoutOneSignal();
      toast.success('Successfully logged out');
    } catch (error) {
      console.error('Logout failed:', error);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        loginWithGoogle,
        loginWithApple,
        register,
        logout,
        isAuthenticated: !!user,
      }}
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
