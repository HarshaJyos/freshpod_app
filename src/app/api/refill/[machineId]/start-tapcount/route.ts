import { NextRequest, NextResponse } from "next/server";
import { requireSession, AuthError } from "@/server/auth/session";
import { MachineService } from "@/server/services/machine.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ machineId: string }> }
) {
  try {
    await requireSession({ allowCookieRefresh: true });
    const { machineId } = await context.params;
    const data = await MachineService.getRefillStatus(machineId);
    return NextResponse.json({ success: true, data });
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return NextResponse.json({ success: false, message: err.message }, { status: err.status });
    }
    const msg = err instanceof Error ? err.message : "Failed to fetch refill status";
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}
