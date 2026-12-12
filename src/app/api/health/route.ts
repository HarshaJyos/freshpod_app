import { NextResponse } from "next/server";
import { AdminService } from "@/server/services/admin.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET() {
  try {
    const health = await AdminService.getSystemHealth();
    return NextResponse.json({
      version: "3.0.0",
      service: "FreshPod Unified Next.js Platform",
      ...health,
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Health check error";
    return NextResponse.json({ status: "error", error: msg }, { status: 500 });
  }
}
