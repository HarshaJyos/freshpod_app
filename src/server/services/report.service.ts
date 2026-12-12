import connectDB from "@/server/db/connect";
import Report from "@/server/db/models/report.model";
import { UserRoleType } from "@/server/db/models/user.model";
import { serializeDoc } from "@/lib/utils";

export class ReportService {
  static async getReports(userId: string, role: UserRoleType) {
    await connectDB();
    let query: Record<string, unknown> = { isDeleted: { $ne: true } };
    if (role === "customer") {
      query = { "customer.id": userId, isDeleted: { $ne: true } };
    } else if (role !== "admin") {
      throw new Error("Forbidden");
    }

    const reports = await Report.find(query).sort({ createdAt: -1 }).lean();
    const total = reports.length;
    const pending = reports.filter((r) => r.status === "pending").length;
    const solved = reports.filter((r) => r.status === "solved").length;

    return serializeDoc({
      reports,
      statistics: { total, pending, solved },
    });
  }

  static async createReport(
    userId: string,
    email: string,
    subject: string,
    description: string
  ) {
    await connectDB();
    const reportId = `REP_${Date.now()}_${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    const report = await Report.create({
      reportId,
      customer: {
        id: userId,
        email,
      },
      subject,
      description,
      status: "pending",
    });

    return serializeDoc(report.toObject());
  }

  static async getReportDetail(
    reportId: string,
    userId: string,
    role: UserRoleType
  ) {
    await connectDB();
    let query: Record<string, unknown> = { reportId, isDeleted: { $ne: true } };
    if (role === "customer") {
      query = { reportId, "customer.id": userId, isDeleted: { $ne: true } };
    } else if (role !== "admin") {
      throw new Error("Forbidden");
    }

    const report = await Report.findOne(query).lean();
    return report ? serializeDoc(report) : null;
  }

  static async markReportSolved(reportId: string, resolutionNotes: string) {
    await connectDB();
    const report = await Report.findOne({ reportId, isDeleted: { $ne: true } });
    if (!report) throw new Error("Report ticket not found");

    const updated = await report.markAsSolved(resolutionNotes);
    return serializeDoc(updated.toObject());
  }

  static async deleteReport(reportId: string) {
    await connectDB();
    const report = await Report.findOne({ reportId });
    if (!report) throw new Error("Report ticket not found");
    await report.deleteOne();
    return serializeDoc(report.toObject());
  }
}
