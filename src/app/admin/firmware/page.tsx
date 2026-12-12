"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  checkMachineFirmwareAction,
  getFirmwareHistoryAction,
  updateQrValueAction,
  uploadFirmwareAction,
} from "@/actions/ota.actions";
import { useResizableColumns } from "@/hooks/useResizableColumns";
import { QR_TIER_OPTIONS, getAmountFromQrValue } from "@/lib/qrTiers";
import {
  FileText,
  CheckCircle2,
  AlertCircle,
  X,
  Loader2,
  Info,
  HardDrive,
  DollarSign,
  RefreshCw,
  Edit2,
  Save,
  UploadCloud,
  TrendingUp,
} from "lucide-react";
import { toast } from "react-toastify";

export default function AdminFirmwarePage() {
  const [rowPadding, setRowPadding] = useState("py-2");
  const { widths, startResize } = useResizableColumns([60, 120, 120, 240, 200]);

  const [form, setForm] = useState({
    machineId: "",
    machineName: "",
    amount: "",
  });

  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  const [showQRPanel, setShowQRPanel] = useState(false);
  const [currentQRValue, setCurrentQRValue] = useState<number | null>(null);
  const [newQRValue, setNewQRValue] = useState("");
  const [qrUpdating, setQrUpdating] = useState(false);
  const [machineExists, setMachineExists] = useState(false);
  const [checkingMachine, setCheckingMachine] = useState(false);
  const [history, setHistory] = useState<any[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const fetchHistory = useCallback(async (mId: string) => {
    setLoadingHistory(true);
    const res = await getFirmwareHistoryAction(mId);
    if (res.success && res.data?.firmware) {
      setHistory(res.data.firmware);
    } else {
      setHistory([]);
    }
    setLoadingHistory(false);
  }, []);

  const checkMachineExists = useCallback(
    async (mId: string) => {
      if (!mId.trim()) {
        setMachineExists(false);
        setShowQRPanel(false);
        setHistory([]);
        return;
      }

      setCheckingMachine(true);
      const res = await checkMachineFirmwareAction(mId.trim());
      if (res.success && res.data?.exists) {
        setMachineExists(true);
        const qrVal = parseInt(res.data.qrValue, 10);
        setCurrentQRValue(Number.isNaN(qrVal) ? 0 : qrVal);
        setNewQRValue(res.data.qrValue || "0");
        setShowQRPanel(true);
        void fetchHistory(mId.trim());
      } else {
        setMachineExists(false);
        setShowQRPanel(false);
        setHistory([]);
      }
      setCheckingMachine(false);
    },
    [fetchHistory]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      if (form.machineId) {
        void checkMachineExists(form.machineId);
      } else {
        setMachineExists(false);
        setShowQRPanel(false);
        setHistory([]);
      }
    }, 600);
    return () => clearTimeout(timer);
  }, [form.machineId, checkMachineExists]);

  const handleFileChange = (selectedFile: File | null) => {
    if (!selectedFile) return;
    if (!selectedFile.name.endsWith(".bin")) {
      toast.error("Only .bin firmware binary files are allowed.");
      return;
    }
    if (selectedFile.size > 15 * 1024 * 1024) {
      toast.error("File size should be less than 15MB.");
      return;
    }
    setFile(selectedFile);
  };

  const handleQRUpdate = async () => {
    if (newQRValue === "") {
      toast.warn("Please select a QR mapping value.");
      return;
    }
    setQrUpdating(true);
    const res = await updateQrValueAction(form.machineId, Number(newQRValue));
    if (res.success) {
      setCurrentQRValue(Number(newQRValue));
      toast.success(res.message || "QR mapping value updated!");
      await fetchHistory(form.machineId);
    } else {
      toast.error(res.error);
    }
    setQrUpdating(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.machineId || !form.machineName || !form.amount) {
      toast.warn("Please complete all machine information fields.");
      return;
    }

    const fd = new FormData();
    fd.append("machineId", form.machineId);
    fd.append("machineName", form.machineName);
    fd.append("amount", form.amount);
    if (file) fd.append("file", file);

    setLoading(true);
    const res = await uploadFirmwareAction(fd);
    if (res.success) {
      toast.success(res.message || "Operation completed successfully.");
      setFile(null);
      await checkMachineExists(form.machineId);
    } else {
      toast.error(res.error);
    }
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="bg-white border border-gray-200 p-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-xl font-bold text-gray-900 tracking-tight">
              Firmware &amp; QR Management
            </h1>
            <p className="text-xs text-gray-500 mt-1">
              Update machine software versions and manage UPI cost-tier
              overrides.
            </p>
          </div>
          {form.machineId && machineExists && currentQRValue !== null && (
            <div className="bg-gray-50 border border-gray-200 px-3 py-2 text-gray-800 text-xs">
              <span className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">
                Active Cost Config
              </span>
              <div className="text-lg font-bold font-mono">
                ₹{getAmountFromQrValue(currentQRValue)}
              </div>
              <div className="text-[9px] text-gray-400 font-mono">
                Tier Index: {currentQRValue}
              </div>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-white border border-gray-200 p-6">
            <h2 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-4 flex items-center gap-2">
              <UploadCloud size={15} className="text-blue-500" /> Upload
              Software Update
            </h2>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500">
                    Machine ID
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                      <HardDrive size={14} />
                    </div>
                    <input
                      type="text"
                      value={form.machineId}
                      onChange={(e) =>
                        setForm({ ...form, machineId: e.target.value })
                      }
                      placeholder="e.g., FP_MACHINE_01"
                      className="block w-full pl-9 pr-3 py-1.5 border border-gray-200 rounded text-xs font-mono"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500">
                    Machine Friendly Name
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                      <Info size={14} />
                    </div>
                    <input
                      type="text"
                      value={form.machineName}
                      onChange={(e) =>
                        setForm({ ...form, machineName: e.target.value })
                      }
                      placeholder="e.g., Koramangala Kiosk 01"
                      className="block w-full pl-9 pr-3 py-1.5 border border-gray-200 rounded text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500">
                  Target Amount Tier
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                    <DollarSign size={14} />
                  </div>
                  <select
                    value={form.amount}
                    onChange={(e) =>
                      setForm({ ...form, amount: e.target.value })
                    }
                    className="block w-full pl-9 pr-3 py-1.5 border border-gray-200 rounded text-xs cursor-pointer"
                  >
                    <option value="">Select Target Price Tier</option>
                    {QR_TIER_OPTIONS.map((t) => (
                      <option key={t.index} value={String(t.amount)}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500">
                  Firmware File (.bin){" "}
                  <span className="text-gray-400 font-normal">
                    (Optional for info updates)
                  </span>
                </label>
                <div
                  onDragEnter={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={(e) => {
                    e.preventDefault();
                    setDragActive(false);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragActive(false);
                    if (e.dataTransfer.files?.[0]) {
                      handleFileChange(e.dataTransfer.files[0]);
                    }
                  }}
                  className={`relative border border-dashed p-6 flex flex-col items-center justify-center min-h-[140px] cursor-pointer ${
                    dragActive
                      ? "border-blue-500 bg-blue-50/10"
                      : "border-gray-200 hover:border-gray-300 bg-gray-50/20"
                  }`}
                >
                  <input
                    type="file"
                    accept=".bin"
                    onChange={(e) =>
                      handleFileChange(e.target.files?.[0] || null)
                    }
                    className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                  />

                  {!file ? (
                    <div className="text-center space-y-2">
                      <UploadCloud size={20} className="mx-auto text-gray-400" />
                      <div>
                        <p className="text-xs font-bold text-gray-800">
                          Drag and drop firmware file here
                        </p>
                        <p className="text-[10px] text-gray-400 mt-0.5">
                          Only .bin files up to 15MB are accepted
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-3 bg-blue-50/40 border border-blue-100 p-3 rounded w-full max-w-sm relative">
                      <div className="p-2 bg-blue-500 text-white rounded">
                        <FileText size={16} />
                      </div>
                      <div className="flex-1 min-w-0 pr-6">
                        <p className="text-xs font-bold text-blue-900 truncate">
                          {file.name}
                        </p>
                        <p className="text-[10px] text-blue-500 mt-0.5 font-mono">
                          {(file.size / (1024 * 1024)).toFixed(2)} MB
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          setFile(null);
                        }}
                        className="absolute right-3 p-1 text-blue-400 hover:text-blue-600 bg-blue-50 rounded cursor-pointer"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-bold py-2.5 px-4 rounded text-xs cursor-pointer disabled:opacity-50"
              >
                {loading ? (
                  <>
                    <Loader2 size={14} className="animate-spin" /> Working...
                  </>
                ) : (
                  <>
                    <Save size={14} /> Apply Configuration
                  </>
                )}
              </button>
            </form>
          </div>

          <div className="space-y-6">
            {showQRPanel && (
              <div className="bg-white border border-gray-200 p-6">
                <h2 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-3 flex items-center gap-2">
                  <TrendingUp size={14} className="text-indigo-500" /> Cost Tier
                  Modifier
                </h2>
                <p className="text-[11px] text-gray-500 mb-4 leading-relaxed">
                  Modify the cost tier index dynamically over MQTT without
                  reflashing firmware.
                </p>

                <div className="space-y-4">
                  <div className="space-y-1">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-500">
                      New Pricing Map
                    </label>
                    <select
                      value={newQRValue}
                      onChange={(e) => setNewQRValue(e.target.value)}
                      className="block w-full px-2.5 py-1.5 border border-gray-200 rounded text-xs font-medium text-gray-900 bg-gray-50/30"
                    >
                      {QR_TIER_OPTIONS.map((t) => (
                        <option key={t.index} value={String(t.index)}>
                          {t.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={handleQRUpdate}
                    disabled={
                      qrUpdating || newQRValue === currentQRValue?.toString()
                    }
                    className="w-full flex items-center justify-center gap-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 px-4 rounded text-xs cursor-pointer disabled:opacity-50"
                  >
                    {qrUpdating ? (
                      <Loader2 size={12} className="animate-spin" />
                    ) : (
                      <Edit2 size={12} />
                    )}{" "}
                    Save overrides
                  </button>
                </div>
              </div>
            )}

            <div className="bg-white border border-gray-200 p-6 space-y-3">
              <h3 className="text-[10px] font-bold uppercase tracking-wider text-gray-400">
                Node Status
              </h3>

              {checkingMachine ? (
                <div className="flex items-center gap-2 text-[11px] text-gray-500 py-1 font-mono">
                  <Loader2 size={14} className="animate-spin text-blue-500" />{" "}
                  Searching database records...
                </div>
              ) : form.machineId ? (
                machineExists ? (
                  <div className="flex items-start gap-2 bg-green-50 text-green-800 p-3 border border-green-200 text-xs">
                    <CheckCircle2
                      size={14}
                      className="text-green-600 mt-0.5 shrink-0"
                    />
                    <div>
                      <span className="font-bold uppercase text-[10px]">
                        Kiosk Profile Verified
                      </span>
                      <p className="text-green-600">
                        This machine has existing firmware records.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-start gap-2 bg-amber-50 text-amber-800 p-3 border border-amber-200 text-xs">
                    <AlertCircle
                      size={14}
                      className="text-amber-600 mt-0.5 shrink-0"
                    />
                    <div>
                      <span className="font-bold uppercase text-[10px]">
                        New Kiosk Profile
                      </span>
                      <p className="text-amber-600">
                        No records found. Upload a .bin file to initialize.
                      </p>
                    </div>
                  </div>
                )
              ) : (
                <div className="flex items-start gap-2 bg-gray-50 text-gray-500 p-3 border border-gray-200 text-[11px]">
                  <Info size={14} className="text-gray-400 mt-0.5 shrink-0" />
                  <div>
                    Type a Machine ID in the form to pull version logs and
                    pricing configurations.
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {form.machineId && machineExists && (
          <div className="bg-white border border-gray-200 p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xs font-bold text-gray-700 uppercase tracking-wider flex items-center gap-2">
                <FileText size={14} className="text-blue-500" /> Version History
                Logs
              </h2>
              <div className="flex items-center gap-2">
                <select
                  value={rowPadding}
                  onChange={(e) => setRowPadding(e.target.value)}
                  className="bg-white border border-gray-200 px-2 py-1 rounded text-[10px] cursor-pointer font-semibold text-gray-600"
                >
                  <option value="py-1">Compact Height</option>
                  <option value="py-2.5">Standard Height</option>
                  <option value="py-4">Tall Height</option>
                </select>
                <button
                  onClick={() => fetchHistory(form.machineId)}
                  className="p-1 text-gray-400 hover:text-blue-500 rounded cursor-pointer"
                >
                  <RefreshCw
                    size={14}
                    className={loadingHistory ? "animate-spin" : ""}
                  />
                </button>
              </div>
            </div>

            {loadingHistory ? (
              <div className="flex items-center justify-center py-8 text-xs text-gray-400 gap-2 font-mono">
                <Loader2 size={14} className="animate-spin text-blue-500" />{" "}
                Reading repository logs...
              </div>
            ) : history.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse table-fixed min-w-[650px]">
                  <colgroup>
                    {widths.map((w, i) => (
                      <col key={i} style={{ width: w }} />
                    ))}
                  </colgroup>
                  <thead>
                    <tr className="bg-gray-50 border-b border-gray-200 text-gray-500 font-semibold text-[10px] uppercase tracking-wider select-none">
                      {[
                        "S.No",
                        "Version",
                        "Cost Tier",
                        "Uploaded Date",
                        "Download URL",
                      ].map((label, i) => (
                        <th
                          key={label}
                          className={`py-2.5 px-4 relative ${
                            i < 4 ? "border-r border-gray-200" : ""
                          } ${i === 2 ? "text-right" : ""}`}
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
                  <tbody className="divide-y divide-gray-200 text-xs text-gray-800">
                    {history.map((fw, index) => (
                      <tr key={index} className="hover:bg-gray-50/50">
                        <td
                          className={`${rowPadding} px-4 border-r border-gray-200 font-mono text-gray-500`}
                        >
                          {index + 1}
                        </td>
                        <td
                          className={`${rowPadding} px-4 border-r border-gray-200`}
                        >
                          <span className="inline-flex px-1.5 py-0.5 bg-blue-50 border border-blue-200 text-blue-600 rounded text-[10px] font-bold font-mono">
                            v{fw.version}
                          </span>
                        </td>
                        <td
                          className={`${rowPadding} px-4 border-r border-gray-200 text-right font-mono font-medium`}
                        >
                          ₹{getAmountFromQrValue(fw.qrvalue)}
                        </td>
                        <td
                          className={`${rowPadding} px-4 border-r border-gray-200 font-mono text-[11px] text-gray-500`}
                        >
                          {new Date(fw.uploadedAt).toLocaleString()}
                        </td>
                        <td className={`${rowPadding} px-4`}>
                          <a
                            href={fw.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-blue-600 hover:underline text-[11px] font-medium"
                          >
                            Download Firmware File
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-8 text-gray-400 text-xs">
                No firmware logs recorded for this machine.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
