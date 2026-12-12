import { NextRequest, NextResponse } from "next/server";
import { requireRole, AuthError } from "@/server/auth/session";
import { OtaService } from "@/server/services/ota.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function PUT(
  request: NextRequest,
  context: { params: Promise<{ machineId: string }> }
) {
  try {
    await requireRole(["admin"], { allowCookieRefresh: true });
    const { machineId } = await context.params;
    const body = await request.json();
    const res = await OtaService.updateMachineInfo(machineId, {
      machineName: body?.machineName,
      amount: body?.amount,
    });
    return NextResponse.json(res);
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return NextResponse.json({ message: err.message }, { status: err.status });
    }
    const msg = err instanceof Error ? err.message : "Failed to update machine info";
    return NextResponse.json({ message: msg }, { status: 400 });
  }
}
