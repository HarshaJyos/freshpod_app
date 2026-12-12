"use client";

import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import type { SessionUser } from "@/server/auth/session";
import {
  getCurrentUserAction,
  loginAction,
  logoutAction,
} from "@/actions/auth.actions";

interface AuthContextType {
  user: SessionUser | null;
  loading: boolean;
  login: (
    email: string,
    password: string
  ) => Promise<{
    success: boolean;
    user?: SessionUser;
    role?: string;
    isFirstLogin?: boolean;
    error?: string;
  }>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  setUser: React.Dispatch<React.SetStateAction<SessionUser | null>>;
  isAuthenticated: boolean;
  userRole: SessionUser["role"] | undefined;
  isAdmin: boolean;
  isDealership: boolean;
  isCustomer: boolean;
  isOperator: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}

export function AuthProvider({
  children,
  initialUser = null,
}: {
  children: ReactNode;
  initialUser?: SessionUser | null;
}) {
  const [user, setUser] = useState<SessionUser | null>(initialUser);
  const [loading, setLoading] = useState<boolean>(initialUser === undefined);

  const refreshUser = useCallback(async () => {
    try {
      const res = await getCurrentUserAction();
      if (res.success) {
        setUser(res.data);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (initialUser) return;
    let active = true;
    void getCurrentUserAction()
      .then((res) => {
        if (!active) return;
        setUser(res.success ? res.data : null);
      })
      .catch(() => {
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialUser]);

  const login = async (email: string, password: string) => {
    const res = await loginAction({ email, password });
    if (res.success) {
      setUser(res.data.user);
      return {
        success: true,
        user: res.data.user,
        role: res.data.role,
        isFirstLogin: res.data.isFirstLogin,
      };
    }
    return { success: false, error: res.error };
  };

  const logout = async () => {
    await logoutAction();
    setUser(null);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        logout,
        refreshUser,
        setUser,
        isAuthenticated: !!user,
        userRole: user?.role,
        isAdmin: user?.role === "admin",
        isDealership: user?.role === "dealership",
        isCustomer: user?.role === "customer",
        isOperator: user?.role === "operator",
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
