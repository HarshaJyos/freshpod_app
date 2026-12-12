"use server";

import { revalidatePath } from "next/cache";
import { requireSession } from "@/server/auth/session";
import { PaymentService } from "@/server/services/payment.service";
import { ActionResult, handleActionError } from "./_shared";

export async function getPaymentsHistoryAction(
  machineId?: string
): Promise<ActionResult<{ summary: any; payments: any[] }>> {
  try {
    const session = await requireSession({ allowCookieRefresh: true });
    const data = await PaymentService.getPaymentsHistory(
      session.id,
      session.role,
      machineId
    );
    return { success: true, data };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function verifyPaymentManualAction(
  qrId: string
): Promise<ActionResult<{ status: string; message: string }>> {
  try {
    const session = await requireSession({ allowCookieRefresh: true });
    if (!qrId || !qrId.trim()) {
      return { success: false, error: "QR / Payment Link ID is required" };
    }
    const result = await PaymentService.verifyPaymentManual(
      qrId.trim(),
      session.id,
      session.role
    );
    revalidatePath(`/${session.role}/payments`);
    return {
      success: true,
      data: { status: result.status, message: result.message },
      message: result.message,
    };
  } catch (err) {
    return handleActionError(err);
  }
}
