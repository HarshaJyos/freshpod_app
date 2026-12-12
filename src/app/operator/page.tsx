"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/context/AuthContext";
import {
  getOperatorDashboardBundleAction,
  startMachineTelemetryAction,
} from "@/actions/operator.actions";
import { useMQTTEvents } from "@/hooks/useMQTTEvents";
import {
  Shield,
  DollarSign,
  Play,
  RefreshCw,
  Zap,
  TrendingUp,
  X,
} from "lucide-react";
import { toast } from "react-toastify";

export default function OperatorDashboardPage() {
  const { user } = useAuth();
  const [machines, setMachines] = useState<any[]>([]);
  const [stats, setStats] = useState({
    totalMachines: 0,
    activeMachines: 0,
    totalCyclesToday: 0,
    totalRevenueToday: 0,
  });
  const [loading, setLoading] = useState(true);
  const [selectedMachine, setSelectedMachine] = useState<any>(null);
  const [showStartModal, setShowStartModal] = useState(false);
  const [actionInProgress, setActionInProgress] = useState(false);
  const [activeSessions, setActiveSessions] = useState<
    Record<string, { running: boolean; startTime: number }>
  >({});
  const [countdowns, setCountdowns] = useState<Record<string, number>>({});
  const [nowMs, setNowMs] = useState(() => Date.now());

  const CYCLE_DURATION_SECONDS = 330;

  const fetchData = useCallback(async () => {
    const res = await getOperatorDashboardBundleAction();
    if (res.success) {
      setMachines(res.data.machines || []);
      setStats(
        res.data.stats || {
          totalMachines: 0,
          activeMachines: 0,
          totalCyclesToday: 0,
          totalRevenueToday: 0,
        }
      );
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void getOperatorDashboardBundleAction().then((res) => {
      if (res.success) {
        setMachines(res.data.machines || []);
        setStats(
          res.data.stats || {
            totalMachines: 0,
            activeMachines: 0,
            totalCyclesToday: 0,
            totalRevenueToday: 0,
          }
        );
      }
      setLoading(false);
    });
  }, []);

  useMQTTEvents("TELEMETRY_UPDATE", () => {
    void fetchData();
  });

  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setNowMs(now);
      setCountdowns((prev) => {
        const next: Record<string, number> = {};
        const completedIds: string[] = [];

        Object.entries(prev).forEach(([machineId, endTime]) => {
          if (endTime - now > 1000) {
            next[machineId] = endTime;
          } else {
            completedIds.push(machineId);
          }
        });

        if (completedIds.length > 0) {
          setActiveSessions((curr) => {
            const copy = { ...curr };
            completedIds.forEach((id) => {
              if (copy[id]?.running) {
                const m = machines.find((x) => x._id === id);
                toast.success(
                  `Disinfection cycle completed for ${m?.machineId || id}!`
                );
                delete copy[id];
              }
            });
            return copy;
          });
          void fetchData();
        }
        return next;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [machines, fetchData]);

  const handleStartCycle = async () => {
    if (!selectedMachine) return;
    setActionInProgress(true);
    const res = await startMachineTelemetryAction(selectedMachine._id);
    if (res.success) {
      const startTime = Date.now();
      const endTime = startTime + CYCLE_DURATION_SECONDS * 1000;

      toast.success(
        `Disinfection cycle started on machine ${selectedMachine.machineId}!`
      );
      setShowStartModal(false);
      setActiveSessions((prev) => ({
        ...prev,
        [selectedMachine._id]: { running: true, startTime },
      }));
      setCountdowns((prev) => ({
        ...prev,
        [selectedMachine._id]: endTime,
      }));
      await fetchData();
    } else {
      toast.error(res.error);
    }
    setActionInProgress(false);
    setSelectedMachine(null);
  };

  const formatCountdown = (endTime: number) => {
    const remaining = Math.max(0, Math.floor((endTime - nowMs) / 1000));
    const minutes = Math.floor(remaining / 60);
    const seconds = remaining % 60;
    return `${minutes}:${seconds.toString().padStart(2, "0")}`;
  };

  const getProgressPercentage = (startTime: number) => {
    const elapsed = (nowMs - startTime) / 1000;
    return Math.max(0, Math.min(100, (elapsed / CYCLE_DURATION_SECONDS) * 100));
  };

  if (loading) {
    return (
      <div className="flex h-[80vh] items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-4 border-gray-200 border-t-blue-500" />
      </div>
    );
  }

  return (
    <div className="w-full p-4 md:p-6 bg-gray-50 min-h-screen">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-xl font-bold text-gray-900 tracking-tight">
            Kiosk Disinfection Dashboard
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Operator: {user?.name || "Staff"}
          </p>
        </div>
        <button
          onClick={fetchData}
          className="px-3 py-1.5 bg-white border border-gray-200 text-gray-600 hover:bg-gray-50 rounded text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw size={12} /> Refresh Status
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
        {[
          {
            label: "Total Kiosks",
            val: stats.totalMachines,
            sub: `${stats.activeMachines} Active`,
            icon: <Shield size={16} />,
          },
          {
            label: "Cycles Today",
            val: stats.totalCyclesToday,
            sub: "Completed runs",
            icon: <Zap size={16} />,
          },
          {
            label: "Today's Revenue",
            val: `₹${stats.totalRevenueToday}`,
            sub: "Kiosk collections",
            icon: <DollarSign size={16} />,
          },
          {
            label: "Utilization Rate",
            val: `${
              stats.totalMachines > 0
                ? Math.round((stats.activeMachines / stats.totalMachines) * 100)
                : 0
            }%`,
            sub: "Operational yield",
            icon: <TrendingUp size={16} />,
          },
        ].map((item, idx) => (
          <div
            key={idx}
            className="bg-white border border-gray-200 p-4 flex items-center justify-between"
          >
            <div>
              <p className="text-gray-400 text-[10px] font-bold uppercase tracking-wider">
                {item.label}
              </p>
              <p className="text-xl font-bold text-gray-800 mt-1 font-mono">
                {item.val}
              </p>
              <p className="text-[9px] text-gray-400 font-semibold mt-0.5">
                {item.sub}
              </p>
            </div>
            <span className="text-gray-400">{item.icon}</span>
          </div>
        ))}
      </div>

      <div className="bg-white border border-gray-200 overflow-hidden">
        <div className="p-4 border-b border-gray-200 bg-gray-50 flex justify-between items-center">
          <h2 className="text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-2">
            <Shield size={14} className="text-gray-500" /> Kiosk Network
            Operations
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse table-fixed min-w-[800px]">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-200 text-gray-500 font-semibold text-[10px] uppercase tracking-wider">
                <th className="py-2.5 px-4 border-r border-gray-200">
                  Machine ID
                </th>
                <th className="py-2.5 px-4 border-r border-gray-200">
                  Location
                </th>
                <th className="py-2.5 px-4 border-r border-gray-200 text-center">
                  Status
                </th>
                <th className="py-2.5 px-4 border-r border-gray-200 text-right">
                  Cycles Today
                </th>
                <th className="py-2.5 px-4 border-r border-gray-200 text-right">
                  Cost / Cycle
                </th>
                <th className="py-2.5 px-4 border-r border-gray-200">
                  Last Active
                </th>
                <th className="py-2.5 px-4">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {machines.length > 0 ? (
                machines.map((machine) => {
                  const isRunning = activeSessions[machine._id]?.running;
                  const startTime = activeSessions[machine._id]?.startTime;
                  const progress = startTime
                    ? getProgressPercentage(startTime)
                    : 0;
                  const countdownEnd = countdowns[machine._id];

                  return (
                    <tr
                      key={machine._id}
                      className="hover:bg-gray-50/50 transition-colors text-xs"
                    >
                      <td className="py-2.5 px-4 border-r border-gray-200 font-mono font-bold text-gray-900">
                        {machine.machineId}
                      </td>
                      <td className="py-2.5 px-4 border-r border-gray-200 text-gray-600">
                        {machine.location}
                      </td>
                      <td className="py-2.5 px-4 border-r border-gray-200 text-center">
                        <span
                          className={`inline-flex px-2 py-0.5 text-[9px] font-bold rounded uppercase ${
                            isRunning
                              ? "bg-green-50 text-green-700 border border-green-200"
                              : "bg-gray-50 text-gray-600 border border-gray-200"
                          }`}
                        >
                          {isRunning ? "Disinfecting" : "Ready"}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 border-r border-gray-200 text-right font-mono font-medium">
                        {machine.todaysCycles || 0}
                      </td>
                      <td className="py-2.5 px-4 border-r border-gray-200 text-right font-mono text-blue-600 font-semibold">
                        ₹{machine.costPerCycle || machine.costPerTap || 0}
                      </td>
                      <td className="py-2.5 px-4 border-r border-gray-200 text-gray-500 font-mono text-[10px]">
                        {machine.lastActive
                          ? new Date(machine.lastActive).toLocaleString()
                          : "Never"}
                      </td>
                      <td className="py-2.5 px-4">
                        {isRunning ? (
                          <div className="space-y-1">
                            <div className="w-full bg-gray-100 h-1.5 overflow-hidden">
                              <div
                                className="bg-green-500 h-full transition-all duration-1000"
                                style={{ width: `${progress}%` }}
                              />
                            </div>
                            <div className="flex justify-between text-[9px] font-mono text-green-700">
                              <span>DISINFECTING</span>
                              <span>
                                {countdownEnd
                                  ? formatCountdown(countdownEnd)
                                  : ""}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <button
                            onClick={() => {
                              setSelectedMachine(machine);
                              setShowStartModal(true);
                            }}
                            className="w-full py-1 bg-blue-600 hover:bg-blue-700 text-white rounded text-[10px] font-bold flex items-center justify-center gap-1 cursor-pointer"
                          >
                            <Play size={10} /> Start Disinfect
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td
                    colSpan={7}
                    className="py-12 text-center text-gray-400"
                  >
                    <Shield size={32} className="text-gray-300 mx-auto mb-2" />
                    <p className="text-xs">
                      No kiosks assigned to your operator account.
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showStartModal && selectedMachine && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[2000] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-gray-100 flex justify-between items-center bg-gray-50">
              <h3 className="font-bold text-gray-950 flex items-center gap-1.5">
                <Play size={16} /> Start Disinfection
              </h3>
              <button
                onClick={() => setShowStartModal(false)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <p className="text-sm text-gray-600 font-medium">
                Starting hygiene cycle on node:{" "}
                <strong>{selectedMachine.machineId}</strong>
              </p>

              <div className="bg-blue-50 rounded-xl p-3 text-xs text-blue-800 space-y-1">
                <p className="font-bold">⏱️ Estimated duration: ~5.5 minutes</p>
                <p>
                  Cycle logs will be synced directly to the dashboard when
                  complete.
                </p>
              </div>

              <div className="bg-yellow-50 rounded-xl p-3 text-xs text-yellow-800 space-y-1">
                <p className="font-bold">⚠️ Pre-start Checklist:</p>
                <p>
                  • Ensure helmet is securely placed inside dispenser chamber.
                </p>
                <p>• Confirm the disinfection door is closed securely.</p>
              </div>

              <div className="flex gap-3 justify-end pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setShowStartModal(false)}
                  className="px-4 py-2 border border-gray-200 rounded-xl text-sm font-semibold text-gray-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleStartCycle}
                  disabled={actionInProgress}
                  className="px-5 py-2 bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white rounded-xl text-sm font-semibold cursor-pointer"
                >
                  {actionInProgress ? "Starting..." : "Confirm Start"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
