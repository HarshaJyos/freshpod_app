"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/server/auth/session";
import { ReportService } from "@/server/services/report.service";
import { CreateReportSchema, SolveReportSchema } from "@/lib/validators";
import { ActionResult, handleActionError } from "./_shared";

export async function getReportsAction(): Promise<
  ActionResult<{
    reports: any[];
    statistics: { total: number; pending: number; solved: number };
  }>
> {
  try {
    const session = await requireRole(["admin", "customer"], {
      allowCookieRefresh: true,
    });
    const data = await ReportService.getReports(session.id, session.role);
    return { success: true, data };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function createReportAction(input: {
  subject: string;
  description: string;
}): Promise<ActionResult<any>> {
  try {
    const session = await requireRole(["customer"], {
      allowCookieRefresh: true,
    });
    const parsed = CreateReportSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid report fields",
      };
    }

    const report = await ReportService.createReport(
      session.id,
      session.email,
      parsed.data.subject,
      parsed.data.description
    );
    revalidatePath("/customer/reports");
    revalidatePath("/admin/reports");
    return {
      success: true,
      data: report,
      message: "Support report created successfully",
    };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function getReportDetailAction(
  reportId: string
): Promise<ActionResult<any>> {
  try {
    const session = await requireRole(["admin", "customer"], {
      allowCookieRefresh: true,
    });
    const report = await ReportService.getReportDetail(
      reportId,
      session.id,
      session.role
    );
    if (!report) {
      return { success: false, error: "Report ticket not found or access denied" };
    }
    return { success: true, data: report };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function solveReportAction(
  reportId: string,
  notes: string
): Promise<ActionResult<any>> {
  try {
    await requireRole(["admin"], { allowCookieRefresh: true });
    const parsed = SolveReportSchema.safeParse({ notes });
    if (!parsed.success) {
      return { success: false, error: "Invalid resolution notes" };
    }

    const report = await ReportService.markReportSolved(
      reportId,
      parsed.data.notes
    );
    revalidatePath("/admin/reports");
    revalidatePath("/customer/reports");
    return {
      success: true,
      data: report,
      message: "Support ticket resolved successfully",
    };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function deleteReportAction(
  reportId: string
): Promise<ActionResult<null>> {
  try {
    await requireRole(["admin"], { allowCookieRefresh: true });
    await ReportService.deleteReport(reportId);
    revalidatePath("/admin/reports");
    return {
      success: true,
      data: null,
      message: "Support ticket deleted successfully",
    };
  } catch (err) {
    return handleActionError(err);
  }
}
