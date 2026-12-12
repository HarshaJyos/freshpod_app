"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  getTrashAction,
  restoreTrashAction,
  hardDeleteTrashAction,
} from "@/actions/admin.actions";
import { useResizableColumns } from "@/hooks/useResizableColumns";
import { toast } from "react-toastify";
import {
  Trash2,
  RefreshCw,
  Cpu,
  User,
  Calendar,
  MapPin,
  Database,
  Mail,
  Phone,
} from "lucide-react";

export default function AdminTrashPage() {
  const [activeTab, setActiveTab] = useState<"machines" | "users">("machines");
  const [users, setUsers] = useState<any[]>([]);
  const [machines, setMachines] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const { widths, startResize } = useResizableColumns([
    60, 240, 220, 220, 160,
  ]);
  const [rowPadding, setRowPadding] = useState("py-2");

  const fetchTrash = useCallback(async () => {
    setLoading(true);
    const res = await getTrashAction();
    if (res.success) {
      setUsers(res.data.users || []);
      setMachines(res.data.machines || []);
    } else {
      toast.error(res.error);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void getTrashAction().then((res) => {
      if (res.success) {
        setUsers(res.data.users || []);
        setMachines(res.data.machines || []);
      } else {
        toast.error(res.error);
      }
      setLoading(false);
    });
  }, []);

  const handleRestore = async (id: string, type: "user" | "machine") => {
    setActionLoading(id);
    const res = await restoreTrashAction(id, type);
    if (res.success) {
      toast.success(res.message || "Item restored successfully.");
      await fetchTrash();
    } else {
      toast.error(res.error);
    }
    setActionLoading(null);
  };

  const handleHardDelete = async (id: string, type: "user" | "machine") => {
    if (
      !confirm(
        "WARNING: Permanent deletion is irreversible! Are you sure you want to proceed?"
      )
    ) {
      return;
    }
    setActionLoading(id);
    const res = await hardDeleteTrashAction(id, type);
    if (res.success) {
      toast.success(res.message || "Item permanently deleted.");
      await fetchTrash();
    } else {
      toast.error(res.error);
    }
    setActionLoading(null);
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto p-4 md:p-6 min-h-screen bg-gray-50">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-xl font-bold text-gray-900 tracking-tight flex items-center gap-2">
            <Trash2 className="w-5 h-5 text-rose-500" />
            Trash Recovery Console
          </h1>
          <p className="text-gray-500 text-xs mt-1">
            Inspect, restore, or permanently remove soft-deleted kiosks and user
            accounts.
          </p>
        </div>
        <button
          onClick={fetchTrash}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-200 rounded text-xs font-semibold text-gray-600 hover:bg-gray-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`} />
          Reload Trash
        </button>
      </div>

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div className="flex gap-1.5 p-1 bg-gray-100 rounded max-w-xs border border-gray-200 w-full sm:w-auto">
          <button
            onClick={() => setActiveTab("machines")}
            className={`flex-1 py-1 px-2.5 text-xs font-bold rounded flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === "machines"
                ? "bg-white text-gray-800 border border-gray-200"
                : "text-gray-500 hover:text-gray-800"
            }`}
          >
            <Cpu size={13} />
            Kiosks ({machines.length})
          </button>
          <button
            onClick={() => setActiveTab("users")}
            className={`flex-1 py-1 px-2.5 text-xs font-bold rounded flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === "users"
                ? "bg-white text-gray-800 border border-gray-200"
                : "text-gray-500 hover:text-gray-800"
            }`}
          >
            <User size={13} />
            Users ({users.length})
          </button>
        </div>
        <select
          value={rowPadding}
          onChange={(e) => setRowPadding(e.target.value)}
          className="bg-white border border-gray-200 px-2 py-1 rounded text-[10px] cursor-pointer font-semibold text-gray-600"
        >
          <option value="py-1">Compact Height</option>
          <option value="py-2.5">Standard Height</option>
          <option value="py-4">Tall Height</option>
        </select>
      </div>

      <div className="bg-white border border-gray-200 overflow-hidden min-h-[45vh]">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-gray-400 font-mono">
            <RefreshCw className="w-8 h-8 animate-spin text-rose-500 mb-2" />
            <p className="text-xs">SCANNING RECOVERY ARCHIVE...</p>
          </div>
        ) : activeTab === "machines" ? (
          machines.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-gray-400">
              <Database className="w-10 h-10 text-gray-300 mb-2" />
              <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">
                Kiosk Trash Bin is Empty
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse table-fixed min-w-[700px]">
                <colgroup>
                  {widths.map((w, i) => (
                    <col key={i} style={{ width: w }} />
                  ))}
                </colgroup>
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200 text-gray-500 font-semibold text-[10px] uppercase tracking-wider select-none">
                    {[
                      "S.No",
                      "Machine Detail",
                      "Location",
                      "Deleted Timestamp",
                      "Actions",
                    ].map((label, i) => (
                      <th
                        key={label}
                        className={`py-2.5 px-4 relative ${
                          i < 4 ? "border-r border-gray-200" : "text-center"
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
                <tbody className="divide-y divide-gray-200">
                  {machines.map((m, index) => (
                    <tr
                      key={m._id}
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
                          <span className="p-1 rounded bg-rose-50 text-rose-600 shrink-0">
                            <Cpu size={14} />
                          </span>
                          <div className="min-w-0">
                            <p className="font-bold text-gray-800 font-mono truncate">
                              {m.machineId}
                            </p>
                            <p className="text-[9px] text-gray-400 font-mono truncate">
                              QR ID: {m.qrId || "None"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td
                        className={`${rowPadding} px-4 border-r border-gray-200 text-gray-600`}
                      >
                        <div className="flex items-center gap-1">
                          <MapPin size={12} className="text-gray-400 shrink-0" />
                          <span>{m.location}</span>
                        </div>
                      </td>
                      <td
                        className={`${rowPadding} px-4 border-r border-gray-200 font-mono text-gray-500`}
                      >
                        <div className="flex items-center gap-1">
                          <Calendar size={12} className="text-gray-400 shrink-0" />
                          <span>
                            {m.deletedAt
                              ? new Date(m.deletedAt).toLocaleString()
                              : "N/A"}
                          </span>
                        </div>
                      </td>
                      <td className={`${rowPadding} px-4 text-center`}>
                        <div className="flex justify-center gap-1.5">
                          <button
                            onClick={() => handleRestore(m._id, "machine")}
                            disabled={actionLoading !== null}
                            className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[10px] font-bold rounded cursor-pointer disabled:opacity-50"
                          >
                            Restore
                          </button>
                          <button
                            onClick={() => handleHardDelete(m._id, "machine")}
                            disabled={actionLoading !== null}
                            className="px-2 py-1 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[10px] font-bold rounded cursor-pointer disabled:opacity-50"
                          >
                            Purge
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : users.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-gray-400">
            <Database className="w-10 h-10 text-gray-300 mb-2" />
            <p className="text-xs font-bold text-gray-500 uppercase tracking-wider">
              User Trash Bin is Empty
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse table-fixed min-w-[700px]">
              <colgroup>
                {widths.map((w, i) => (
                  <col key={i} style={{ width: w }} />
                ))}
              </colgroup>
              <thead>
                <tr className="bg-gray-50 border-b border-gray-200 text-gray-500 font-semibold text-[10px] uppercase tracking-wider select-none">
                  {[
                    "S.No",
                    "User Detail",
                    "Contact Info",
                    "Deleted Timestamp",
                    "Actions",
                  ].map((label, i) => (
                    <th
                      key={label}
                      className={`py-2.5 px-4 relative ${
                        i < 4 ? "border-r border-gray-200" : "text-center"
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
              <tbody className="divide-y divide-gray-200 font-medium text-gray-800">
                {users.map((u, index) => (
                  <tr key={u._id} className="hover:bg-gray-50/50 text-xs">
                    <td
                      className={`${rowPadding} px-4 border-r border-gray-200 font-mono text-gray-500`}
                    >
                      {index + 1}
                    </td>
                    <td
                      className={`${rowPadding} px-4 border-r border-gray-200`}
                    >
                      <div className="flex items-center gap-2">
                        <span className="p-1 rounded bg-indigo-50 text-indigo-600 shrink-0">
                          <User size={14} />
                        </span>
                        <div className="min-w-0">
                          <p className="font-bold text-gray-800 truncate">
                            {u.name}
                          </p>
                          <span className="px-1.5 py-0.5 bg-gray-100 border border-gray-200 text-[9px] font-bold uppercase mt-1 inline-block text-gray-500 rounded">
                            {u.role}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td
                      className={`${rowPadding} px-4 border-r border-gray-200 text-gray-600 font-mono text-[11px]`}
                    >
                      <div className="flex items-center gap-1">
                        <Mail size={11} className="text-gray-400" />
                        <span>{u.email}</span>
                      </div>
                      {u.phoneNumber && (
                        <div className="flex items-center gap-1 text-gray-500 mt-0.5">
                          <Phone size={11} className="text-gray-400" />
                          <span>{u.phoneNumber}</span>
                        </div>
                      )}
                    </td>
                    <td
                      className={`${rowPadding} px-4 border-r border-gray-200 font-mono text-gray-500`}
                    >
                      {u.deletedAt
                        ? new Date(u.deletedAt).toLocaleString()
                        : "N/A"}
                    </td>
                    <td className={`${rowPadding} px-4 text-center`}>
                      <div className="flex justify-center gap-1.5">
                        <button
                          onClick={() => handleRestore(u._id, "user")}
                          disabled={actionLoading !== null}
                          className="px-2 py-1 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-[10px] font-bold rounded cursor-pointer disabled:opacity-50"
                        >
                          Restore
                        </button>
                        <button
                          onClick={() => handleHardDelete(u._id, "user")}
                          disabled={actionLoading !== null}
                          className="px-2 py-1 bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[10px] font-bold rounded cursor-pointer disabled:opacity-50"
                        >
                          Purge
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
