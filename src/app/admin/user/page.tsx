"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  getUsersAction,
  createUserAction,
  updateUserAction,
  deleteUserAction,
} from "@/actions/user.actions";
import { getMachinesAction } from "@/actions/machine.actions";
import { useResizableColumns } from "@/hooks/useResizableColumns";
import {
  UserPlus,
  Edit2,
  Trash2,
  Cpu,
  X,
  Search,
  MapPin,
} from "lucide-react";
import { toast } from "react-toastify";

export default function AdminUsersPage() {
  const [users, setUsers] = useState<any[]>([]);
  const [machines, setMachines] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const { widths, startResize } = useResizableColumns([
    60, 240, 110, 160, 240, 100,
  ]);
  const [rowPadding, setRowPadding] = useState("py-2");

  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState<any>(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");

  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phoneNumber: "",
    location: "",
    state: "",
    country: "India",
    role: "customer" as "admin" | "dealership" | "customer" | "operator",
    assignedMachineIds: [] as string[],
    razorpayKeyId: "",
    razorpayKeySecret: "",
  });

  const fetchAll = useCallback(async () => {
    setLoading(true);
    const [uRes, mRes] = await Promise.all([
      getUsersAction(),
      getMachinesAction(),
    ]);
    if (uRes.success) setUsers(uRes.data || []);
    else toast.error(uRes.error);

    if (mRes.success) setMachines(mRes.data || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    void Promise.all([getUsersAction(), getMachinesAction()]).then(
      ([uRes, mRes]) => {
        if (uRes.success) setUsers(uRes.data || []);
        else toast.error(uRes.error);
        if (mRes.success) setMachines(mRes.data || []);
        setLoading(false);
      }
    );
  }, []);

  const resetForm = () => {
    setFormData({
      name: "",
      email: "",
      phoneNumber: "",
      location: "",
      state: "",
      country: "India",
      role: "customer",
      assignedMachineIds: [],
      razorpayKeyId: "",
      razorpayKeySecret: "",
    });
    setSelectedUser(null);
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await createUserAction(formData);
    if (res.success) {
      toast.success(res.message || "User created successfully!");
      setShowAddModal(false);
      resetForm();
      await fetchAll();
    } else {
      toast.error(res.error);
    }
  };

  const handleEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUser) return;
    const payload: Record<string, unknown> = {
      name: formData.name,
      phoneNumber: formData.phoneNumber,
      location: formData.location,
      state: formData.state,
      assignedMachineIds: formData.assignedMachineIds,
      razorpayKeyId: formData.razorpayKeyId,
    };
    if (formData.razorpayKeySecret.trim() !== "") {
      payload.razorpayKeySecret = formData.razorpayKeySecret.trim();
    }

    const res = await updateUserAction(selectedUser._id, payload);
    if (res.success) {
      toast.success(res.message || "User updated successfully!");
      setShowEditModal(false);
      resetForm();
      await fetchAll();
    } else {
      toast.error(res.error);
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (!confirm("Move this user to trash?")) return;
    const res = await deleteUserAction(userId);
    if (res.success) {
      toast.success(res.message || "User deleted!");
      await fetchAll();
    } else {
      toast.error(res.error);
    }
  };

  const openEditModal = (u: any) => {
    const userMachineIds = (u.assignedMachines || []).map((m: any) =>
      typeof m === "object" ? m._id : m
    );
    setSelectedUser(u);
    setFormData({
      name: u.name,
      email: u.email,
      phoneNumber: u.phoneNumber || "",
      location: u.location || "",
      state: u.state || "",
      country: u.country || "India",
      role: u.role,
      assignedMachineIds: userMachineIds,
      razorpayKeyId: u.razorpayKeyId || "",
      razorpayKeySecret: "",
    });
    setShowEditModal(true);
  };

  const toggleMachineAssignment = (machineId: string) => {
    setFormData((prev) => ({
      ...prev,
      assignedMachineIds: prev.assignedMachineIds.includes(machineId)
        ? prev.assignedMachineIds.filter((id) => id !== machineId)
        : [...prev.assignedMachineIds, machineId],
    }));
  };

  const getAvailableMachines = () => {
    if (formData.role === "admin") return [];
    return machines.filter((m) => {
      const unassigned = !m.dealership && !m.operatorId && !m.assignedTo;
      if (showEditModal && selectedUser) {
        const mine =
          m.assignedTo?.id === selectedUser._id ||
          m.dealership?.id === selectedUser._id ||
          m.operatorId?.id === selectedUser._id;
        return mine || unassigned;
      }
      return unassigned;
    });
  };

  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      u.location?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesRole = roleFilter === "all" || u.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  if (loading) {
    return (
      <div className="flex h-[80vh] items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-4 border-gray-200 border-t-blue-500" />
      </div>
    );
  }

  return (
    <div className="w-full p-4 md:p-6 bg-gray-50 min-h-screen">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900 tracking-tight">
            User Directory &amp; Directives
          </h1>
          <p className="text-gray-500 text-xs mt-1">
            Provision tenant users, configure merchant IDs, and assign hardware
            clusters
          </p>
        </div>
        <button
          onClick={() => {
            resetForm();
            setShowAddModal(true);
          }}
          className="px-3 py-1.5 bg-blue-600 text-white rounded text-xs font-semibold hover:bg-blue-700 flex items-center gap-1.5 cursor-pointer"
        >
          <UserPlus size={14} /> Add User
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 mb-4 items-center justify-between">
        <div className="relative w-full sm:max-w-xs">
          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400">
            <Search size={14} />
          </span>
          <input
            type="text"
            placeholder="Search by name, email..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 bg-white border border-gray-200 rounded text-xs focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-2">
          <select
            value={rowPadding}
            onChange={(e) => setRowPadding(e.target.value)}
            className="bg-white border border-gray-200 px-2 py-1.5 rounded text-xs cursor-pointer font-semibold text-gray-600"
          >
            <option value="py-1">Compact Height</option>
            <option value="py-2.5">Standard Height</option>
            <option value="py-4">Tall Height</option>
          </select>
          <span className="text-gray-400 text-xs font-semibold">
            Filter Role:
          </span>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="bg-white border border-gray-200 px-2.5 py-1.5 rounded text-xs cursor-pointer font-semibold text-gray-600"
          >
            <option value="all">All Roles</option>
            <option value="admin">Admin</option>
            <option value="dealership">Dealership</option>
            <option value="customer">Customer</option>
            <option value="operator">Operator</option>
          </select>
        </div>
      </div>

      <div className="bg-white border border-gray-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse table-fixed min-w-[800px]">
            <colgroup>
              {widths.map((w, i) => (
                <col key={i} style={{ width: w }} />
              ))}
            </colgroup>
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-gray-500 font-semibold text-[10px] uppercase tracking-wider select-none">
                {[
                  "S.No",
                  "User / Contact",
                  "Role",
                  "Location",
                  "Assigned Machines",
                  "Actions",
                ].map((label, i) => (
                  <th
                    key={label}
                    className={`py-2.5 px-4 relative ${
                      i < 5 ? "border-r border-gray-200" : "text-center"
                    } ${i === 2 ? "text-center" : ""}`}
                  >
                    {label}
                    <div
                      onMouseDown={(e) => startResize(i, e)}
                      className="absolute top-0 right-0 w-1 h-full cursor-col-resize hover:bg-blue-500/50"
                    />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {filteredUsers.length > 0 ? (
                filteredUsers.map((u, index) => (
                  <tr
                    key={u._id}
                    className="hover:bg-gray-50/50 transition-colors text-xs"
                  >
                    <td
                      className={`${rowPadding} px-4 border-r border-gray-200 font-mono text-gray-500`}
                    >
                      {index + 1}
                    </td>
                    <td
                      className={`${rowPadding} px-4 border-r border-gray-200`}
                    >
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full bg-blue-50 text-blue-600 flex items-center justify-center font-bold text-xs shrink-0">
                          {u.name?.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-gray-800 truncate">
                            {u.name}
                          </p>
                          <p className="text-[10px] text-gray-400 font-mono truncate">
                            {u.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td
                      className={`${rowPadding} px-4 border-r border-gray-200 text-center`}
                    >
                      <span
                        className={`inline-flex px-2 py-0.5 rounded text-[9px] font-bold uppercase ${
                          u.role === "admin"
                            ? "bg-red-50 text-red-700 border border-red-200"
                            : u.role === "dealership"
                            ? "bg-indigo-50 text-indigo-700 border border-indigo-200"
                            : u.role === "customer"
                            ? "bg-green-50 text-green-700 border border-green-200"
                            : "bg-yellow-50 text-yellow-700 border border-yellow-200"
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td
                      className={`${rowPadding} px-4 border-r border-gray-200 text-gray-600`}
                    >
                      {u.location ? (
                        <span className="flex items-center gap-1">
                          <MapPin size={10} className="text-gray-400" />{" "}
                          {u.location}
                        </span>
                      ) : (
                        "N/A"
                      )}
                    </td>
                    <td
                      className={`${rowPadding} px-4 border-r border-gray-200`}
                    >
                      <div className="flex flex-wrap gap-1">
                        {u.assignedMachines && u.assignedMachines.length > 0 ? (
                          u.assignedMachines.map((m: any, i: number) => (
                            <span
                              key={i}
                              className="inline-flex items-center gap-1 bg-gray-50 border border-gray-200 text-[9px] font-semibold px-1.5 py-0.5 rounded font-mono"
                            >
                              <Cpu size={9} className="text-gray-400" />{" "}
                              {typeof m === "object" ? m.machineId : m}
                            </span>
                          ))
                        ) : (
                          <span className="text-[10px] text-gray-400">
                            No assigned machines
                          </span>
                        )}
                      </div>
                    </td>
                    <td className={`${rowPadding} px-4 text-center`}>
                      <div className="flex gap-1.5 justify-center">
                        <button
                          onClick={() => openEditModal(u)}
                          className="p-1 border border-gray-200 hover:bg-gray-50 text-blue-600 rounded cursor-pointer"
                          title="Edit User"
                        >
                          <Edit2 size={12} />
                        </button>
                        <button
                          onClick={() => handleDeleteUser(u._id)}
                          className="p-1 border border-red-200 hover:bg-red-50 text-red-500 rounded cursor-pointer"
                          title="Delete User"
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-gray-400">
                    No users registered in the network
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit User Modal */}
      {(showAddModal || (showEditModal && selectedUser)) && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[2000] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-gray-100 flex justify-between items-center bg-gray-50">
              <h3 className="font-bold text-gray-900 flex items-center gap-2">
                {showAddModal ? <UserPlus size={16} /> : <Edit2 size={16} />}
                {showAddModal
                  ? "Add New Portal User"
                  : `Edit User ${selectedUser?.name}`}
              </h3>
              <button
                onClick={() => {
                  setShowAddModal(false);
                  setShowEditModal(false);
                }}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>
            <form
              onSubmit={showAddModal ? handleAddUser : handleEditUser}
              className="p-6 space-y-4 max-h-[75vh] overflow-y-auto"
            >
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    disabled={showEditModal}
                    value={formData.email}
                    onChange={(e) =>
                      setFormData({ ...formData, email: e.target.value })
                    }
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm disabled:bg-gray-50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    10-Digit Phone Number *
                  </label>
                  <input
                    type="tel"
                    required
                    pattern="[0-9]{10}"
                    value={formData.phoneNumber}
                    onChange={(e) =>
                      setFormData({ ...formData, phoneNumber: e.target.value })
                    }
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm"
                    placeholder="9900099000"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    Role *
                  </label>
                  <select
                    disabled={showEditModal}
                    value={formData.role}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        role: e.target.value as any,
                      })
                    }
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm disabled:bg-gray-50"
                  >
                    <option value="customer">Customer (Tenant)</option>
                    <option value="dealership">Dealership (Partner)</option>
                    <option value="operator">Operator (Sub-staff)</option>
                    <option value="admin">System Administrator</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    Hub Location
                  </label>
                  <input
                    type="text"
                    value={formData.location}
                    onChange={(e) =>
                      setFormData({ ...formData, location: e.target.value })
                    }
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    State / Province *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.state}
                    onChange={(e) =>
                      setFormData({ ...formData, state: e.target.value })
                    }
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    Razorpay Key ID
                  </label>
                  <input
                    type="text"
                    value={formData.razorpayKeyId}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        razorpayKeyId: e.target.value,
                      })
                    }
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    Razorpay Key Secret
                  </label>
                  <input
                    type="password"
                    value={formData.razorpayKeySecret}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        razorpayKeySecret: e.target.value,
                      })
                    }
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm"
                    placeholder="••••••••"
                    autoComplete="new-password"
                  />
                </div>
              </div>

              {formData.role !== "admin" && (
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-2">
                    Assign Kiosks (Click to Allocate)
                  </label>
                  <div className="border border-gray-200 rounded-xl p-3 grid grid-cols-2 gap-2 max-h-40 overflow-y-auto">
                    {getAvailableMachines().map((m) => {
                      const isAssigned = formData.assignedMachineIds.includes(
                        m._id
                      );
                      return (
                        <button
                          key={m._id}
                          type="button"
                          onClick={() => toggleMachineAssignment(m._id)}
                          className={`p-2 rounded-lg text-left text-xs border font-semibold flex items-center gap-1.5 cursor-pointer ${
                            isAssigned
                              ? "bg-blue-50 border-blue-200 text-blue-700"
                              : "bg-white border-gray-100 text-gray-600 hover:bg-gray-50"
                          }`}
                        >
                          <Cpu size={12} />
                          {m.machineId}
                        </button>
                      );
                    })}
                    {getAvailableMachines().length === 0 && (
                      <p className="text-xs text-gray-400 py-4 text-center col-span-2">
                        No unassigned kiosks available
                      </p>
                    )}
                  </div>
                </div>
              )}

              <div className="flex gap-3 justify-end pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => {
                    setShowAddModal(false);
                    setShowEditModal(false);
                  }}
                  className="px-4 py-2 border border-gray-200 rounded-xl text-sm font-semibold text-gray-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold cursor-pointer"
                >
                  {showAddModal ? "Save User" : "Update User"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
