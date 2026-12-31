"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";

import { useAuth } from "@/context/AuthProvider";
import { requiredPermissionForPath } from "@/app/components/ui/admin-navigation";
import { usePathname } from "next/navigation";

export default function ProtectedRoute({ children }) {
  const router = useRouter();
  const pathname = usePathname();
  const { loading, isAuthenticated, user, hasPermission, refreshMe } = useAuth();
  const [verifiedPath, setVerifiedPath] = useState(null);

  useEffect(() => {
    if (!loading && !isAuthenticated) {
      router.replace("/login");
    }
  }, [loading, isAuthenticated, router]);

  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let active = true;
    refreshMe()
      .then(() => {
        if (active) setVerifiedPath(pathname);
      })
      .catch((error) => console.error("Could not refresh admin access:", error.message));
    return () => {
      active = false;
    };
  }, [pathname, isAuthenticated, refreshMe]);

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return null;
  }

  if (verifiedPath !== pathname) {
    return (
      <div className="flex h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  const requiredPermission = requiredPermissionForPath(pathname);
  if (
    (requiredPermission && !hasPermission(requiredPermission)) ||
    (!requiredPermission && user?.role !== "SUPER_ADMIN")
  ) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <div className="rounded-xl border border-border bg-card p-8 text-center shadow-sm">
          <h1 className="text-lg font-semibold text-foreground">Access denied</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Your account does not have permission to view this page.
          </p>
        </div>
      </div>
    );
  }

  return children;
}