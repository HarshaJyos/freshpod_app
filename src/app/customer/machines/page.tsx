"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  getCustomerMachinesAction,
  updateMachineCostAction,
  updateMachineRentAction,
  updateMachineMaintenanceAction,
} from "@/actions/machine.actions";
import { Cpu, MapPin, Edit2, Save, X, Eye, Info } from "lucide-react";
import { toast } from "react-toastify";

export default function CustomerMachinesPage() {
  const [loading, setLoading] = useState(true);
  const [machineList, setMachineList] = useState<any[]>([]);
  const [editingField, setEditingField] = useState<{
    machineId: string | null;
    field: string | null;
  }>({ machineId: null, field: null });
  const [editValue, setEditValue] = useState("");
  const [selectedMachine, setSelectedMachine] = useState<any>(null);
  const [updating, setUpdating] = useState(false);

  const formatMachines = useCallback((raw: any[]) => {
    return (raw || []).map((machine: any) => {
      const monthlyRevenue =
        machine.monthlyRevenue !== undefined
          ? machine.monthlyRevenue
          : (machine.monthlyTaps || 0) * (machine.costPerTap || 0);
      const totalRevenue =
        machine.totalRevenue !== undefined
          ? machine.totalRevenue
          : (machine.totalTaps || 0) * (machine.costPerTap || 0);
      const monthlyExpenses =
        (machine.rentPerMonth || 0) + (machine.maintenanceCostPerMonth || 0);
      return {
        ...machine,
        monthlyRevenue,
        totalRevenue,
        monthlyExpenses,
        monthlyNetProfit: monthlyRevenue - monthlyExpenses,
      };
    });
  }, []);

  const fetchMachines = useCallback(async () => {
    const res = await getCustomerMachinesAction();
    if (res.success) {
      setMachineList(formatMachines(res.data || []));
    } else {
      toast.error(res.error);
    }
    setLoading(false);
  }, [formatMachines]);

  useEffect(() => {
    void getCustomerMachinesAction().then((res) => {
      if (res.success) {
        setMachineList(formatMachines(res.data || []));
      } else {
        toast.error(res.error);
      }
      setLoading(false);
    });
  }, [formatMachines]);

  const handleSaveField = async (
    machineId: string,
    field: string,
    value: string
  ) => {
    const parsedValue = parseFloat(value);
    if (Number.isNaN(parsedValue) || parsedValue < 0) {
      toast.error("Please enter a valid amount.");
      return;
    }

    setUpdating(true);
    let res;
    if (field === "costPerTap") {
      res = await updateMachineCostAction(machineId, parsedValue);
    } else if (field === "rentPerMonth") {
      res = await updateMachineRentAction(machineId, parsedValue);
    } else {
      res = await updateMachineMaintenanceAction(machineId, parsedValue);
    }

    if (res.success) {
      toast.success("Machine configuration updated!");
      setEditingField({ machineId: null, field: null });
      await fetchMachines();
    } else {
      toast.error(res.error);
    }
    setUpdating(false);
  };

  if (loading) {
    return (
      <div className="flex h-[80vh] items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-4 border-gray-200 border-t-blue-500" />
      </div>
    );
  }

  const totalMonthlyRevenue = machineList.reduce(
    (acc, m) => acc + (m.monthlyRevenue || 0),
    0
  );
  const totalMonthlyExpenses = machineList.reduce(
    (acc, m) => acc + (m.rentPerMonth || 0) + (m.maintenanceCostPerMonth || 0),
    0
  );
  const totalNetProfit = totalMonthlyRevenue - totalMonthlyExpenses;

  return (
    <div className="w-full p-4 md:p-6 bg-gray-50 min-h-screen">
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
          Kiosk Inventory Statement
        </h1>
        <p className="text-gray-500 text-sm mt-1">
          Audit rentals, maintenance overheads, break-evens, and profits
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 mb-8">
        <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-gray-400 font-bold uppercase tracking-wider">
              Fleet Revenue
            </p>
            <h3 className="text-2xl font-extrabold text-gray-800 mt-1">
              ₹{totalMonthlyRevenue.toLocaleString()}
            </h3>
          </div>
          <span className="p-3 rounded-xl bg-blue-50 text-blue-600 text-xl font-bold">
            ₹
          </span>
        </div>
        <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-gray-400 font-bold uppercase tracking-wider">
              Total Overhead Expenses
            </p>
            <h3 className="text-2xl font-extrabold text-gray-800 mt-1">
              ₹{totalMonthlyExpenses.toLocaleString()}
            </h3>
          </div>
          <span className="p-3 rounded-xl bg-red-50 text-red-600 text-xl font-bold">
            ₹
          </span>
        </div>
        <div className="bg-white rounded-2xl border border-gray-100 p-6 shadow-sm flex items-center justify-between">
          <div>
            <p className="text-xs text-gray-400 font-bold uppercase tracking-wider">
              Net Fleet Profit
            </p>
            <h3
              className={`text-2xl font-extrabold mt-1 ${
                totalNetProfit >= 0 ? "text-green-600" : "text-red-600"
              }`}
            >
              ₹{totalNetProfit.toLocaleString()}
            </h3>
          </div>
          <span
            className={`p-3 rounded-xl text-xl font-bold ${
              totalNetProfit >= 0
                ? "bg-green-50 text-green-600"
                : "bg-red-50 text-red-600"
            }`}
          >
            ₹
          </span>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden w-full">
        <div className="overflow-x-auto w-full">
          <table className="min-w-full text-left border-collapse table-fixed">
            <thead>
              <tr className="bg-gray-50 text-xs font-bold text-gray-500 uppercase tracking-wider">
                <th className="py-3 px-4 border-r border-b border-gray-200">
                  Node ID
                </th>
                <th className="py-3 px-4 border-r border-b border-gray-200">
                  Location
                </th>
                <th className="py-3 px-4 border-r border-b border-gray-200 text-center">
                  Status
                </th>
                <th className="py-3 px-4 border-r border-b border-gray-200">
                  Price/Tap
                </th>
                <th className="py-3 px-4 border-r border-b border-gray-200">
                  Maint/Month
                </th>
                <th className="py-3 px-4 border-r border-b border-gray-200">
                  Rent/Month
                </th>
                <th className="py-3 px-4 border-b border-gray-200 text-center">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="text-sm text-gray-700">
              {machineList.length > 0 ? (
                machineList.map((machine) => (
                  <tr
                    key={machine._id}
                    className="hover:bg-gray-50/40 border-b border-gray-200 last:border-b-0"
                  >
                    <td className="py-3 px-4 border-r border-gray-200">
                      <div className="flex items-center gap-2">
                        <span className="p-1.5 rounded-lg bg-blue-50 text-blue-600">
                          <Cpu size={14} />
                        </span>
                        <div>
                          <span className="font-bold text-gray-900 block font-mono">
                            {machine.machineId}
                          </span>
                          <span className="text-[10px] text-gray-400 font-mono">
                            REF: {machine.qrId || "N/A"}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 border-r border-gray-200">
                      <div className="flex items-center gap-2">
                        <MapPin size={14} className="text-gray-400" />
                        <div>
                          <span className="font-semibold text-gray-800 block">
                            {machine.location}
                          </span>
                          <span className="text-xs text-gray-400">
                            {machine.state || "N/A"}
                          </span>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 border-r border-gray-200 text-center">
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase bg-green-50 text-green-700 border border-green-200">
                        {machine.status}
                      </span>
                    </td>
                    {[
                      { field: "costPerTap", val: machine.costPerTap || 0 },
                      {
                        field: "maintenanceCostPerMonth",
                        val: machine.maintenanceCostPerMonth || 0,
                      },
                      { field: "rentPerMonth", val: machine.rentPerMonth || 0 },
                    ].map(({ field, val }) => (
                      <td
                        key={field}
                        className="py-3 px-4 border-r border-gray-200"
                      >
                        {editingField.machineId === machine._id &&
                        editingField.field === field ? (
                          <div className="flex items-center gap-1">
                            <input
                              type="number"
                              value={editValue}
                              onChange={(e) => setEditValue(e.target.value)}
                              className="w-20 px-1.5 py-0.5 border rounded text-xs"
                              disabled={updating}
                            />
                            <button
                              onClick={() =>
                                handleSaveField(machine._id, field, editValue)
                              }
                              className="text-green-600 cursor-pointer"
                              disabled={updating}
                            >
                              <Save size={13} />
                            </button>
                            <button
                              onClick={() =>
                                setEditingField({
                                  machineId: null,
                                  field: null,
                                })
                              }
                              className="text-red-600 cursor-pointer"
                            >
                              <X size={13} />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2 font-mono font-bold text-gray-900">
                            <span>₹{Number(val).toFixed(2)}</span>
                            <button
                              onClick={() => {
                                setEditingField({
                                  machineId: machine._id,
                                  field,
                                });
                                setEditValue(String(val));
                              }}
                              className="text-gray-400 hover:text-blue-600 cursor-pointer"
                            >
                              <Edit2 size={12} />
                            </button>
                          </div>
                        )}
                      </td>
                    ))}
                    <td className="py-3 px-4 text-center">
                      <button
                        onClick={() => setSelectedMachine(machine)}
                        className="w-full py-1.5 border border-blue-200 bg-blue-50/50 hover:bg-blue-100/70 text-blue-600 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <Eye size={13} /> Statement
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td
                    colSpan={7}
                    className="py-12 text-center text-gray-400 text-xs italic"
                  >
                    No telemetry kiosks registered under your client profile.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedMachine && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[2000] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-xl shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-gray-100 flex justify-between items-center bg-gray-50">
              <h3 className="font-bold text-gray-900 flex items-center gap-2">
                <Cpu size={16} /> Financial statement:{" "}
                {selectedMachine.machineId}
              </h3>
              <button
                onClick={() => setSelectedMachine(null)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>
            <div className="p-6 space-y-6">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-gray-400 text-xs font-bold uppercase">
                    Node location
                  </p>
                  <p className="font-semibold text-gray-700 mt-1">
                    {selectedMachine.location}, {selectedMachine.state || "N/A"}
                  </p>
                </div>
                <div>
                  <p className="text-gray-400 text-xs font-bold uppercase">
                    Lifetime Taps logged
                  </p>
                  <p className="font-semibold text-gray-700 mt-1">
                    {(selectedMachine.totalTaps || 0).toLocaleString()}
                  </p>
                </div>
              </div>

              <div className="border border-gray-200 rounded-xl p-4 bg-white space-y-2.5">
                <h4 className="font-bold text-xs text-gray-400 uppercase text-center">
                  Monthly Profit &amp; Loss
                </h4>
                <div className="flex justify-between text-sm pb-2 border-b border-gray-100">
                  <span className="text-gray-600">Dispenser Revenue</span>
                  <span className="font-bold text-green-600">
                    ₹{(selectedMachine.monthlyRevenue || 0).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between text-xs pl-4 text-gray-500">
                  <span>- Monthly Rental Rent</span>
                  <span className="text-red-500">
                    ₹{(selectedMachine.rentPerMonth || 0).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between text-xs pl-4 text-gray-500">
                  <span>- Maintenance Charge</span>
                  <span className="text-red-500">
                    ₹
                    {(
                      selectedMachine.maintenanceCostPerMonth || 0
                    ).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between text-sm pt-2 border-t-2 border-gray-200 font-bold">
                  <span className="text-gray-800">Net Profit</span>
                  <span
                    className={
                      selectedMachine.monthlyNetProfit >= 0
                        ? "text-green-600"
                        : "text-red-600"
                    }
                  >
                    ₹{(selectedMachine.monthlyNetProfit || 0).toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="bg-blue-50 rounded-xl p-4 flex gap-3 text-xs text-blue-800">
                <Info size={18} className="text-blue-500 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <p className="font-bold">Dispenser Break-even analysis</p>
                  <p>
                    • Overhead demand:{" "}
                    <strong>
                      {selectedMachine.costPerTap > 0
                        ? Math.ceil(
                            ((selectedMachine.rentPerMonth || 0) +
                              (selectedMachine.maintenanceCostPerMonth || 0)) /
                              selectedMachine.costPerTap
                          )
                        : 0}{" "}
                      taps/month
                    </strong>
                    .
                  </p>
                  <p>
                    • Current monthly taps: {selectedMachine.monthlyTaps || 0}{" "}
                    taps.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
