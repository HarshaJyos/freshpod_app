import type { Metadata } from "next";
import "./globals.css";
import { getSessionUser } from "@/server/auth/session";
import { AuthProvider } from "@/context/AuthContext";
import DashboardShell from "@/components/DashboardShell";
import { ToastProvider } from "@/components/ToastProvider";

export const metadata: Metadata = {
  title: "Freshpod Command Center",
  description: "Helmet Hygiene & Kiosk Telemetry SaaS Control Center",
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const initialUser = await getSessionUser({ allowCookieRefresh: false });

  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col bg-gray-50 text-gray-900">
        <AuthProvider initialUser={initialUser}>
          <DashboardShell>{children}</DashboardShell>
          <ToastProvider />
        </AuthProvider>
      </body>
    </html>
  );
}
