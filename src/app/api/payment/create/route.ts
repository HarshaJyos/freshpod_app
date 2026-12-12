import { NextRequest, NextResponse } from "next/server";
import { PaymentService } from "@/server/services/payment.service";
import { checkRateLimit } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      request.headers.get("x-real-ip") ||
      "device";
    const rl = checkRateLimit(`pay_create:${ip}`, 120, 60 * 1000);
    if (!rl.allowed) {
      return NextResponse.json(
        { error: "Too many payment requests" },
        { status: 429 }
      );
    }

    const body = await request.json();
    const machine_id = String(body?.machine_id || "").trim();
    if (!machine_id) {
      return NextResponse.json(
        { error: "machine_id parameter is required" },
        { status: 400 }
      );
    }

    const result = await PaymentService.createPaymentLink(machine_id);
    return NextResponse.json(result);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Failed to create payment link";
    return NextResponse.json(
      { error: "Failed to create payment link", details: msg },
      { status: 502 }
    );
  }
}
