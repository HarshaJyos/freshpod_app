import { NextRequest, NextResponse } from "next/server";
import { OtaService } from "@/server/services/ota.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// ESP32 OTA Check Endpoint: GET /firmware/:machineId
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ machineId: string }> }
) {
  try {
    const { machineId } = await context.params;
    const latest = await OtaService.getLatestFirmware(machineId);
    if (!latest) {
      return NextResponse.json(
        { message: "Firmware not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(latest, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
