import { NextRequest, NextResponse } from "next/server";
import { PaymentService } from "@/server/services/payment.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: NextRequest) {
  try {
    const qr_id = request.nextUrl.searchParams.get("qr_id")?.trim();
    if (!qr_id) {
      return NextResponse.json(
        { error: "qr_id parameter is required" },
        { status: 400 }
      );
    }

    const result = await PaymentService.verifyPaymentStatus(qr_id);
    return NextResponse.json(result);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to verify payment status";
    return NextResponse.json(
      { error: "Failed to verify payment status", details: msg },
      { status: 502 }
    );
  }
}
