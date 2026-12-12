import { NextRequest, NextResponse } from "next/server";
import { OtaService } from "@/server/services/ota.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

// ESP32 OTA Check Endpoint with QR value: GET /firmware/:machineId/:qrvalue
export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ machineId: string; qrvalue: string }> }
) {
  try {
    const { machineId, qrvalue } = await context.params;
    const qrValueNum = parseInt(qrvalue, 10);
    if (Number.isNaN(qrValueNum) || ![0, 1, 2, 3, 4, 5, 6].includes(qrValueNum)) {
      return NextResponse.json(
        { message: "Invalid qrvalue. Allowed values: 0, 1, 2, 3, 4, 5, 6" },
        { status: 400 }
      );
    }

    const firmware = await OtaService.getLatestFirmwareWithQr(
      machineId,
      qrValueNum
    );
    if (!firmware) {
      return NextResponse.json(
        {
          message: `Firmware not found for machine ${machineId} with qrvalue ${qrvalue}`,
        },
        { status: 404 }
      );
    }

    return NextResponse.json(firmware, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return NextResponse.json({ message: "Server error" }, { status: 500 });
  }
}
