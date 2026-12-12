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
    await requireRole(["admin"], { allowCookieRefresh: true });
    const { machineId } = await context.params;
    const res = await OtaService.checkMachine(machineId);
    if (!res.exists) {
      return NextResponse.json(res, { status: 404 });
    }
    return NextResponse.json(res);
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return NextResponse.json({ message: err.message, exists: false }, { status: err.status });
    }
    return NextResponse.json({ message: "Server error", exists: false }, { status: 500 });
  }
}
