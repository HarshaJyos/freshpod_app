import { NextRequest, NextResponse } from "next/server";
import { requireRole, AuthError } from "@/server/auth/session";
import { MachineService } from "@/server/services/machine.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ machineId: string }> }
) {
  try {
    const session = await requireRole(["admin", "customer", "operator"], {
      allowCookieRefresh: true,
    });
    const { machineId } = await context.params;
    const body = await request.json();
    const { tapCount = 0, containerSize = 5, usagePerTap = 0.012, notes = "" } =
      body || {};

    const refill = await MachineService.updateRefill(
      machineId,
      Number(tapCount),
      Number(containerSize),
      Number(usagePerTap),
      session.id,
      String(notes)
    );

    return NextResponse.json({
      success: true,
      message: "Refill completed successfully",
      data: refill,
    });
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return NextResponse.json({ success: false, message: err.message }, { status: err.status });
    }
    const msg = err instanceof Error ? err.message : "Failed to update refill";
    return NextResponse.json({ success: false, message: msg }, { status: 500 });
  }
}
