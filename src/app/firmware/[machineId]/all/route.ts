import { NextRequest, NextResponse } from "next/server";
import { OtaService } from "@/server/services/ota.service";
import { requireRole, AuthError } from "@/server/auth/session";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ machineId: string }> }
) {
  try {
    await requireRole(["admin"], { allowCookieRefresh: true });
    const { machineId } = await context.params;
    const result = await OtaService.getAllVersions(machineId);
    if (result.count === 0) {
      return NextResponse.json(
        { message: "No firmware found for this machine" },
        { status: 404 }
      );
    }
    return NextResponse.json(result);
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return NextResponse.json({ message: err.message }, { status: err.status });
    }
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
