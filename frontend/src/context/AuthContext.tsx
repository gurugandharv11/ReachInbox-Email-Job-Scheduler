import React, { createContext, useContext, useState, useEffect } from 'react';
import { User } from '../types';
import { api } from '../services/api';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  loginWithGoogle: (credentialResponse: any) => Promise<void>;
  loginWithEmail: (email: string, pass: string) => Promise<void>;
  loginWithDemo: () => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

function parseJwt(token: string) {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      window
        .atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    return JSON.parse(jsonPayload);
  } catch (e) {
    return null;
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(localStorage.getItem('reachinbox_token'));
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const refreshUser = async () => {
    try {
      if (token) {
        const me = await api.getMe();
        setUser(me);
      }
    } catch (err) {
      console.warn('Failed to fetch user session:', err);
      // Auto-fallback to local storage demo session if available
      const savedUser = localStorage.getItem('reachinbox_user');
      if (savedUser) {
        setUser(JSON.parse(savedUser));
      }
    }
  };

  useEffect(() => {
    const initAuth = async () => {
      const savedToken = localStorage.getItem('reachinbox_token');
      const savedUser = localStorage.getItem('reachinbox_user');

      if (savedToken) {
        setToken(savedToken);
        if (savedUser) {
          setUser(JSON.parse(savedUser));
        }
        await refreshUser();
      }
      setIsLoading(false);
    };

    initAuth();
  }, [token]);

  const loginWithGoogle = async (credentialResponse: any) => {
    setIsLoading(true);
    try {
      const credential = credentialResponse.credential || credentialResponse;
      if (!credential) {
        throw new Error('Failed to acquire Google token credential');
      }

      const res = await api.loginWithGoogle(credential);
      setToken(res.token);
      setUser(res.user);
      localStorage.setItem('reachinbox_token', res.token);
      localStorage.setItem('reachinbox_user', JSON.stringify(res.user));
    } finally {
      setIsLoading(false);
    }
  };

  const loginWithEmail = async (email: string, pass: string) => {
    setIsLoading(true);
    try {
      const res = await api.loginWithEmail(email, pass);
      setToken(res.token);
      setUser(res.user);
      localStorage.setItem('reachinbox_token', res.token);
      localStorage.setItem('reachinbox_user', JSON.stringify(res.user));
    } finally {
      setIsLoading(false);
    }
  };

  const loginWithDemo = async () => {
    setIsLoading(true);
    try {
      const res = await api.loginWithDemo();
      setToken(res.token);
      setUser(res.user);
      localStorage.setItem('reachinbox_token', res.token);
      localStorage.setItem('reachinbox_user', JSON.stringify(res.user));
    } finally {
      setIsLoading(false);
    }
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('reachinbox_token');
    localStorage.removeItem('reachinbox_user');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: Boolean(token && user),
        isLoading,
        loginWithGoogle,
        loginWithEmail,
        loginWithDemo,
        logout,
        refreshUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
