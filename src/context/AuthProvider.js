"use client";


import { login as loginService, logout as logoutService } from "@/services/auth";


import {
  createContext,
  useContext,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";

import { useRouter } from "next/navigation";
import { firstAccessiblePage } from "@/app/components/ui/admin-navigation";
import { clearSession, getToken, saveSession } from "@/lib/session";

const AuthContext = createContext(null);
const API_BASE_URL = (process.env.NEXT_PUBLIC_BASE_URL || "").replace(/\/+$/, "");

export function AuthProvider({ children }) {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const refreshMe = useCallback(async () => {
    const token = getToken();
    if (!token || !API_BASE_URL) {
      setUser(null);
      setLoading(false);
      return null;
    }

    const response = await fetch(`${API_BASE_URL}/api/admin/me`, {
      headers: { Authorization: `Bearer ${token}` },
      cache: "no-store",
    });
    const data = await response.json();
    if (!response.ok || data.success !== true || !data.user) {
      if (response.status === 401 || response.status === 403) clearSession();
      setUser(null);
      setLoading(false);
      throw new Error(data.message || "Could not verify admin permissions.");
    }

    saveSession(token, data.user);
    setUser(data.user);
    setLoading(false);
    return data.user;
  }, []);

  useEffect(() => {
    let active = true;
    Promise.resolve()
      .then(() => refreshMe())
      .catch((error) => {
        console.error("Admin session verification failed:", error.message);
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [refreshMe]);

  // ---------------------------------------
  // Login
  // ---------------------------------------

async function login(email, password) {
  try {
    await loginService(email, password);
    const user = await refreshMe();
    router.replace(firstAccessiblePage(user));

    return {
      success: true,
    };
  } catch (err) {
    return {
      success: false,
      message: err.message,
    };
  }
}

  // ---------------------------------------
  // Logout
  // ---------------------------------------

async function logout() {
  logoutService();
  setUser(null);
  router.replace("/login");
}

  const value = useMemo(
    () => ({
      user,
      loading,
      login,
      logout,
      refreshMe,
      hasPermission: (permission) =>
        user?.role === "SUPER_ADMIN" || user?.permissions?.includes(permission) || false,
      isAuthenticated: !!user && !!getToken(),
    }),
    [user, loading, refreshMe]
  );

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used inside AuthProvider"
    );
  }

  return context;
}