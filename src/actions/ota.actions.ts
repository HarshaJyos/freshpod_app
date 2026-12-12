"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { requireRole } from "@/server/auth/session";
import { OtaService } from "@/server/services/ota.service";
import { UpdateQrValueSchema } from "@/lib/validators";
import { ActionResult, handleActionError } from "./_shared";

export async function checkMachineFirmwareAction(
  machineId: string
): Promise<ActionResult<any>> {
  try {
    await requireRole(["admin"], { allowCookieRefresh: true });
    const data = await OtaService.checkMachine(machineId);
    return { success: true, data };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function getFirmwareHistoryAction(
  machineId: string
): Promise<ActionResult<any>> {
  try {
    await requireRole(["admin"], { allowCookieRefresh: true });
    const data = await OtaService.getAllVersions(machineId);
    return { success: true, data };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function updateQrValueAction(
  machineId: string,
  qrValue: number
): Promise<ActionResult<any>> {
  try {
    const session = await requireRole(["admin", "customer", "dealership"], {
      allowCookieRefresh: true,
    });
    const parsed = UpdateQrValueSchema.safeParse({ qrValue });
    if (!parsed.success) {
      return { success: false, error: "QR value must be between 0 and 6" };
    }

    await OtaService.assertMachineAccess(machineId, session.id, session.role);
    const result = await OtaService.updateQrValue(
      machineId,
      parsed.data.qrValue
    );

    revalidatePath("/admin/firmware");
    revalidatePath("/customer");
    return {
      success: true,
      data: result,
      message: result.message,
    };
  } catch (err) {
    return handleActionError(err);
  }
}

export async function uploadFirmwareAction(
  formData: FormData
): Promise<ActionResult<any>> {
  try {
    await requireRole(["admin"], { allowCookieRefresh: true });

    const machineId = String(formData.get("machineId") || "").trim();
    const machineName = String(formData.get("machineName") || "").trim();
    const amount = String(formData.get("amount") || "").trim();
    const file = formData.get("file");

    let fileBuffer: Buffer | null = null;
    let fileName: string | undefined;

    if (file && file instanceof File && file.size > 0) {
      if (file.size > 50 * 1024 * 1024) {
        return { success: false, error: "Firmware file exceeds 50MB limit" };
      }
      const arrBuf = await file.arrayBuffer();
      fileBuffer = Buffer.from(arrBuf);
      fileName = file.name;
    }

    const headerStore = await headers();
    const host = headerStore.get("x-forwarded-host") || headerStore.get("host");
    const proto = headerStore.get("x-forwarded-proto") || "http";
    const baseUrl = host ? `${proto}://${host}` : undefined;

    const result = await OtaService.uploadFirmware({
      machineId,
      machineName,
      amount,
      fileBuffer,
      fileName,
      baseUrl,
    });

    revalidatePath("/admin/firmware");
    revalidatePath("/admin/machine");
    return {
      success: true,
      data: result,
      message: result.message,
    };
  } catch (err) {
    return handleActionError(err);
  }
}
