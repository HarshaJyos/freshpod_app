"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  getMachinesAction,
  createMachineAction,
  updateMachineAction,
  deleteMachineAction,
} from "@/actions/machine.actions";
import { getUsersAction, updateUserAction } from "@/actions/user.actions";
import { useResizableColumns } from "@/hooks/useResizableColumns";
import {
  Cpu,
  MapPin,
  Plus,
  Eye,
  Edit2,
  Trash2,
  User,
  X,
  Search,
  Filter,
} from "lucide-react";
import { toast } from "react-toastify";

export default function AdminMachinesPage() {
  const [machines, setMachines] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const { widths, startResize } = useResizableColumns([
    60, 160, 200, 120, 260, 110, 150,
  ]);
  const [rowPadding, setRowPadding] = useState("py-2.5");

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showDetailsModal, setShowDetailsModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);

  const [selectedMachine, setSelectedMachine] = useState<any>(null);
  const [selectedUser, setSelectedUser] = useState<any>(null);

  const [searchTerm, setSearchTerm] = useState("");
  const [filterStatus, setFilterStatus] = useState("all");

  const [formData, setFormData] = useState({
    machineId: "",
    qrId: "",
    location: "",
    state: "",
    country: "India",
    costPerTap: 70,
    machineCost: 50000,
    status: "active",
    razorpayKeyId: "",
    razorpayKeySecret: "",
  });

  const fetchData = useCallback(async () => {
    setLoading(true);
    const [mRes, uRes] = await Promise.all([
      getMachinesAction(),
      getUsersAction(),
    ]);
    if (mRes.success) setMachines(mRes.data || []);
    else toast.error(mRes.error);

    if (uRes.success) setUsers(uRes.data || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    void Promise.all([getMachinesAction(), getUsersAction()]).then(
      ([mRes, uRes]) => {
        if (mRes.success) setMachines(mRes.data || []);
        else toast.error(mRes.error);
        if (uRes.success) setUsers(uRes.data || []);
        setLoading(false);
      }
    );
  }, []);

  const resetForm = () => {
    setFormData({
      machineId: "",
      qrId: "",
      location: "",
      state: "",
      country: "India",
      costPerTap: 70,
      machineCost: 50000,
      status: "active",
      razorpayKeyId: "",
      razorpayKeySecret: "",
    });
  };

  const handleCreateMachine = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await createMachineAction(formData);
    if (res.success) {
      toast.success(res.message || "Machine created successfully!");
      setShowCreateModal(false);
      resetForm();
      await fetchData();
    } else {
      toast.error(res.error);
    }
  };

  const handleUpdateMachine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMachine) return;
    const res = await updateMachineAction(selectedMachine._id, formData);
    if (res.success) {
      toast.success(res.message || "Machine updated successfully!");
      setShowEditModal(false);
      resetForm();
      await fetchData();
    } else {
      toast.error(res.error);
    }
  };

  const handleDeleteMachine = async (id: string) => {
    if (!confirm("Move this machine to trash?")) return;
    const res = await deleteMachineAction(id);
    if (res.success) {
      toast.success(res.message || "Machine moved to trash!");
      await fetchData();
    } else {
      toast.error(res.error);
    }
  };

  const handleAssignMachine = async () => {
    if (!selectedMachine || !selectedUser) return;
    const currentMachineIds = (selectedUser.assignedMachines || []).map(
      (m: any) => m._id || m
    );
    const nextIds = Array.from(
      new Set([...currentMachineIds, selectedMachine._id])
    );
    const res = await updateUserAction(selectedUser._id, {
      assignedMachineIds: nextIds,
    });
    if (res.success) {
      toast.success(`Machine assigned to ${selectedUser.name}!`);
      setShowAssignModal(false);
      setSelectedMachine(null);
      setSelectedUser(null);
      await fetchData();
    } else {
      toast.error(res.error);
    }
  };

  const handleUnassignMachine = async (machineId: string, userId: string) => {
    if (!confirm("Remove this machine assignment?")) return;
    const targetUser = users.find((u) => u._id === userId);
    if (!targetUser) return;
    const currentIds = (targetUser.assignedMachines || []).map(
      (m: any) => m._id || m
    );
    const nextIds = currentIds.filter((id: string) => id !== machineId);
    const res = await updateUserAction(userId, { assignedMachineIds: nextIds });
    if (res.success) {
      toast.success("Machine unassigned!");
      setShowDetailsModal(false);
      await fetchData();
    } else {
      toast.error(res.error);
    }
  };

  const openEditModal = (machine: any) => {
    setSelectedMachine(machine);
    setFormData({
      machineId: machine.machineId,
      qrId: machine.qrId || "",
      location: machine.location,
      state: machine.state || "",
      country: machine.country || "India",
      costPerTap: machine.costPerTap || 70,
      machineCost: machine.machineCost || 50000,
      status: machine.status || "active",
      razorpayKeyId: machine.razorpayKeyId || "",
      razorpayKeySecret: "",
    });
    setShowEditModal(true);
  };

  const filteredMachines = machines.filter((m) => {
    const matchesSearch =
      m.machineId?.toLowerCase().includes(searchTerm.toLowerCase()) ||
      m.location?.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesFilter = filterStatus === "all" || m.status === filterStatus;
    return matchesSearch && matchesFilter;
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
            Machine Fleet Registry
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Configure telemetry nodes, payment configs, and tenant allocations
          </p>
        </div>
        <button
          onClick={() => {
            resetForm();
            setShowCreateModal(true);
          }}
          className="px-3 py-1.5 bg-blue-600 text-white rounded text-xs font-semibold hover:bg-blue-700 flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Plus size={14} /> Add Machine
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 mb-4 items-center justify-between">
        <div className="relative w-full sm:max-w-xs">
          <span className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400">
            <Search size={14} />
          </span>
          <input
            type="text"
            placeholder="Search by ID or Location..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 bg-white border border-gray-200 rounded text-xs focus:outline-none"
          />
        </div>
        <div className="flex items-center gap-2 self-end sm:self-auto">
          <select
            value={rowPadding}
            onChange={(e) => setRowPadding(e.target.value)}
            className="bg-white border border-gray-200 px-2 py-1.5 rounded text-xs focus:outline-none cursor-pointer font-semibold text-gray-600"
          >
            <option value="py-1">Compact Height</option>
            <option value="py-2.5">Standard Height</option>
            <option value="py-4">Tall Height</option>
          </select>
          <span className="text-gray-400 text-xs font-semibold flex items-center gap-1">
            <Filter size={12} /> Status:
          </span>
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="bg-white border border-gray-200 px-2.5 py-1.5 rounded text-xs focus:outline-none cursor-pointer font-semibold text-gray-600"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="idle">Idle</option>
            <option value="maintenance">Maintenance</option>
            <option value="inactive">Inactive</option>
          </select>
        </div>
      </div>

      <div className="bg-white border border-gray-200 overflow-hidden w-full">
        <div className="overflow-x-auto w-full">
          <table className="min-w-full text-left border-collapse table-fixed">
            <colgroup>
              {widths.map((w, i) => (
                <col key={i} style={{ width: w }} />
              ))}
            </colgroup>
            <thead>
              <tr className="bg-gray-50 text-[10px] font-bold text-gray-500 uppercase tracking-wider select-none">
                {[
                  "S.No",
                  "Node ID",
                  "Location",
                  "Cost Per Tap",
                  "Allocations",
                  "Status",
                  "Actions",
                ].map((label, i) => (
                  <th
                    key={label}
                    className={`py-2.5 px-4 border-b border-gray-200 font-bold relative ${
                      i < 6 ? "border-r" : "text-center"
                    } ${i === 3 ? "text-right" : ""} ${
                      i === 5 ? "text-center" : ""
                    }`}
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
            <tbody className="text-xs text-gray-700">
              {filteredMachines.length > 0 ? (
                filteredMachines.map((m, index) => (
                  <tr
                    key={m._id}
                    className="hover:bg-gray-50/50 transition-colors border-b border-gray-200 last:border-b-0"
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
                        <span className="p-1 rounded bg-blue-50 text-blue-600 shrink-0">
                          <Cpu size={12} />
                        </span>
                        <div className="min-w-0">
                          <span className="font-bold text-gray-900 block truncate font-mono">
                            {m.machineId}
                          </span>
                          <span className="text-[9px] text-gray-400 font-mono block truncate">
                            REF: {m.qrId || "N/A"}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td
                      className={`${rowPadding} px-4 border-r border-gray-200`}
                    >
                      <div className="flex items-center gap-1.5">
                        <MapPin size={12} className="text-gray-400 shrink-0" />
                        <div className="min-w-0">
                          <span className="font-semibold text-gray-800 block truncate">
                            {m.location}
                          </span>
                          <span className="text-[10px] text-gray-400 block truncate">
                            {m.state || "N/A"}, {m.country || "India"}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td
                      className={`${rowPadding} px-4 border-r border-gray-200 text-right font-mono font-bold text-gray-900`}
                    >
                      ₹{Number(m.costPerTap || 0).toFixed(2)}
                    </td>
                    <td className="p-0 border-r border-gray-200">
                      <div className="flex flex-col text-[10px] font-mono">
                        <div className="flex items-center border-b border-gray-200 py-1 px-3 bg-gray-50/30 gap-2">
                          <span className="text-[9px] text-gray-400 font-bold uppercase w-16 shrink-0">
                            Dealer
                          </span>
                          <span className="truncate font-semibold">
                            {m.dealership?.name || "Unassigned"}
                          </span>
                        </div>
                        <div className="flex items-center border-b border-gray-200 py-1 px-3 gap-2">
                          <span className="text-[9px] text-gray-400 font-bold uppercase w-16 shrink-0">
                            Customer
                          </span>
                          <span className="truncate font-semibold">
                            {m.assignedTo?.name || "Unassigned"}
                          </span>
                        </div>
                        <div className="flex items-center py-1 px-3 bg-gray-50/30 gap-2">
                          <span className="text-[9px] text-gray-400 font-bold uppercase w-16 shrink-0">
                            Operator
                          </span>
                          <span className="truncate font-semibold">
                            {m.operatorId?.name || "Unassigned"}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td
                      className={`${rowPadding} px-4 border-r border-gray-200 text-center`}
                    >
                      <span
                        className={`inline-flex px-2 py-0.5 rounded text-[9px] font-bold uppercase ${
                          m.status === "active"
                            ? "bg-green-50 text-green-700 border border-green-200"
                            : m.status === "idle"
                            ? "bg-yellow-50 text-yellow-700 border border-yellow-200"
                            : "bg-red-50 text-red-700 border border-red-200"
                        }`}
                      >
                        {m.status}
                      </span>
                    </td>
                    <td className={`${rowPadding} px-4 text-center`}>
                      <div className="flex items-center justify-center gap-1.5">
                        <button
                          onClick={() => {
                            setSelectedMachine(m);
                            setShowDetailsModal(true);
                          }}
                          className="p-1 border border-gray-200 hover:bg-gray-50 text-gray-600 rounded cursor-pointer"
                          title="View Details"
                        >
                          <Eye size={13} />
                        </button>
                        <button
                          onClick={() => openEditModal(m)}
                          className="p-1 border border-blue-200 hover:bg-blue-50 text-blue-600 rounded cursor-pointer"
                          title="Edit Machine"
                        >
                          <Edit2 size={13} />
                        </button>
                        <button
                          onClick={() => handleDeleteMachine(m._id)}
                          className="p-1 border border-red-200 hover:bg-red-50 text-red-500 rounded cursor-pointer"
                          title="Delete Machine"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={7}
                    className="py-12 text-center text-gray-400 text-xs italic"
                  >
                    No telemetry kiosks registered matching filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create / Edit Machine Modal */}
      {(showCreateModal || showEditModal) && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[2000] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-gray-100 flex justify-between items-center bg-gray-50">
              <h3 className="font-bold text-gray-900 flex items-center gap-2">
                <Cpu size={16} />
                {showCreateModal
                  ? "Add Telemetry Machine"
                  : `Edit Kiosk ${selectedMachine?.machineId}`}
              </h3>
              <button
                onClick={() => {
                  setShowCreateModal(false);
                  setShowEditModal(false);
                }}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>
            <form
              onSubmit={
                showCreateModal ? handleCreateMachine : handleUpdateMachine
              }
              className="p-6 space-y-4 max-h-[75vh] overflow-y-auto"
            >
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    Machine Node ID *
                  </label>
                  <input
                    type="text"
                    required
                    disabled={showEditModal}
                    value={formData.machineId}
                    onChange={(e) =>
                      setFormData({ ...formData, machineId: e.target.value })
                    }
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm disabled:bg-gray-50"
                    placeholder="e.g. FP_MACHINE_01"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    Location *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.location}
                    onChange={(e) =>
                      setFormData({ ...formData, location: e.target.value })
                    }
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm"
                    placeholder="e.g. Bangalore Hub"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    State / Province
                  </label>
                  <input
                    type="text"
                    value={formData.state}
                    onChange={(e) =>
                      setFormData({ ...formData, state: e.target.value })
                    }
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    Country
                  </label>
                  <input
                    type="text"
                    value={formData.country}
                    onChange={(e) =>
                      setFormData({ ...formData, country: e.target.value })
                    }
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    Cost per Tap (₹) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    value={formData.costPerTap}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        costPerTap: parseFloat(e.target.value) || 0,
                      })
                    }
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    Capital Machine Cost (₹)
                  </label>
                  <input
                    type="number"
                    value={formData.machineCost}
                    onChange={(e) =>
                      setFormData({
                        ...formData,
                        machineCost: parseInt(e.target.value, 10) || 0,
                      })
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
                      setFormData({ ...formData, razorpayKeyId: e.target.value })
                    }
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    Razorpay Secret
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
                    placeholder="•••••••• (Optional)"
                    autoComplete="new-password"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    OTA QR Reference ID
                  </label>
                  <input
                    type="text"
                    value={formData.qrId}
                    onChange={(e) =>
                      setFormData({ ...formData, qrId: e.target.value })
                    }
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                    Status
                  </label>
                  <select
                    value={formData.status}
                    onChange={(e) =>
                      setFormData({ ...formData, status: e.target.value })
                    }
                    className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm cursor-pointer"
                  >
                    <option value="active">Active</option>
                    <option value="idle">Idle</option>
                    <option value="maintenance">Maintenance</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>

              <div className="flex gap-3 justify-end pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateModal(false);
                    setShowEditModal(false);
                  }}
                  className="px-4 py-2 border border-gray-200 rounded-xl text-sm font-semibold hover:bg-gray-50 text-gray-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-semibold cursor-pointer"
                >
                  {showCreateModal ? "Save Kiosk" : "Update Node"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Details Modal */}
      {showDetailsModal && selectedMachine && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[2000] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-gray-100 flex justify-between items-center bg-gray-50">
              <h3 className="font-bold text-gray-900 flex items-center gap-2">
                <Cpu size={16} /> Machine details: {selectedMachine.machineId}
              </h3>
              <button
                onClick={() => {
                  setSelectedMachine(null);
                  setShowDetailsModal(false);
                }}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-4">
                <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
                  <span className="text-xs text-gray-400 font-bold block uppercase mb-1">
                    Status
                  </span>
                  <span className="font-bold uppercase text-xs">
                    {selectedMachine.status}
                  </span>
                </div>
                <div className="p-3 bg-gray-50 rounded-xl border border-gray-100">
                  <span className="text-xs text-gray-400 font-bold block uppercase mb-1">
                    Tap Price
                  </span>
                  <span className="font-bold text-gray-800">
                    ₹{selectedMachine.costPerTap} / tap
                  </span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between py-2 border-b border-gray-100">
                  <span className="text-gray-400">Location:</span>
                  <span className="font-semibold text-gray-800">
                    {selectedMachine.location}, {selectedMachine.state || "N/A"}
                  </span>
                </div>
                <div className="flex justify-between py-2 border-b border-gray-100">
                  <span className="text-gray-400">Merchant Key ID:</span>
                  <span className="font-mono text-xs">
                    {selectedMachine.razorpayKeyId || "System Default"}
                  </span>
                </div>
              </div>

              <div className="pt-2">
                <h4 className="font-bold text-xs text-gray-400 uppercase tracking-wider mb-3">
                  Partner Allocations
                </h4>
                <div className="space-y-2 text-xs">
                  {[
                    {
                      label: "Dealership Partner",
                      obj: selectedMachine.dealership,
                    },
                    {
                      label: "Customer Tenant",
                      obj: selectedMachine.assignedTo,
                    },
                    {
                      label: "Operator Staff",
                      obj: selectedMachine.operatorId,
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="flex justify-between items-center py-1.5 border-b border-gray-50"
                    >
                      <div>
                        <p className="text-gray-400">{item.label}</p>
                        <p className="font-bold text-gray-700">
                          {item.obj?.name || "None Assigned"}
                        </p>
                      </div>
                      {item.obj && (
                        <button
                          onClick={() =>
                            handleUnassignMachine(
                              selectedMachine._id,
                              item.obj.id
                            )
                          }
                          className="text-red-500 hover:text-red-700 font-semibold cursor-pointer"
                        >
                          Unassign
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <button
                  onClick={() => {
                    setShowDetailsModal(false);
                    setShowAssignModal(true);
                  }}
                  className="w-full mt-4 bg-blue-600 hover:bg-blue-700 text-white py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <User size={14} /> Allocate New Assignment
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Assign Modal */}
      {showAssignModal && selectedMachine && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[2000] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-gray-100 flex justify-between items-center bg-gray-50">
              <h3 className="font-bold text-gray-900 flex items-center gap-2">
                <User size={16} /> Allocate Node {selectedMachine.machineId}
              </h3>
              <button
                onClick={() => {
                  setSelectedMachine(null);
                  setSelectedUser(null);
                  setShowAssignModal(false);
                }}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-2">
                  Select User / Tenant *
                </label>
                <select
                  value={selectedUser?._id || ""}
                  onChange={(e) => {
                    const u = users.find((usr) => usr._id === e.target.value);
                    setSelectedUser(u || null);
                  }}
                  className="w-full border border-gray-200 rounded-xl px-3 py-2 text-sm cursor-pointer"
                >
                  <option value="">-- Choose User --</option>
                  {users
                    .filter((u) => u.role !== "admin")
                    .map((usr) => (
                      <option key={usr._id} value={usr._id}>
                        {usr.name} ({usr.role.toUpperCase()}) - {usr.email}
                      </option>
                    ))}
                </select>
              </div>

              <div className="flex gap-3 justify-end pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedMachine(null);
                    setSelectedUser(null);
                    setShowAssignModal(false);
                  }}
                  className="px-4 py-2 border border-gray-200 rounded-xl text-sm font-semibold text-gray-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={!selectedUser}
                  onClick={handleAssignMachine}
                  className="px-5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white rounded-xl text-sm font-semibold cursor-pointer"
                >
                  Assign Machine
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
