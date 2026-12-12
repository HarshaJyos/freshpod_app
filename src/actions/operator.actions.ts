"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/server/auth/session";
import { MachineService } from "@/server/services/machine.service";
import { ActionResult, handleActionError } from "./_shared";

export async function getOperatorDashboardBundleAction(): Promise<
  ActionResult<{ machines: any[]; stats: any }>
> {
  try {
    const session = await requireRole(["operator"], {
      allowCookieRefresh: true,
    });
    const [machines, stats] = await Promise.all([
      MachineService.getOperatorMachines(session.id),
      MachineService.getOperatorDashboard(session.id),
    ]);
    return { success: true, data: { machines, stats } };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function getOperatorMachinesAction(): Promise<ActionResult<any[]>> {
  try {
    const session = await requireRole(["operator"], {
      allowCookieRefresh: true,
    });
    const machines = await MachineService.getOperatorMachines(session.id);
    return { success: true, data: machines };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function startMachineTelemetryAction(
  machineMongoId: string
): Promise<ActionResult<{ sessionId: string }>> {
  try {
    const session = await requireRole(["operator"], {
      allowCookieRefresh: true,
    });
    const res = await MachineService.startMachineTelemetry(
      machineMongoId,
      session.id
    );
    revalidatePath("/operator");
    revalidatePath("/operator/history");
    return {
      success: true,
      data: { sessionId: res.sessionId },
      message: res.message,
    };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function getOperatorMachineHistoryAction(
  machineMongoId: string
): Promise<ActionResult<any[]>> {
  try {
    const session = await requireRole(["operator"], {
      allowCookieRefresh: true,
    });
    const logs = await MachineService.getOperatorMachineHistory(
      session.id,
      machineMongoId
    );
    return { success: true, data: logs };
  } catch (err) {
    return handleActionError(err);
  }
}
