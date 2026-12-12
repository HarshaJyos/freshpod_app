"use client";

import React, { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  changePasswordAction,
  updateProfileAction,
} from "@/actions/auth.actions";
import { Users, Lock, Save } from "lucide-react";
import { toast } from "react-toastify";

export default function SettingsView() {
  const { user, setUser, userRole } = useAuth();
  const [activeTab, setActiveTab] = useState<"profile" | "security">("profile");
  const [loading, setLoading] = useState(false);

  const [profileData, setProfileData] = useState({
    name: user?.name || "",
    email: user?.email || "",
    phoneNumber: user?.phoneNumber || "",
    location: user?.location || "",
    razorpayKeyId: user?.razorpayKeyId || "",
    razorpayKeySecret: "",
  });

  const [securityData, setSecurityData] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const handleProfileUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const res = await updateProfileAction({
      name: profileData.name,
      phoneNumber: profileData.phoneNumber,
      location: profileData.location,
      razorpayKeyId: profileData.razorpayKeyId,
      razorpayKeySecret: profileData.razorpayKeySecret.trim() || undefined,
    });
    if (res.success) {
      toast.success("Profile updated successfully!");
      setUser(res.data);
      setProfileData((prev) => ({ ...prev, razorpayKeySecret: "" }));
    } else {
      toast.error(res.error);
    }
    setLoading(false);
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (securityData.newPassword !== securityData.confirmPassword) {
      toast.error("New passwords do not match!");
      return;
    }
    if (securityData.newPassword.length < 6) {
      toast.error("Password must be at least 6 characters!");
      return;
    }

    setLoading(true);
    const res = await changePasswordAction({
      oldPassword: securityData.currentPassword,
      newPassword: securityData.newPassword,
    });
    if (res.success) {
      toast.success("Password changed successfully!");
      setUser((prev) => (prev ? { ...prev, isFirstLogin: false } : prev));
      setSecurityData({
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      });
    } else {
      toast.error(res.error);
    }
    setLoading(false);
  };

  return (
    <div className="w-full p-4 md:p-6 bg-gray-50 min-h-screen">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-gray-900 tracking-tight">
          Portal Configurations
        </h1>
        <p className="text-gray-500 text-xs mt-1">
          Configure profile data, API key credentials, and security parameters
        </p>
      </div>

      <div className="bg-white border border-gray-200 overflow-hidden mb-6">
        <div className="flex border-b border-gray-200 overflow-x-auto bg-gray-50">
          <button
            onClick={() => setActiveTab("profile")}
            className={`px-5 py-3 text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === "profile"
                ? "text-blue-600 border-b-2 border-blue-600 bg-white"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            <Users size={14} /> Profile Settings
          </button>
          <button
            onClick={() => setActiveTab("security")}
            className={`px-5 py-3 text-xs font-bold transition-all flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${
              activeTab === "security"
                ? "text-blue-600 border-b-2 border-blue-600 bg-white"
                : "text-gray-500 hover:text-gray-700"
            }`}
          >
            <Lock size={14} /> Security &amp; Access
          </button>
        </div>

        <div className="p-6">
          {activeTab === "profile" && (
            <form
              onSubmit={handleProfileUpdate}
              className="max-w-2xl space-y-4"
            >
              <h2 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                Profile Information
              </h2>
              <div>
                <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  value={profileData.name}
                  onChange={(e) =>
                    setProfileData({ ...profileData, name: e.target.value })
                  }
                  className="w-full px-3 py-1.5 border border-gray-200 rounded text-xs focus:outline-none focus:border-blue-400"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">
                  Email Address (Read-only)
                </label>
                <input
                  type="email"
                  disabled
                  value={profileData.email}
                  className="w-full bg-gray-50 border border-gray-200 text-gray-400 rounded px-3 py-1.5 text-xs focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">
                  Phone Number (10 digits)
                </label>
                <input
                  type="text"
                  value={profileData.phoneNumber}
                  onChange={(e) =>
                    setProfileData({
                      ...profileData,
                      phoneNumber: e.target.value,
                    })
                  }
                  className="w-full px-3 py-1.5 border border-gray-200 rounded text-xs focus:outline-none focus:border-blue-400"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">
                  Region / Location
                </label>
                <input
                  type="text"
                  value={profileData.location}
                  onChange={(e) =>
                    setProfileData({ ...profileData, location: e.target.value })
                  }
                  className="w-full px-3 py-1.5 border border-gray-200 rounded text-xs focus:outline-none focus:border-blue-400"
                />
              </div>

              {(userRole === "dealership" || userRole === "customer") && (
                <div className="pt-4 border-t border-gray-200 mt-6 space-y-4">
                  <div>
                    <h3 className="font-bold text-[10px] text-gray-400 uppercase tracking-wider">
                      Razorpay Custom Credentials
                    </h3>
                    <p className="text-[10px] text-gray-400 mt-0.5">
                      Optional. Leave blank to use system default credentials.
                    </p>
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">
                      Razorpay Key ID
                    </label>
                    <input
                      type="text"
                      value={profileData.razorpayKeyId}
                      onChange={(e) =>
                        setProfileData({
                          ...profileData,
                          razorpayKeyId: e.target.value,
                        })
                      }
                      className="w-full px-3 py-1.5 border border-gray-200 rounded text-xs focus:outline-none focus:border-blue-400 font-mono"
                      placeholder="rzp_live_... (Optional)"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">
                      Razorpay Secret Key
                    </label>
                    <input
                      type="password"
                      value={profileData.razorpayKeySecret}
                      onChange={(e) =>
                        setProfileData({
                          ...profileData,
                          razorpayKeySecret: e.target.value,
                        })
                      }
                      className="w-full px-3 py-1.5 border border-gray-200 rounded text-xs focus:outline-none focus:border-blue-400 font-mono"
                      placeholder="•••••••• (Leave blank to keep current secret)"
                      autoComplete="new-password"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs px-4 py-2 rounded transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Save size={12} />{" "}
                {loading ? "Saving Changes..." : "Save Profile Settings"}
              </button>
            </form>
          )}

          {activeTab === "security" && (
            <form
              onSubmit={handlePasswordChange}
              className="max-w-2xl space-y-4"
            >
              <h2 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-2">
                Security Settings
              </h2>
              <div>
                <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">
                  Current Password *
                </label>
                <input
                  type="password"
                  value={securityData.currentPassword}
                  onChange={(e) =>
                    setSecurityData({
                      ...securityData,
                      currentPassword: e.target.value,
                    })
                  }
                  className="w-full px-3 py-1.5 border border-gray-200 rounded text-xs focus:outline-none focus:border-blue-400"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">
                  New Password *
                </label>
                <input
                  type="password"
                  value={securityData.newPassword}
                  onChange={(e) =>
                    setSecurityData({
                      ...securityData,
                      newPassword: e.target.value,
                    })
                  }
                  className="w-full px-3 py-1.5 border border-gray-200 rounded text-xs focus:outline-none focus:border-blue-400"
                  required
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1">
                  Confirm New Password *
                </label>
                <input
                  type="password"
                  value={securityData.confirmPassword}
                  onChange={(e) =>
                    setSecurityData({
                      ...securityData,
                      confirmPassword: e.target.value,
                    })
                  }
                  className="w-full px-3 py-1.5 border border-gray-200 rounded text-xs focus:outline-none focus:border-blue-400"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs px-4 py-2 rounded transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Lock size={12} />{" "}
                {loading ? "Updating Password..." : "Update Password"}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
