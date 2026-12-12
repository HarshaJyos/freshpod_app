"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { getMachinesAction } from "@/actions/machine.actions";
import { SanitizationIndicator } from "@/components/Sanitization";
import { useResizableColumns } from "@/hooks/useResizableColumns";
import { useIsMounted } from "@/hooks/useIsMounted";
import {
  TrendingUp,
  PieChart,
  Target,
  Cpu,
  Filter,
  RefreshCw,
  Activity,
  DollarSign,
  MapPin,
} from "lucide-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
  AreaChart,
  Area,
} from "recharts";

export default function AdminAnalyticsPage() {
  const [machines, setMachines] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const mounted = useIsMounted();

  const [dateRange, setDateRange] = useState("lifetime");
  const [selectedMachine, setSelectedMachine] = useState("");
  const [selectedState, setSelectedState] = useState("");
  const [selectedCountry, setSelectedCountry] = useState("");
  const [showFilters, setShowFilters] = useState(false);

  const { widths, startResize } = useResizableColumns([
    60, 240, 160, 260, 120,
  ]);
  const [rowPadding, setRowPadding] = useState("py-2");

  const fetchMachines = useCallback(async () => {
    setLoading(true);
    const res = await getMachinesAction();
    if (res.success) setMachines(res.data || []);
    setLoading(false);
  }, []);

  useEffect(() => {
    void getMachinesAction().then((res) => {
      if (res.success) setMachines(res.data || []);
      setLoading(false);
    });
  }, []);

  const filterOptions = useMemo(() => {
    const states = new Set<string>();
    const countries = new Set<string>();
    const machineIds: string[] = [];

    machines.forEach((m) => {
      machineIds.push(m.machineId);
      if (m.state) states.add(m.state);
      if (m.country) countries.add(m.country);
    });

    return {
      states: Array.from(states).sort(),
      countries: Array.from(countries).sort(),
      machineIds,
    };
  }, [machines]);

  const analyticsData = useMemo(() => {
    let filtered = [...machines];
    if (selectedState) {
      filtered = filtered.filter((m) => m.state === selectedState);
    }
    if (selectedCountry) {
      filtered = filtered.filter((m) => m.country === selectedCountry);
    }
    if (selectedMachine) {
      filtered = filtered.filter((m) => m.machineId === selectedMachine);
    }

    let totalTaps = 0;
    let totalRevenue = 0;
    let activeNodes = 0;
    const dateMap: Record<string, number> = {};
    const machineRevenueList: { name: string; taps: number; revenue: number }[] =
      [];

    const now = new Date();
    const currentYear = now.getFullYear();
    const currentMonth = now.getMonth();

    filtered.forEach((m) => {
      const logs = m.logs || {};
      const costPerTap = m.costPerTap || 70;
      let machineTaps = 0;

      Object.entries(logs).forEach(([dateStr, log]: [string, any]) => {
        const logDate = new Date(dateStr);
        if (isNaN(logDate.getTime())) return;
        const count = log?.tapCount || log?.taps || log?.count || 0;

        if (dateRange === "month") {
          if (
            logDate.getFullYear() !== currentYear ||
            logDate.getMonth() !== currentMonth
          ) {
            return;
          }
        } else if (dateRange === "week") {
          const diffDays = Math.ceil(
            Math.abs(now.getTime() - logDate.getTime()) / (1000 * 60 * 60 * 24)
          );
          if (diffDays > 7) return;
        }

        machineTaps += count;
        const key = `${logDate.getDate()}/${logDate.getMonth() + 1}`;
        dateMap[key] = (dateMap[key] || 0) + count;
      });

      totalTaps += machineTaps;
      const machineRevenue =
        m.totalRevenue !== undefined ? m.totalRevenue : machineTaps * costPerTap;
      totalRevenue += machineRevenue;

      if (machineTaps > 0) activeNodes++;

      machineRevenueList.push({
        name: m.machineId,
        taps: machineTaps,
        revenue: machineRevenue,
      });
    });

    const tapsByDate = Object.entries(dateMap)
      .slice(-10)
      .map(([date, taps]) => ({ date, taps }));

    return {
      totalTaps,
      totalRevenue,
      averageEfficiency:
        filtered.length > 0 ? (activeNodes / filtered.length) * 100 : 0,
      activeNodes,
      tapsByDate,
      revenueByMachine: machineRevenueList
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 5),
      averageTapsPerMachine:
        filtered.length > 0 ? Math.round(totalTaps / filtered.length) : 0,
    };
  }, [machines, dateRange, selectedMachine, selectedState, selectedCountry]);

  if (loading) {
    return (
      <div className="flex h-[80vh] items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-4 border-gray-200 border-t-blue-500" />
      </div>
    );
  }

  return (
    <div className="w-full p-4 md:p-6 bg-gray-50 min-h-screen">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-8">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">
            Advanced Analytics &amp; Telemetry
          </h1>
          <p className="text-gray-500 text-sm mt-1">
            Deep analysis on dispenser metrics, usage volumes, and fluid levels
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={fetchMachines}
            className="p-2.5 bg-white border border-gray-200 text-gray-600 hover:text-gray-800 rounded-xl shadow-sm cursor-pointer"
          >
            <RefreshCw size={16} />
          </button>
          <button
            onClick={() => setShowFilters((p) => !p)}
            className={`px-4 py-2 border rounded-xl text-sm font-semibold flex items-center gap-2 cursor-pointer shadow-sm ${
              showFilters
                ? "bg-blue-50 border-blue-200 text-blue-600"
                : "bg-white border-gray-200 text-gray-600 hover:bg-gray-50"
            }`}
          >
            <Filter size={15} /> Filters
          </button>
        </div>
      </div>

      {showFilters && (
        <div className="bg-white p-6 rounded-2xl border border-gray-100 shadow-sm grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase mb-2">
              Usage Period
            </label>
            <select
              value={dateRange}
              onChange={(e) => setDateRange(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm cursor-pointer"
            >
              <option value="lifetime">Lifetime</option>
              <option value="month">This Month</option>
              <option value="week">Last 7 Days</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase mb-2">
              Node Kiosk
            </label>
            <select
              value={selectedMachine}
              onChange={(e) => setSelectedMachine(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm cursor-pointer"
            >
              <option value="">All Kiosks</option>
              {filterOptions.machineIds.map((id) => (
                <option key={id} value={id}>
                  {id}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase mb-2">
              State / Region
            </label>
            <select
              value={selectedState}
              onChange={(e) => setSelectedState(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm cursor-pointer"
            >
              <option value="">All States</option>
              {filterOptions.states.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-gray-500 uppercase mb-2">
              Country
            </label>
            <select
              value={selectedCountry}
              onChange={(e) => setSelectedCountry(e.target.value)}
              className="w-full bg-gray-50 border border-gray-200 rounded-xl px-3 py-2 text-sm cursor-pointer"
            >
              <option value="">All Countries</option>
              {filterOptions.countries.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        {[
          {
            label: "Aggregate Taps",
            val: analyticsData.totalTaps.toLocaleString(),
            sub: `Avg ${analyticsData.averageTapsPerMachine} / machine`,
            icon: <Activity size={16} />,
          },
          {
            label: "Total Yield",
            val: `₹${analyticsData.totalRevenue.toLocaleString()}`,
            sub: "Period Revenue",
            icon: <DollarSign size={16} />,
          },
          {
            label: "Fleet Uptime",
            val: `${analyticsData.averageEfficiency.toFixed(1)}%`,
            sub: `${analyticsData.activeNodes} Active Kiosks`,
            icon: <Target size={16} />,
          },
          {
            label: "Active Nodes",
            val: `${analyticsData.activeNodes} / ${machines.length}`,
            sub: "Fleet Capacity",
            icon: <Cpu size={16} />,
          },
        ].map((stat, i) => (
          <div
            key={i}
            className="bg-white p-4 border border-gray-200 flex items-center justify-between"
          >
            <div>
              <p className="text-gray-400 text-[10px] font-bold uppercase tracking-wider">
                {stat.label}
              </p>
              <p className="text-xl font-bold text-gray-800 mt-1 font-mono">
                {stat.val}
              </p>
              <p className="text-[9px] text-gray-400 font-semibold mt-0.5">
                {stat.sub}
              </p>
            </div>
            <span className="text-gray-400">{stat.icon}</span>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
        <div className="bg-white p-4 border border-gray-200">
          <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-4 flex items-center gap-2">
            <TrendingUp size={14} /> Telemetry Dispensation Volume
          </h3>
          {mounted && analyticsData.tapsByDate.length > 0 ? (
            <div className="w-full h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={analyticsData.tapsByDate}>
                  <defs>
                    <linearGradient id="colorTaps" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.8} />
                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#F3F4F6"
                  />
                  <XAxis
                    dataKey="date"
                    tick={{ fontSize: 10, fill: "#9CA3AF" }}
                  />
                  <YAxis tick={{ fontSize: 10, fill: "#9CA3AF" }} />
                  <Tooltip />
                  <Area
                    type="monotone"
                    dataKey="taps"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#colorTaps)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-gray-400 text-xs">
              No dispensation logs in selected period
            </div>
          )}
        </div>

        <div className="bg-white p-4 border border-gray-200">
          <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-4 flex items-center gap-2">
            <PieChart size={14} /> Revenue Breakdown by Node
          </h3>
          {mounted && analyticsData.revenueByMachine.length > 0 ? (
            <div className="w-full h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analyticsData.revenueByMachine}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    vertical={false}
                    stroke="#F3F4F6"
                  />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 10, fill: "#9CA3AF" }}
                  />
                  <YAxis tick={{ fontSize: 10, fill: "#9CA3AF" }} />
                  <Tooltip
                    formatter={(value: any) => [`₹${value}`, "Revenue"]}
                  />
                  <Legend />
                  <Bar
                    dataKey="revenue"
                    fill="#10B981"
                    radius={[2, 2, 0, 0]}
                    name="Yield (₹)"
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 flex items-center justify-center text-gray-400 text-xs">
              No machine revenue logs recorded
            </div>
          )}
        </div>
      </div>

      <div className="bg-white border border-gray-200 overflow-hidden">
        <div className="p-4 border-b border-gray-200 bg-gray-50 flex items-center justify-between">
          <h3 className="text-xs font-bold text-gray-700 uppercase tracking-wider">
            Sanitization Fluid Status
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
                  "ID / Location",
                  "Total Taps Logged",
                  "Fluid Capacity Remaining",
                  "Status",
                ].map((label, i) => (
                  <th
                    key={label}
                    className={`py-2.5 px-4 relative ${
                      i < 4 ? "border-r border-gray-200" : "text-center"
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
            <tbody className="divide-y divide-gray-200">
              {machines.length > 0 ? (
                machines.map((m, index) => (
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
                      <p className="font-bold text-gray-800 font-mono">
                        {m.machineId}
                      </p>
                      <p className="text-[10px] text-gray-400 flex items-center gap-1">
                        <MapPin size={10} /> {m.location}
                      </p>
                    </td>
                    <td
                      className={`${rowPadding} px-4 border-r border-gray-200 text-right font-mono font-medium`}
                    >
                      {Number(m.totalTaps || 0).toLocaleString()}
                    </td>
                    <td
                      className={`${rowPadding} px-4 border-r border-gray-200 font-mono`}
                    >
                      <SanitizationIndicator
                        totalTaps={m.totalTaps || 0}
                        machineId={m.machineId}
                      />
                    </td>
                    <td className={`${rowPadding} px-4 text-center`}>
                      <span
                        className={`inline-flex px-2 py-0.5 text-[9px] font-bold rounded uppercase ${
                          m.status === "active"
                            ? "bg-green-50 text-green-700 border border-green-200"
                            : "bg-yellow-50 text-yellow-700 border border-yellow-200"
                        }`}
                      >
                        {m.status}
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-gray-400">
                    No telemetry machines currently active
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
