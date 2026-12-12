"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/server/auth/session";
import { AdminService } from "@/server/services/admin.service";
import { ActionResult, handleActionError } from "./_shared";

export async function getSystemHealthAction(): Promise<ActionResult<any>> {
  try {
    await requireRole(["admin"], { allowCookieRefresh: true });
    const data = await AdminService.getSystemHealth();
    return { success: true, data };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function getConsistencyCheckAction(): Promise<ActionResult<any>> {
  try {
    await requireRole(["admin"], { allowCookieRefresh: true });
    const data = await AdminService.getConsistencyCheck();
    return { success: true, data };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function fixConsistencyCheckAction(): Promise<ActionResult<any>> {
  try {
    await requireRole(["admin"], { allowCookieRefresh: true });
    const data = await AdminService.fixConsistencyCheck();
    revalidatePath("/admin/health");
    revalidatePath("/admin");
    return { success: true, data, message: data.message };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function getTrashAction(): Promise<
  ActionResult<{ users: any[]; machines: any[] }>
> {
  try {
    await requireRole(["admin"], { allowCookieRefresh: true });
    const data = await AdminService.getTrash();
    return {
      success: true,
      data: { users: data.users, machines: data.machines },
    };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function restoreTrashAction(
  id: string,
  type: "user" | "machine"
): Promise<ActionResult<null>> {
  try {
    await requireRole(["admin"], { allowCookieRefresh: true });
    const res = await AdminService.restoreTrash(id, type);
    revalidatePath("/admin/trash");
    revalidatePath("/admin/machine");
    revalidatePath("/admin/user");
    return { success: true, data: null, message: res.message };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function hardDeleteTrashAction(
  id: string,
  type: "user" | "machine"
): Promise<ActionResult<null>> {
  try {
    await requireRole(["admin"], { allowCookieRefresh: true });
    const res = await AdminService.hardDeleteTrash(id, type);
    revalidatePath("/admin/trash");
    return { success: true, data: null, message: res.message };
  } catch (err) {
    return handleActionError(err);
  }
}
