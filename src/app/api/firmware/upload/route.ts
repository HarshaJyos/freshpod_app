import { NextRequest, NextResponse } from "next/server";
import { requireRole, AuthError } from "@/server/auth/session";
import { OtaService } from "@/server/services/ota.service";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function POST(request: NextRequest) {
  try {
    await requireRole(["admin"], { allowCookieRefresh: true });
    const formData = await request.formData();

    const machineId = String(formData.get("machineId") || "").trim();
    const machineName = String(formData.get("machineName") || "").trim();
    const amount = String(formData.get("amount") || "").trim();
    const file = formData.get("file");

    let fileBuffer: Buffer | null = null;
    let fileName: string | undefined;

    if (file && file instanceof File && file.size > 0) {
      if (file.size > 50 * 1024 * 1024) {
        return NextResponse.json(
          { message: "File size exceeds 50MB limit" },
          { status: 400 }
        );
      }
      fileBuffer = Buffer.from(await file.arrayBuffer());
      fileName = file.name;
    }

    const host = request.headers.get("x-forwarded-host") || request.headers.get("host");
    const proto = request.headers.get("x-forwarded-proto") || "http";
    const baseUrl = host ? `${proto}://${host}` : undefined;

    const result = await OtaService.uploadFirmware({
      machineId,
      machineName,
      amount,
      fileBuffer,
      fileName,
      baseUrl,
    });

    return NextResponse.json(result);
  } catch (err: unknown) {
    if (err instanceof AuthError) {
      return NextResponse.json({ message: err.message }, { status: err.status });
    }
    const msg = err instanceof Error ? err.message : "Upload failed";
    return NextResponse.json({ message: msg }, { status: 400 });
  }
}
