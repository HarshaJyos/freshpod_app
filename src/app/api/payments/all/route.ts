import { NextRequest, NextResponse } from "next/server";
import { requireSession, AuthError } from "@/server/auth/session";
import { PaymentService } from "@/server/services/payment.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const session = await requireSession({ allowCookieRefresh: true });
    const machineId = request.nextUrl.searchParams.get("machineId") || undefined;
    const data = await PaymentService.getPaymentsHistory(
      session.id,
      session.role,
      machineId
    );
    return NextResponse.json({ success: true, ...data });
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    const msg = err instanceof Error ? err.message : "Failed to fetch payments";
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}
