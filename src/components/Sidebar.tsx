"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import {
  LayoutGrid,
  ShieldCheck,
  Users,
  BarChart3,
  Activity,
  Settings,
  LogOut,
  Menu as MenuIcon,
  X,
  Clock,
  FileText,
  CreditCard,
  LucideIcon,
  Trash2,
  Cpu,
  MessageSquareWarning,
} from "lucide-react";

interface MenuItem {
  path: string;
  name: string;
  icon: LucideIcon;
}

export default function Sidebar() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout, userRole } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  const toggleMobileSidebar = () => setMobileOpen((prev) => !prev);

  const handleLogout = async () => {
    await logout();
    router.replace("/login");
  };

  const adminMenuItems: MenuItem[] = [
    { path: "/admin", name: "Overview", icon: LayoutGrid },
    { path: "/admin/machine", name: "Machines", icon: ShieldCheck },
    { path: "/admin/user", name: "User Directory", icon: Users },
    { path: "/admin/analytics", name: "Analytics", icon: BarChart3 },
    { path: "/admin/health", name: "System Health", icon: Activity },
    { path: "/admin/payments", name: "Payments", icon: CreditCard },
    { path: "/admin/reports", name: "Support Tickets", icon: MessageSquareWarning },
    { path: "/admin/firmware", name: "Firmware OTA", icon: Cpu },
    { path: "/admin/trash", name: "Trash Bin", icon: Trash2 },
    { path: "/admin/settings", name: "Settings", icon: Settings },
  ];

  const dealershipMenuItems: MenuItem[] = [
    { path: "/dealership", name: "Dashboard", icon: LayoutGrid },
    { path: "/dealership/machines", name: "My Machines", icon: ShieldCheck },
    { path: "/dealership/users", name: "Customers", icon: Users },
    { path: "/dealership/analytics", name: "Analytics", icon: BarChart3 },
    { path: "/dealership/payments", name: "Payments", icon: CreditCard },
    { path: "/dealership/settings", name: "Settings", icon: Settings },
  ];

  const customerMenuItems: MenuItem[] = [
    { path: "/customer", name: "Overview", icon: LayoutGrid },
    { path: "/customer/machines", name: "My Machines", icon: ShieldCheck },
    { path: "/customer/reports", name: "Reports", icon: FileText },
    { path: "/customer/analytics", name: "Analytics", icon: BarChart3 },
    { path: "/customer/payments", name: "Payments", icon: CreditCard },
    { path: "/customer/settings", name: "Settings", icon: Settings },
  ];

  const operatorMenuItems: MenuItem[] = [
    { path: "/operator", name: "Dashboard", icon: LayoutGrid },
    { path: "/operator/machines", name: "My Machines", icon: ShieldCheck },
    { path: "/operator/history", name: "History", icon: Clock },
    { path: "/operator/payments", name: "Payments", icon: CreditCard },
    { path: "/operator/settings", name: "Settings", icon: Settings },
  ];

  const menuItems: MenuItem[] = (() => {
    switch (userRole) {
      case "admin":
        return adminMenuItems;
      case "dealership":
        return dealershipMenuItems;
      case "customer":
        return customerMenuItems;
      case "operator":
        return operatorMenuItems;
      default:
        return [];
    }
  })();

  const getBrandSubtext = () => {
    switch (userRole) {
      case "admin":
        return "Admin Portal";
      case "dealership":
        return "Dealership Portal";
      case "customer":
        return "Customer Portal";
      case "operator":
        return "Operator Portal";
      default:
        return "Helmet Hygiene Partner";
    }
  };

  return (
    <>
      <button
        className="lg:hidden fixed top-4 left-4 z-[1001] bg-white p-2 rounded-md shadow-md border border-gray-100 text-gray-600 cursor-pointer"
        onClick={toggleMobileSidebar}
        aria-label="Toggle Menu"
      >
        {mobileOpen ? <X size={20} /> : <MenuIcon size={20} />}
      </button>

      <aside
        className={`fixed left-0 top-0 h-full z-[1000] bg-[#F8F9FE] w-72 border-r border-gray-100 transition-transform duration-300 ease-in-out flex flex-col ${
          mobileOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0"
        }`}
      >
        <div className="flex-1 overflow-y-auto select-none">
          <div className="flex items-center gap-4 px-8 py-8">
            <div className="w-11 h-11 flex items-center justify-center overflow-hidden rounded-xl shadow-lg shadow-blue-100 bg-white">
              <div className="w-full h-full bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center text-white font-extrabold text-base">
                FP
              </div>
            </div>
            <div>
              <h1 className="text-[#1A1C1E] font-bold text-xl tracking-tight leading-tight">
                Freshpod
              </h1>
              <p className="text-[#8E97A4] text-[10px] font-bold tracking-[0.1em] uppercase mt-0.5">
                {getBrandSubtext()}
              </p>
            </div>
          </div>

          {user && (
            <div className="px-6 mb-5">
              <div className="bg-white rounded-xl p-4 border border-gray-100">
                <p className="text-xs text-gray-500 font-medium">Logged in as</p>
                <p className="text-sm font-bold text-gray-900 mt-1 truncate">
                  {user.name}
                </p>
                <p className="text-xs text-gray-500 mt-0.5 truncate">
                  {user.email}
                </p>
                <div className="mt-2 inline-flex px-2 py-0.5 bg-blue-50 rounded-md">
                  <span className="text-[10px] font-bold text-blue-600 uppercase">
                    {user.role}
                  </span>
                </div>
              </div>
            </div>
          )}

          <nav className="px-6 space-y-1.5 pb-6">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isRootRole =
                item.path === `/${userRole}`;
              const isActive = isRootRole
                ? pathname === item.path
                : pathname === item.path || pathname.startsWith(`${item.path}/`);

              return (
                <Link
                  key={item.path}
                  href={item.path}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center gap-3.5 px-5 py-3.5 rounded-2xl transition-all duration-200 ${
                    isActive
                      ? "bg-white text-[#4D7CFF] shadow-sm shadow-blue-100/50 border border-gray-100"
                      : "text-[#8E97A4] hover:bg-gray-200/50 hover:text-[#5C6370]"
                  }`}
                >
                  <Icon size={20} />
                  <span className="font-semibold text-[14px]">{item.name}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="border-t border-gray-100/80 p-6 shrink-0 bg-[#F8F9FE]">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3.5 px-5 py-3.5 w-full rounded-2xl text-[#8E97A4] hover:bg-red-50 hover:text-red-500 transition-all duration-200 group cursor-pointer"
          >
            <LogOut
              size={20}
              className="group-hover:translate-x-1 transition-transform"
            />
            <span className="font-semibold text-[14px]">Logout</span>
          </button>
        </div>
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 bg-black/20 backdrop-blur-sm z-[999] lg:hidden"
          onClick={toggleMobileSidebar}
        />
      )}
    </>
  );
}
