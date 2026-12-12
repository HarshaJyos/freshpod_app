"use client";

import React, { useState, useEffect } from "react";
import {
  getOperatorMachinesAction,
  getOperatorMachineHistoryAction,
} from "@/actions/operator.actions";
import { useResizableColumns } from "@/hooks/useResizableColumns";
import { Clock } from "lucide-react";

export default function OperatorHistoryPage() {
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedMachine, setSelectedMachine] = useState<string | null>(null);
  const [machines, setMachines] = useState<any[]>([]);

  const [rowPadding, setRowPadding] = useState("py-2");
  const { widths, startResize } = useResizableColumns([
    60, 160, 180, 130, 130, 120,
  ]);

  useEffect(() => {
    void getOperatorMachinesAction().then((res) => {
      if (res.success && res.data?.length) {
        setMachines(res.data);
        setSelectedMachine(res.data[0]._id);
      } else {
        setLoading(false);
      }
    });
  }, []);

  useEffect(() => {
    if (!selectedMachine) return;
    void getOperatorMachineHistoryAction(selectedMachine).then((res) => {
      if (res.success) {
        setHistory(res.data || []);
      }
      setLoading(false);
    });
  }, [selectedMachine]);

  if (loading && machines.length === 0) {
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
            Disinfection Logs History
          </h1>
          <p className="text-gray-500 text-xs mt-1">
            Audit cycles completed, duration logs, and revenue metrics per node
          </p>
        </div>
        <select
          value={rowPadding}
          onChange={(e) => setRowPadding(e.target.value)}
          className="bg-white border border-gray-200 px-2.5 py-1.5 rounded text-xs cursor-pointer font-semibold text-gray-600"
        >
          <option value="py-1">Compact Height</option>
          <option value="py-2.5">Standard Height</option>
          <option value="py-4">Tall Height</option>
        </select>
      </div>

      {machines.length > 0 && (
        <div className="mb-4 bg-white p-3 border border-gray-200 max-w-xs">
          <label className="block text-[10px] font-bold text-gray-500 uppercase mb-1.5">
            Select Supervising Node
          </label>
          <select
            value={selectedMachine || ""}
            onChange={(e) => setSelectedMachine(e.target.value)}
            className="w-full border border-gray-200 rounded px-2.5 py-1.5 text-xs bg-white font-semibold text-gray-700 cursor-pointer"
          >
            {machines.map((machine) => (
              <option key={machine._id} value={machine._id}>
                {machine.machineId} ({machine.location})
              </option>
            ))}
          </select>
        </div>
      )}

      {loading ? (
        <div className="flex h-40 items-center justify-center">
          <div className="animate-spin rounded-full h-6 w-6 border-2 border-gray-200 border-t-blue-500" />
        </div>
      ) : history.length === 0 ? (
        <div className="bg-white border border-gray-200 p-12 text-center">
          <Clock size={32} className="text-gray-300 mx-auto mb-3" />
          <p className="text-gray-400 text-xs">
            No disinfection cycles recorded on this node.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-gray-200 overflow-hidden">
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
                    "Logged Date",
                    "Synced Time",
                    "Cycles Completed",
                    "Cycle Revenue",
                    "Status",
                  ].map((label, i) => (
                    <th
                      key={label}
                      className={`py-2.5 px-4 relative ${
                        i < 5 ? "border-r border-gray-200" : "text-center"
                      } ${[3, 4].includes(i) ? "text-right" : ""}`}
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
                {history.map((record, idx) => (
                  <tr key={record._id || idx} className="hover:bg-gray-50/50 text-xs">
                    <td
                      className={`${rowPadding} px-4 border-r border-gray-200 font-mono text-gray-500`}
                    >
                      {idx + 1}
                    </td>
                    <td
                      className={`${rowPadding} px-4 border-r border-gray-200 font-mono font-bold text-gray-800`}
                    >
                      {record.date}
                    </td>
                    <td
                      className={`${rowPadding} px-4 border-r border-gray-200 text-gray-500 font-mono text-[11px]`}
                    >
                      {record.time
                        ? new Date(record.time).toLocaleTimeString()
                        : "N/A"}
                    </td>
                    <td
                      className={`${rowPadding} px-4 border-r border-gray-200 text-right font-mono font-semibold text-gray-900`}
                    >
                      {record.cycles}
                    </td>
                    <td
                      className={`${rowPadding} px-4 border-r border-gray-200 text-right font-mono text-gray-900`}
                    >
                      ₹{Number(record.revenue || 0).toFixed(2)}
                    </td>
                    <td className={`${rowPadding} px-4 text-center`}>
                      <span
                        className={`inline-flex px-2 py-0.5 text-[9px] font-bold rounded uppercase ${
                          record.status === "completed"
                            ? "bg-green-50 text-green-700 border border-green-200"
                            : record.status === "failed"
                            ? "bg-red-50 text-red-700 border border-red-200"
                            : "bg-yellow-50 text-yellow-700 border border-yellow-200"
                        }`}
                      >
                        {record.status || "completed"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
