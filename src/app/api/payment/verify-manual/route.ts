import { NextRequest, NextResponse } from "next/server";
import { requireSession, AuthError } from "@/server/auth/session";
import { PaymentService } from "@/server/services/payment.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const session = await requireSession({ allowCookieRefresh: true });
    const body = await request.json();
    const qr_id = String(body?.qr_id || "").trim();
    if (!qr_id) {
      return NextResponse.json(
        { error: "qr_id parameter is required" },
        { status: 400 }
      );
    }

    const result = await PaymentService.verifyPaymentManual(
      qr_id,
      session.id,
      session.role
    );
    return NextResponse.json(result);
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return NextResponse.json({ error: err.message }, { status: err.status });
    }
    const msg = err instanceof Error ? err.message : "Failed manual verification";
    return NextResponse.json(
      { error: "Failed manual verification", details: msg },
      { status: 502 }
    );
  }
}
