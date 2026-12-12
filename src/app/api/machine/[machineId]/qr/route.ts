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
    const session = await requireRole(["admin", "customer", "dealership"], {
      allowCookieRefresh: true,
    });
    const { machineId } = await context.params;
    await OtaService.assertMachineAccess(machineId, session.id, session.role);

    const body = await request.json();
    const qrValue = Number(body?.qrValue);
    const res = await OtaService.updateQrValue(machineId, qrValue);
    return NextResponse.json(res);
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return NextResponse.json({ message: err.message }, { status: err.status });
    }
    const msg = err instanceof Error ? err.message : "Failed to update QR value";
    return NextResponse.json({ message: msg }, { status: 400 });
  }
}
