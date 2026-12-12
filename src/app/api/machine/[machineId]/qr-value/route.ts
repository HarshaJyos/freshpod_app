import { NextRequest, NextResponse } from "next/server";
import { requireRole, AuthError } from "@/server/auth/session";
import { OtaService } from "@/server/services/ota.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ machineId: string }> }
) {
  try {
    const session = await requireRole(["admin", "customer", "dealership"], {
      allowCookieRefresh: true,
    });
    const { machineId } = await context.params;
    await OtaService.assertMachineAccess(machineId, session.id, session.role);
    const res = await OtaService.getQrValue(machineId);
    return NextResponse.json(res);
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return NextResponse.json({ success: false, message: err.message }, { status: err.status });
    }
    const msg = err instanceof Error ? err.message : "Failed to fetch QR value";
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}
