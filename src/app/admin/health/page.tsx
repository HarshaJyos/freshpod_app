"use client";

import React, { useState, useEffect, useCallback } from "react";
import { getMachinesAction } from "@/actions/machine.actions";
import {
  getSystemHealthAction,
  getConsistencyCheckAction,
  fixConsistencyCheckAction,
} from "@/actions/admin.actions";
import { useResizableColumns } from "@/hooks/useResizableColumns";
import { Activity, Wifi, CheckCircle2, Wrench, RefreshCw } from "lucide-react";
import { toast } from "react-toastify";

export default function AdminHealthPage() {
  const [machines, setMachines] = useState<any[]>([]);
  const [systemStatus, setSystemStatus] = useState<any>(null);
  const [consistency, setConsistency] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [fixing, setFixing] = useState(false);

  const [rowPadding, setRowPadding] = useState("py-2");
  const { widths, startResize } = useResizableColumns([60, 160, 120, 240, 120]);

  const fetchAll = useCallback(async () => {
    setLoading(true);
    const [mRes, hRes, cRes] = await Promise.all([
      getMachinesAction(),
      getSystemHealthAction(),
      getConsistencyCheckAction(),
    ]);
    if (mRes.success) setMachines(mRes.data || []);
    if (hRes.success) setSystemStatus(hRes.data);
    if (cRes.success) setConsistency(cRes.data);
    setLoading(false);
  }, []);

  useEffect(() => {
    void Promise.all([
      getMachinesAction(),
      getSystemHealthAction(),
      getConsistencyCheckAction(),
    ]).then(([mRes, hRes, cRes]) => {
      if (mRes.success) setMachines(mRes.data || []);
      if (hRes.success) setSystemStatus(hRes.data);
      if (cRes.success) setConsistency(cRes.data);
      setLoading(false);
    });
  }, []);

  const handleFixConsistency = async () => {
    setFixing(true);
    const res = await fixConsistencyCheckAction();
    if (res.success) {
      toast.success(
        `Fixed ${res.data.totalFixed} inconsistent machine counters!`
      );
      await fetchAll();
    } else {
      toast.error(res.error);
    }
    setFixing(false);
  };

  if (loading) {
    return (
      <div className="flex h-[80vh] items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-4 border-gray-200 border-t-blue-500" />
      </div>
    );
  }

  return (
    <div className="w-full p-4 md:p-6 bg-gray-50 min-h-screen space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-xl font-bold text-gray-900 tracking-tight">
            System Health &amp; Telemetry
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Real-time service health, MQTT broker status, and DB consistency
            audits
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={fetchAll}
            className="px-3 py-1.5 bg-white border border-gray-200 rounded text-xs font-semibold text-gray-600 hover:bg-gray-50 flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw size={13} /> Refresh
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white p-4 border border-gray-200">
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
            MongoDB Atlas
          </p>
          <p className="text-sm font-bold text-green-600 flex items-center gap-1.5 mt-1 capitalize">
            <CheckCircle2 size={15} /> {systemStatus?.database || "connected"}
          </p>
        </div>
        <div className="bg-white p-4 border border-gray-200">
          <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
            MQTT Telemetry Broker
          </p>
          <p
            className={`text-sm font-bold flex items-center gap-1.5 mt-1 capitalize ${
              systemStatus?.mqtt === "connected"
                ? "text-green-600"
                : "text-amber-600"
            }`}
          >
            <Activity size={15} /> {systemStatus?.mqtt || "reconnecting"}
          </p>
        </div>
        <div className="bg-white p-4 border border-gray-200 flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">
              Log Consistency Audit
            </p>
            <p className="text-sm font-bold text-gray-800 mt-1">
              {consistency?.consistentMachines ?? 0} /{" "}
              {consistency?.totalMachines ?? 0} Consistent
            </p>
          </div>
          {consistency && consistency.inconsistentMachines > 0 && (
            <button
              onClick={handleFixConsistency}
              disabled={fixing}
              className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <Wrench size={12} /> {fixing ? "Fixing..." : "Fix All"}
            </button>
          )}
        </div>
      </div>

      <div className="bg-white border border-gray-200 overflow-hidden">
        <div className="p-4 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
          <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-2">
            <Wifi size={14} className="text-green-500" /> Connectivity &amp;
            Consistency Registry
          </h3>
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
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse table-fixed min-w-[600px]">
            <colgroup>
              {widths.map((w, i) => (
                <col key={i} style={{ width: w }} />
              ))}
            </colgroup>
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-gray-500 font-semibold text-[10px] uppercase tracking-wider select-none">
                {[
                  "S.No",
                  "Node ID",
                  "Status",
                  "Last Sync",
                  "Stored vs Logs",
                ].map((label, i) => (
                  <th
                    key={label}
                    className={`py-2.5 px-4 relative ${
                      i < 4 ? "border-r border-gray-200" : "text-center"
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
              {machines.map((m, index) => {
                const detail = consistency?.details?.find(
                  (d: any) => d.machineId === m.machineId
                );
                return (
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
                      className={`${rowPadding} px-4 border-r border-gray-200 font-mono font-bold text-gray-800`}
                    >
                      {m.machineId}
                    </td>
                    <td
                      className={`${rowPadding} px-4 border-r border-gray-200 text-center`}
                    >
                      <span
                        className={`inline-flex px-2 py-0.5 rounded text-[9px] font-bold uppercase ${
                          m.status === "active"
                            ? "bg-green-50 text-green-700 border border-green-200"
                            : "bg-red-50 text-red-700 border border-red-200"
                        }`}
                      >
                        {m.status}
                      </span>
                    </td>
                    <td
                      className={`${rowPadding} px-4 border-r border-gray-200 font-mono text-[11px] text-gray-500`}
                    >
                      {m.lastHeartbeat
                        ? new Date(m.lastHeartbeat).toLocaleString()
                        : "Never"}
                    </td>
                    <td
                      className={`${rowPadding} px-4 text-center font-mono text-[11px]`}
                    >
                      {detail ? (
                        <span
                          className={
                            detail.isConsistent
                              ? "text-green-600 font-semibold"
                              : "text-amber-600 font-bold"
                          }
                        >
                          {detail.storedTotalTaps} /{" "}
                          {detail.calculatedTotalFromLogs}
                        </span>
                      ) : (
                        "N/A"
                      )}
                    </td>
                  </tr>
                );
              })}
              {machines.length === 0 && (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-gray-400">
                    No active kiosks found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
