"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import Sidebar from "./Sidebar";
import Header from "./Header";
import { AlertTriangle } from "lucide-react";

export default function DashboardShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isAuthenticated, userRole, user, loading } = useAuth();
  const pathname = usePathname();
  const router = useRouter();

  const isAuthPage = pathname === "/login" || pathname === "/unauthorized";
  const isLandingPage = pathname === "/";
  const isDashboardRoute =
    pathname.startsWith("/admin") ||
    pathname.startsWith("/dealership") ||
    pathname.startsWith("/customer") ||
    pathname.startsWith("/operator");

  useEffect(() => {
    if (loading) return;

    if (isDashboardRoute) {
      if (!isAuthenticated) {
        router.replace("/login");
        return;
      }

      if (pathname.startsWith("/admin") && userRole !== "admin") {
        router.replace("/unauthorized");
      } else if (pathname.startsWith("/dealership") && userRole !== "dealership") {
        router.replace("/unauthorized");
      } else if (pathname.startsWith("/customer") && userRole !== "customer") {
        router.replace("/unauthorized");
      } else if (pathname.startsWith("/operator") && userRole !== "operator") {
        router.replace("/unauthorized");
      }
    }
  }, [loading, isAuthenticated, userRole, pathname, router, isDashboardRoute]);

  if (loading && isDashboardRoute) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F9FE] text-gray-500 font-sans font-medium">
        <div className="flex flex-col items-center gap-3">
          <div className="h-8 w-8 animate-spin rounded-full border-4 border-gray-200 border-t-blue-500" />
          <span>Verifying Credentials...</span>
        </div>
      </div>
    );
  }

  if (isLandingPage || isAuthPage) {
    return <>{children}</>;
  }

  const showNav = isAuthenticated && isDashboardRoute;

  return (
    <div className="min-h-screen bg-gray-50 text-gray-800 font-sans">
      {showNav && <Sidebar />}
      {showNav && <Header />}
      <main className={showNav ? "lg:pl-72 pt-20" : ""}>
        {showNav && user?.isFirstLogin && !pathname.endsWith("/settings") && (
          <div className="mx-4 md:mx-6 mt-4 p-3 bg-amber-50 border border-amber-200 rounded-lg flex items-center justify-between gap-4 text-xs text-amber-900">
            <div className="flex items-center gap-2">
              <AlertTriangle size={15} className="text-amber-600 shrink-0" />
              <span>
                You are using your initial default password. Please change your password for security.
              </span>
            </div>
            <Link
              href={`/${userRole}/settings`}
              className="px-3 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded font-semibold shrink-0"
            >
              Change Password
            </Link>
          </div>
        )}
        {children}
      </main>
    </div>
  );
}
