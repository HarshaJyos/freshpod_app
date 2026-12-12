"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { Droplets, X, RefreshCw, CheckCircle2 } from "lucide-react";
import {
  getRefillStatusAction,
  updateRefillAction,
} from "@/actions/machine.actions";

interface SanitizationIndicatorProps {
  totalTaps: number;
  machineId: string;
  containerSize?: number;
  usagePerTap?: number;
}

export function SanitizationIndicator({
  totalTaps,
  machineId,
  containerSize = 5,
  usagePerTap = 0.012,
}: SanitizationIndicatorProps) {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [refillData, setRefillData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const fetchRefillData = useCallback(async () => {
    if (!machineId) {
      setLoading(false);
      return;
    }
    const res = await getRefillStatusAction(machineId);
    if (res.success && res.data?.hasRefill) {
      setRefillData(res.data);
    } else {
      setRefillData({ hasRefill: false, startTapCount: 0 });
    }
    setLoading(false);
  }, [machineId]);

  useEffect(() => {
    if (!machineId) {
      void Promise.resolve().then(() => setLoading(false));
      return;
    }
    void getRefillStatusAction(machineId).then((res) => {
      if (res.success && res.data?.hasRefill) {
        setRefillData(res.data);
      } else {
        setRefillData({ hasRefill: false, startTapCount: 0 });
      }
      setLoading(false);
    });
  }, [machineId]);

  const percentage = useMemo(() => {
    if (!refillData || !refillData.hasRefill) {
      const usedLiquid = totalTaps * usagePerTap;
      const remaining = Math.max(0, containerSize - usedLiquid);
      return Math.min(100, (remaining / containerSize) * 100);
    }
    const startTapCount = refillData.startTapCount || 0;
    const tapsSinceRefill = Math.max(0, totalTaps - startTapCount);
    const usedLiquid = tapsSinceRefill * usagePerTap;
    const remaining = Math.max(0, containerSize - usedLiquid);
    return Math.min(100, (remaining / containerSize) * 100);
  }, [refillData, totalTaps, containerSize, usagePerTap]);

  const getStatusDot = () => {
    if (loading) return "⏳";
    if (percentage > 60) return "🟦";
    if (percentage > 30) return "🟨";
    return "🟥";
  };

  const getStatusColor = () => {
    if (percentage > 60) return "text-blue-600";
    if (percentage > 30) return "text-yellow-600";
    return "text-red-600";
  };

  if (loading) {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-gray-200 bg-gray-50">
        <div className="w-3 h-3 border-2 border-gray-300 border-t-transparent rounded-full animate-spin" />
        <span className="text-xs text-gray-400">Loading</span>
      </span>
    );
  }

  return (
    <>
      <button
        onClick={() => setIsModalOpen(true)}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border border-gray-200 hover:border-blue-400 hover:bg-blue-50 transition-all group cursor-pointer"
        title="Click for sanitization details"
      >
        <span className="text-sm">{getStatusDot()}</span>
        <span className={`text-xs font-bold ${getStatusColor()}`}>
          {Math.round(percentage)}%
        </span>
        <Droplets
          size={12}
          className={
            percentage > 60
              ? "text-blue-500"
              : percentage > 30
              ? "text-yellow-500"
              : "text-red-500"
          }
        />
        {refillData?.hasRefill && (
          <span className="text-[8px] text-green-500 ml-0.5">✓</span>
        )}
      </button>

      {isModalOpen && (
        <div
          className="fixed inset-0 z-[2000] flex items-center justify-center p-2 sm:p-4 bg-black/50 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsModalOpen(false);
          }}
        >
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm max-h-[90vh] overflow-y-auto">
            <div className="sticky top-0 bg-white border-b border-gray-100 px-4 py-3 flex justify-between items-center rounded-t-2xl z-10">
              <div className="flex items-center gap-2">
                <div
                  className={`p-1.5 rounded-lg ${
                    percentage > 60
                      ? "bg-blue-100 text-blue-600"
                      : percentage > 30
                      ? "bg-yellow-100 text-yellow-600"
                      : "bg-red-100 text-red-600"
                  }`}
                >
                  <Droplets size={16} />
                </div>
                <div>
                  <h3 className="font-bold text-sm text-gray-900">
                    Sanitization
                  </h3>
                  <p className="text-[10px] text-gray-500 font-mono">
                    #{machineId}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="p-1.5 hover:bg-gray-100 rounded-lg transition-colors cursor-pointer"
              >
                <X size={16} className="text-gray-500" />
              </button>
            </div>

            <div className="p-4">
              <SanitizationLevel
                machineId={machineId}
                totalTaps={totalTaps}
                containerSize={containerSize}
                usagePerTap={usagePerTap}
                externalRefillData={refillData}
                onRefillComplete={() => {
                  void fetchRefillData();
                  setIsModalOpen(false);
                }}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}

interface SanitizationLevelProps {
  machineId: string;
  totalTaps: number;
  containerSize?: number;
  usagePerTap?: number;
  externalRefillData?: any;
  onRefillComplete?: () => void;
}

export function SanitizationLevel({
  machineId,
  totalTaps,
  containerSize = 5,
  usagePerTap = 0.012,
  externalRefillData,
  onRefillComplete,
}: SanitizationLevelProps) {
  const [isRefilling, setIsRefilling] = useState(false);
  const [refillProgress, setRefillProgress] = useState(0);
  const [refillSuccess, setRefillSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [hasRefill, setHasRefill] = useState(
    Boolean(externalRefillData?.hasRefill)
  );
  const [startTapCount, setStartTapCount] = useState(
    externalRefillData?.startTapCount || 0
  );
  const [refillQuantity] = useState(
    externalRefillData?.containerSize || containerSize
  );

  const tapsSinceRefill = hasRefill
    ? Math.max(0, totalTaps - startTapCount)
    : totalTaps;
  const usedLiters = tapsSinceRefill * usagePerTap;
  const liquidLevel = Math.max(0, refillQuantity - usedLiters);
  const percentage = Math.min(100, (liquidLevel / refillQuantity) * 100);

  const handleRefill = async () => {
    if (isRefilling) return;
    setError(null);
    setIsRefilling(true);
    setRefillProgress(0);
    setRefillSuccess(false);

    const res = await updateRefillAction(machineId, {
      tapCount: totalTaps || 0,
      containerSize: refillQuantity,
      usagePerTap,
    });

    if (!res.success) {
      setError(res.error);
      setIsRefilling(false);
      return;
    }

    setStartTapCount(totalTaps || 0);
    setHasRefill(true);
    setRefillSuccess(true);

    let progress = 0;
    const interval = setInterval(() => {
      progress += 10;
      setRefillProgress(progress);
      if (progress >= 100) {
        clearInterval(interval);
        setIsRefilling(false);
        if (onRefillComplete) {
          setTimeout(onRefillComplete, 600);
        }
      }
    }, 40);
  };

  const formatLiters = (liters: number) => {
    if (liters < 0.001) return "0 mL";
    if (liters < 1) return `${Math.round(liters * 1000)} mL`;
    return `${liters.toFixed(2)} L`;
  };

  const liquidColor =
    percentage > 60
      ? "from-blue-500 to-blue-400"
      : percentage > 30
      ? "from-yellow-500 to-yellow-400"
      : "from-red-500 to-red-400";

  return (
    <div className="space-y-3">
      {error && (
        <div className="p-2 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
          {error}
        </div>
      )}

      {refillSuccess && (
        <div className="p-2 bg-green-50 border border-green-200 rounded-lg flex items-center gap-2">
          <CheckCircle2 size={14} className="text-green-600" />
          <p className="text-[10px] text-green-700 font-medium">
            Refill completed! Fluid is at 100% capacity.
          </p>
        </div>
      )}

      <div className="flex items-center justify-between p-2 bg-gray-50 rounded-xl border border-gray-100">
        <div className="flex items-center gap-2">
          <div
            className={`w-2 h-2 rounded-full ${
              percentage > 60
                ? "bg-blue-500"
                : percentage > 30
                ? "bg-yellow-500"
                : "bg-red-500"
            }`}
          />
          <span className="text-xs font-semibold text-gray-700">
            {percentage > 60
              ? "Optimal"
              : percentage > 30
              ? "Moderate"
              : "Refill Critical"}
          </span>
        </div>
        <span className="text-sm font-bold text-gray-900">
          {Math.round(percentage)}%
        </span>
      </div>

      <div className="p-3 bg-blue-50/50 rounded-xl border border-blue-100 text-xs text-gray-600 space-y-1">
        <div className="flex justify-between font-bold text-gray-800">
          <span>Container Size:</span>
          <span>{refillQuantity}L</span>
        </div>
        <div>Usage Rate: {usagePerTap * 1000} ml/tap</div>
        <div>Taps logged since refill: {tapsSinceRefill.toLocaleString()}</div>
        <div>Fluid consumed: {formatLiters(usedLiters)}</div>
      </div>

      <div className="relative bg-gray-100 rounded-xl p-0.5 border border-gray-200">
        <div
          className={`relative h-12 rounded-lg bg-gradient-to-r ${liquidColor} transition-all duration-700`}
          style={{ width: `${percentage}%` }}
        />
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-sm font-black text-gray-900">
            {Math.round(percentage)}% Remaining
          </span>
        </div>
      </div>

      <button
        onClick={handleRefill}
        disabled={isRefilling}
        className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-xl text-xs flex items-center justify-center gap-2 cursor-pointer shadow-md disabled:opacity-50"
      >
        <RefreshCw size={14} className={isRefilling ? "animate-spin" : ""} />
        {isRefilling
          ? `Refilling Kiosk (${refillProgress}%)`
          : "Refill to Full Container"}
      </button>
    </div>
  );
}
