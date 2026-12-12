"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
  getReportsAction,
  solveReportAction,
  deleteReportAction,
} from "@/actions/report.actions";
import {
  MessageSquareWarning,
  CheckCircle2,
  Trash2,
  RefreshCw,
  Calendar,
  X,
} from "lucide-react";
import { toast } from "react-toastify";

export default function AdminReportsPage() {
  const [reports, setReports] = useState<any[]>([]);
  const [stats, setStats] = useState({ total: 0, pending: 0, solved: 0 });
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  const [selectedReport, setSelectedReport] = useState<any>(null);
  const [resolutionNotes, setResolutionNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const fetchReports = useCallback(async () => {
    setLoading(true);
    const res = await getReportsAction();
    if (res.success) {
      setReports(res.data.reports || []);
      setStats(res.data.statistics || { total: 0, pending: 0, solved: 0 });
    } else {
      toast.error(res.error);
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    void getReportsAction().then((res) => {
      if (res.success) {
        setReports(res.data.reports || []);
        setStats(res.data.statistics || { total: 0, pending: 0, solved: 0 });
      } else {
        toast.error(res.error);
      }
      setLoading(false);
    });
  }, []);

  const handleSolve = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReport) return;
    setSubmitting(true);
    const res = await solveReportAction(
      selectedReport.reportId,
      resolutionNotes
    );
    if (res.success) {
      toast.success("Support ticket marked as solved!");
      setSelectedReport(null);
      setResolutionNotes("");
      await fetchReports();
    } else {
      toast.error(res.error);
    }
    setSubmitting(false);
  };

  const handleDelete = async (reportId: string) => {
    if (!confirm("Permanently delete this support ticket?")) return;
    const res = await deleteReportAction(reportId);
    if (res.success) {
      toast.success("Ticket deleted!");
      await fetchReports();
    } else {
      toast.error(res.error);
    }
  };

  const filteredReports = reports.filter((r) =>
    filter === "all" ? true : r.status === filter
  );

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
          <h1 className="text-xl font-bold text-gray-900 tracking-tight flex items-center gap-2">
            <MessageSquareWarning size={18} className="text-blue-600" />{" "}
            Customer Support Tickets
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Review, resolve, and manage incoming customer support requests
          </p>
        </div>
        <button
          onClick={fetchReports}
          className="px-3 py-1.5 bg-white border border-gray-200 rounded text-xs font-semibold text-gray-600 hover:bg-gray-50 flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
        <div className="bg-white p-4 border border-gray-200">
          <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
            Total Tickets
          </p>
          <p className="text-xl font-bold text-gray-800 mt-1 font-mono">
            {stats.total}
          </p>
        </div>
        <div className="bg-white p-4 border border-gray-200">
          <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
            Pending Review
          </p>
          <p className="text-xl font-bold text-yellow-600 mt-1 font-mono">
            {stats.pending}
          </p>
        </div>
        <div className="bg-white p-4 border border-gray-200">
          <p className="text-[10px] text-gray-400 font-bold uppercase tracking-wider">
            Resolved
          </p>
          <p className="text-xl font-bold text-green-600 mt-1 font-mono">
            {stats.solved}
          </p>
        </div>
      </div>

      <div className="flex gap-1.5 mb-4">
        {["all", "pending", "solved"].map((f) => (
          <button
            key={f}
            onClick={() => setFilter(f)}
            className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer ${
              filter === f
                ? "bg-blue-600 text-white"
                : "bg-white border border-gray-200 text-gray-600 hover:bg-gray-50"
            }`}
          >
            {f.toUpperCase()} (
            {f === "all"
              ? stats.total
              : f === "pending"
              ? stats.pending
              : stats.solved}
            )
          </button>
        ))}
      </div>

      <div className="space-y-3">
        {filteredReports.map((r) => (
          <div
            key={r.reportId}
            className="bg-white border border-gray-200 p-4 flex flex-col sm:flex-row justify-between gap-4"
          >
            <div className="space-y-1 flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm font-bold text-gray-900">{r.subject}</h3>
                <span
                  className={`inline-flex px-2 py-0.5 rounded uppercase text-[9px] font-bold ${
                    r.status === "solved"
                      ? "bg-green-50 text-green-700 border border-green-200"
                      : "bg-yellow-50 text-yellow-700 border border-yellow-200"
                  }`}
                >
                  {r.status}
                </span>
              </div>
              <p className="text-xs text-gray-600">{r.description}</p>
              {r.resolutionNotes && (
                <p className="text-xs text-green-700 bg-green-50 border border-green-100 rounded px-2.5 py-1.5 mt-2">
                  <strong>Resolution:</strong> {r.resolutionNotes}
                </p>
              )}
              <div className="flex items-center gap-3 pt-1 text-[10px] text-gray-400 font-semibold flex-wrap">
                <span className="font-mono text-gray-600">{r.reportId}</span>
                <span>•</span>
                <span>Customer: {r.customer?.email || "N/A"}</span>
                <span>•</span>
                <span className="flex items-center gap-1 font-mono">
                  <Calendar size={10} /> {new Date(r.createdAt).toLocaleString()}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {r.status === "pending" && (
                <button
                  onClick={() => {
                    setSelectedReport(r);
                    setResolutionNotes("");
                  }}
                  className="px-3 py-1.5 bg-green-600 hover:bg-green-700 text-white rounded text-xs font-semibold flex items-center gap-1 cursor-pointer"
                >
                  <CheckCircle2 size={13} /> Resolve
                </button>
              )}
              <button
                onClick={() => handleDelete(r.reportId)}
                className="p-1.5 border border-red-200 hover:bg-red-50 text-red-500 rounded cursor-pointer"
                title="Delete Ticket"
              >
                <Trash2 size={14} />
              </button>
            </div>
          </div>
        ))}

        {filteredReports.length === 0 && (
          <div className="py-12 text-center bg-white border border-gray-200 text-gray-400 text-xs">
            No support tickets found under this filter.
          </div>
        )}
      </div>

      {selectedReport && (
        <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-[2000] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-gray-100 flex justify-between items-center bg-gray-50">
              <h3 className="font-bold text-gray-900">
                Resolve Ticket {selectedReport.reportId}
              </h3>
              <button
                onClick={() => setSelectedReport(null)}
                className="text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>
            <form onSubmit={handleSolve} className="p-6 space-y-4">
              <div>
                <p className="text-xs font-bold text-gray-500 uppercase mb-1">
                  Subject
                </p>
                <p className="text-sm font-semibold text-gray-800">
                  {selectedReport.subject}
                </p>
              </div>
              <div>
                <label className="block text-xs font-bold text-gray-500 uppercase mb-1">
                  Resolution Notes
                </label>
                <textarea
                  rows={4}
                  required
                  value={resolutionNotes}
                  onChange={(e) => setResolutionNotes(e.target.value)}
                  placeholder="Describe what action was taken to resolve this issue..."
                  className="w-full border border-gray-200 rounded-xl p-3 text-sm"
                />
              </div>
              <div className="flex gap-3 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedReport(null)}
                  className="px-4 py-2 border border-gray-200 rounded-xl text-sm font-semibold text-gray-600 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 bg-green-600 hover:bg-green-700 text-white rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-50"
                >
                  {submitting ? "Saving..." : "Mark as Solved"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
