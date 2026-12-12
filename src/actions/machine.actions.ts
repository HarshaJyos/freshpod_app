"use server";

import { revalidatePath } from "next/cache";
import { requireRole, requireSession } from "@/server/auth/session";
import { MachineService } from "@/server/services/machine.service";
import {
  CreateMachineSchema,
  RefillSchema,
  UpdateMachineSchema,
} from "@/lib/validators";
import { ActionResult, handleActionError } from "./_shared";

export async function getMachinesAction(): Promise<ActionResult<any[]>> {
  try {
    const session = await requireSession({ allowCookieRefresh: true });
    const data = await MachineService.getMachinesData(session.id, session.role);
    return { success: true, data };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function createMachineAction(
  input: Record<string, unknown>
): Promise<ActionResult<any>> {
  try {
    await requireRole(["admin"], { allowCookieRefresh: true });
    const parsed = CreateMachineSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid machine input",
      };
    }
    const machine = await MachineService.createMachine(parsed.data);
    revalidatePath("/admin/machine");
    revalidatePath("/admin");
    return {
      success: true,
      data: machine,
      message: "Machine registered successfully",
    };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function updateMachineAction(
  id: string,
  input: Record<string, unknown>
): Promise<ActionResult<any>> {
  try {
    await requireRole(["admin"], { allowCookieRefresh: true });
    const parsed = UpdateMachineSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid machine update input",
      };
    }
    const machine = await MachineService.updateMachine(id, parsed.data);
    revalidatePath("/admin/machine");
    revalidatePath("/admin");
    return {
      success: true,
      data: machine,
      message: "Machine updated successfully",
    };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function deleteMachineAction(id: string): Promise<ActionResult<null>> {
  try {
    await requireRole(["admin"], { allowCookieRefresh: true });
    await MachineService.deleteMachine(id);
    revalidatePath("/admin/machine");
    revalidatePath("/admin/trash");
    return {
      success: true,
      data: null,
      message: "Machine moved to trash successfully",
    };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function getRefillStatusAction(
  machineId: string
): Promise<ActionResult<any>> {
  try {
    await requireSession({ allowCookieRefresh: true });
    const data = await MachineService.getRefillStatus(machineId);
    return { success: true, data };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function updateRefillAction(
  machineId: string,
  input: {
    tapCount?: number;
    containerSize?: number;
    usagePerTap?: number;
    notes?: string;
  }
): Promise<ActionResult<any>> {
  try {
    const session = await requireRole(["admin", "customer", "operator"], {
      allowCookieRefresh: true,
    });
    const parsed = RefillSchema.safeParse(input);
    if (!parsed.success) {
      return {
        success: false,
        error: parsed.error.issues[0]?.message || "Invalid refill values",
      };
    }

    const refill = await MachineService.updateRefill(
      machineId,
      parsed.data.tapCount,
      parsed.data.containerSize,
      parsed.data.usagePerTap,
      session.id,
      parsed.data.notes
    );
    revalidatePath("/admin/analytics");
    return {
      success: true,
      data: refill,
      message: "Refill completed successfully",
    };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function updateMachineCostAction(
  machineMongoId: string,
  cost: number
): Promise<ActionResult<any>> {
  try {
    const session = await requireRole(["admin", "dealership", "customer"], {
      allowCookieRefresh: true,
    });
    const updated = await MachineService.setMachineCost(
      machineMongoId,
      Number(cost),
      session.id,
      session.role
    );
    revalidatePath(`/${session.role}/machines`);
    revalidatePath(`/${session.role}`);
    return {
      success: true,
      data: updated,
      message: "Cost per tap updated successfully",
    };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function updateMachineRentAction(
  machineMongoId: string,
  rent: number
): Promise<ActionResult<any>> {
  try {
    const session = await requireRole(["customer"], {
      allowCookieRefresh: true,
    });
    const settings = await MachineService.setMachineRent(
      machineMongoId,
      Number(rent),
      session.id
    );
    revalidatePath("/customer/machines");
    revalidatePath("/customer");
    return {
      success: true,
      data: settings,
      message: "Monthly rent updated successfully",
    };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function updateMachineMaintenanceAction(
  machineMongoId: string,
  maintenance: number
): Promise<ActionResult<any>> {
  try {
    const session = await requireRole(["customer"], {
      allowCookieRefresh: true,
    });
    const settings = await MachineService.setMachineMaintenance(
      machineMongoId,
      Number(maintenance),
      session.id
    );
    revalidatePath("/customer/machines");
    revalidatePath("/customer");
    return {
      success: true,
      data: settings,
      message: "Monthly maintenance cost updated successfully",
    };
  } catch (err) {
    return handleActionError(err);
  }
}

/* Customer Data Actions */
export async function getCustomerDashboardAction(): Promise<ActionResult<any>> {
  try {
    const session = await requireRole(["customer"], { allowCookieRefresh: true });
    const data = await MachineService.getCustomerDashboard(session.id);
    return { success: true, data };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function getCustomerMachinesAction(): Promise<ActionResult<any[]>> {
  try {
    const session = await requireRole(["customer"], { allowCookieRefresh: true });
    const data = await MachineService.getCustomerMachines(session.id);
    return { success: true, data };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function getCustomerAnalyticsBundleAction(): Promise<
  ActionResult<{
    machines: any[];
    dashboard: any;
    logs: any[];
    dailyLogs: any[];
  }>
> {
  try {
    const session = await requireRole(["customer"], { allowCookieRefresh: true });
    const [machines, dashboard, logs, dailyLogs] = await Promise.all([
      MachineService.getCustomerMachines(session.id),
      MachineService.getCustomerDashboard(session.id),
      MachineService.getCustomerAllLogs(session.id),
      MachineService.getCustomerDailyLogs(session.id),
    ]);
    return {
      success: true,
      data: { machines, dashboard, logs, dailyLogs },
    };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function getCustomerAvailableMachinesAction(): Promise<
  ActionResult<any[]>
> {
  try {
    const session = await requireRole(["customer"], { allowCookieRefresh: true });
    const data = await MachineService.getCustomerAvailableMachinesDropdown(
      session.id
    );
    return { success: true, data };
  } catch (err) {
    return handleActionError(err);
  }
}

/* Dealership Data Actions */
export async function getDealershipDashboardBundleAction(): Promise<
  ActionResult<{ stats: any; analytics: any }>
> {
  try {
    const session = await requireRole(["dealership"], {
      allowCookieRefresh: true,
    });
    const [stats, analytics] = await Promise.all([
      MachineService.getDealershipDashboard(session.id),
      MachineService.getDealershipAnalytics(session.id),
    ]);
    return { success: true, data: { stats, analytics } };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function getDealershipMachinesAction(): Promise<ActionResult<any[]>> {
  try {
    const session = await requireRole(["dealership"], {
      allowCookieRefresh: true,
    });
    const data = await MachineService.getDealershipMachines(session.id);
    return { success: true, data };
  } catch (err) {
    return handleActionError(err);
  }
}
