import fs from "fs";
import path from "path";
import { v2 as cloudinary } from "cloudinary";
import connectDB from "@/server/db/connect";
import Firmware from "@/server/db/models/firmware.model";
import Machine from "@/server/db/models/machine.model";
import User, { UserRoleType } from "@/server/db/models/user.model";
import { clearMachineLinkCache } from "@/server/services/payment.service";
import mqttService from "@/server/services/mqttService";
import {
  getAmountFromQrValue,
  getQrValueFromAmount,
  isValidQrIndex,
} from "@/lib/qrTiers";
import { serializeDoc } from "@/lib/utils";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME || "",
  api_key: process.env.CLOUDINARY_API_KEY || "",
  api_secret: process.env.CLOUDINARY_API_SECRET || "",
});

function incrementVersion(version: string): string {
  const parts = version.split(".").map(Number);
  if (parts.length < 3 || parts.some(isNaN)) {
    return "1.0.0";
  }
  parts[2] += 1;
  return parts.join(".");
}

export class OtaService {
  static async assertMachineAccess(
    machineId: string,
    userId: string,
    role: UserRoleType
  ) {
    if (role === "admin") return;
    await connectDB();
    const machine = await Machine.findOne({
      machineId,
      isDeleted: { $ne: true },
    }).lean();
    if (!machine) throw new Error("Machine not found");

    if (role === "customer" && machine.assignedTo?.toString() === userId) return;
    if (role === "dealership") {
      if (machine.dealership?.toString() === userId) return;
      const dealer = await User.findById(userId).lean();
      if (
        dealer?.assignedMachines?.some(
          (id) => id.toString() === machine._id.toString()
        )
      ) {
        return;
      }
    }
    throw new Error("Forbidden: You do not have permission for this machine");
  }

  static async getQrValue(machineId: string) {
    await connectDB();
    if (!machineId || machineId.trim() === "") {
      throw new Error("Machine ID is required");
    }

    const latestFirmware = await Firmware.findOne({ machineId })
      .sort({ createdAt: -1 })
      .lean();

    if (!latestFirmware) {
      return {
        success: false,
        exists: false,
        message: "Machine not found. Please upload firmware first.",
        machineId,
        qrValue: null,
      };
    }

    const qrValue =
      latestFirmware.qrvalue !== undefined && latestFirmware.qrvalue !== null
        ? latestFirmware.qrvalue.toString()
        : "0";

    return serializeDoc({
      success: true,
      exists: true,
      machineId,
      machineName: latestFirmware.machineName,
      qrValue,
      qrValueNumber: latestFirmware.qrvalue,
      currentVersion: latestFirmware.version,
      lastUpdated: latestFirmware.createdAt,
    });
  }

  static async checkMachine(machineId: string) {
    await connectDB();
    const latestFirmware = await Firmware.findOne({ machineId })
      .sort({ createdAt: -1 })
      .lean();

    if (!latestFirmware) {
      return { exists: false, message: "Machine not found" };
    }

    return serializeDoc({
      exists: true,
      machineId: latestFirmware.machineId,
      machineName: latestFirmware.machineName,
      qrValue:
        latestFirmware.qrvalue !== undefined
          ? latestFirmware.qrvalue.toString()
          : "0",
      currentVersion: latestFirmware.version || "1.0.0",
    });
  }

  static async updateQrValue(machineId: string, qrValue: number) {
    await connectDB();
    if (!isValidQrIndex(qrValue)) {
      throw new Error("Invalid QR value. Allowed values: 0, 1, 2, 3, 4, 5, 6");
    }

    const amountINR = getAmountFromQrValue(qrValue);

    const existingFirmware = await Firmware.findOne({ machineId }).sort({
      createdAt: -1,
    });
    if (existingFirmware) {
      existingFirmware.qrvalue = qrValue;
      await existingFirmware.save();
    } else {
      const existingMachine = await Machine.findOne({
        machineId,
        isDeleted: { $ne: true },
      });
      if (!existingMachine) {
        throw new Error("Machine not found. Please upload firmware or register machine first.");
      }
    }

    await Machine.updateOne(
      { machineId },
      { $set: { costPerTap: amountINR } }
    );

    clearMachineLinkCache(machineId);
    mqttService.pushConfigUpdate(machineId, amountINR);

    return {
      success: true,
      message:
        "QR value updated successfully. Machine costPerTap synced and ESP32 config pushed via MQTT.",
      machineId,
      newQrValue: qrValue,
      amount: amountINR,
      updatedAt: new Date().toISOString(),
    };
  }

  static async updateMachineInfo(
    machineId: string,
    updates: { machineName?: string; amount?: string | number }
  ) {
    await connectDB();
    if (!updates.machineName && !updates.amount) {
      throw new Error("At least one field (machineName or amount) is required");
    }

    const existingFirmware = await Firmware.findOne({ machineId }).sort({
      createdAt: -1,
    });
    if (!existingFirmware) {
      throw new Error("Machine not found. Please upload firmware first.");
    }

    const updateData: Record<string, unknown> = {};
    if (updates.machineName) updateData.machineName = updates.machineName;
    if (updates.amount !== undefined) {
      updateData.qrvalue = getQrValueFromAmount(updates.amount);
    }

    await Firmware.findOneAndUpdate(
      { _id: existingFirmware._id },
      { $set: updateData },
      { new: true }
    );

    if (updateData.qrvalue !== undefined) {
      const amountINR = getAmountFromQrValue(Number(updateData.qrvalue));
      await Machine.updateOne(
        { machineId },
        { $set: { costPerTap: amountINR } }
      );
      clearMachineLinkCache(machineId);
      mqttService.pushConfigUpdate(machineId, amountINR);
    }

    return {
      success: true,
      message: "Machine information updated successfully",
      machineId,
      updates: updateData,
    };
  }

  static async uploadFirmware(params: {
    machineId: string;
    machineName: string;
    amount: string | number;
    fileBuffer?: Buffer | null;
    fileName?: string;
    baseUrl?: string;
  }) {
    await connectDB();
    const { machineId, machineName, amount, fileBuffer, fileName, baseUrl } =
      params;

    if (!machineId || !machineName) {
      throw new Error("Machine ID and Machine Name are required");
    }

    const qrvalue = getQrValueFromAmount(amount);
    const amountINR = getAmountFromQrValue(qrvalue);
    const existingMachine = await Firmware.findOne({ machineId }).sort({
      createdAt: -1,
    });

    if (!fileBuffer || !fileName) {
      if (!existingMachine) {
        throw new Error(
          "Machine not found. Please upload a .bin firmware file for new machines."
        );
      }

      existingMachine.machineName = machineName;
      existingMachine.qrvalue = qrvalue;
      await existingMachine.save();

      await Machine.updateOne({ machineId }, { $set: { costPerTap: amountINR } });
      clearMachineLinkCache(machineId);
      mqttService.pushConfigUpdate(machineId, amountINR);

      return {
        message: "Machine information updated successfully",
        machineId,
        machineName,
        amount,
        qrvalue,
        updated: true,
        noFirmwareChange: true,
      };
    }

    if (!fileName.toLowerCase().endsWith(".bin")) {
      throw new Error("Only .bin firmware files are allowed");
    }

    const version = existingMachine
      ? incrementVersion(existingMachine.version)
      : "1.0.0";

    let fileUrl = "";
    let publicId = `freshpod/${machineId}/${version}`;
    let fileSize = fileBuffer.length;

    const useCloudinary = Boolean(
      process.env.CLOUDINARY_CLOUD_NAME &&
        process.env.CLOUDINARY_API_KEY &&
        process.env.CLOUDINARY_API_SECRET
    );

    if (useCloudinary) {
      const uploadResult = await new Promise<{
        secure_url: string;
        public_id: string;
        bytes?: number;
      }>((resolve, reject) => {
        const stream = cloudinary.uploader.upload_stream(
          {
            resource_type: "raw",
            public_id: publicId,
            overwrite: true,
          },
          (error, result) => {
            if (error || !result) {
              reject(error || new Error("Cloudinary upload failed"));
            } else {
              resolve(result);
            }
          }
        );
        stream.end(fileBuffer);
      });

      fileUrl = uploadResult.secure_url;
      publicId = uploadResult.public_id;
      fileSize = uploadResult.bytes || fileBuffer.length;
    } else {
      // Safe path segment sanitization
      const safeMachineId = machineId.replace(/[^a-zA-Z0-9_-]/g, "_");
      const localDir = path.join(
        process.cwd(),
        "uploads",
        "firmware",
        safeMachineId
      );
      if (!fs.existsSync(localDir)) {
        fs.mkdirSync(localDir, { recursive: true });
      }
      const binName = `${version}.bin`;
      const filePath = path.join(localDir, binName);
      fs.writeFileSync(filePath, fileBuffer);

      const origin =
        baseUrl || process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
      fileUrl = `${origin.replace(/\/$/, "")}/uploads/firmware/${safeMachineId}/${binName}`;
      publicId = `local/${safeMachineId}/${version}`;
    }

    const firmware = await Firmware.create({
      machineId,
      machineName,
      version,
      qrvalue,
      file: {
        public_id: publicId,
        url: fileUrl,
        size: fileSize,
      },
    });

    await Machine.updateOne({ machineId }, { $set: { costPerTap: amountINR } });
    clearMachineLinkCache(machineId);
    mqttService.pushConfigUpdate(machineId, amountINR);

    return {
      message: "Firmware uploaded successfully",
      machineId,
      machineName,
      version,
      amount,
      qrvalue,
      url: firmware.file.url,
    };
  }

  static async getLatestFirmware(machineId: string) {
    await connectDB();
    const latest = await Firmware.findOne({ machineId })
      .sort({ createdAt: -1 })
      .lean();
    if (!latest) return null;

    return {
      machineId,
      version: latest.version,
      url: latest.file.url,
      qrvalue: latest.qrvalue,
      amount: getAmountFromQrValue(latest.qrvalue),
    };
  }

  static async getLatestFirmwareWithQr(machineId: string, qrValueNum: number) {
    await connectDB();
    if (!isValidQrIndex(qrValueNum)) {
      throw new Error("Invalid qrvalue. Allowed values: 0, 1, 2, 3, 4, 5, 6");
    }

    const firmware = await Firmware.findOne({
      machineId,
      qrvalue: qrValueNum,
    })
      .sort({ createdAt: -1 })
      .lean();

    if (!firmware) return null;

    return {
      machineId,
      version: firmware.version,
      url: firmware.file.url,
      qrvalue: firmware.qrvalue,
    };
  }

  static async getAllVersions(machineId: string) {
    await connectDB();
    const allFirmware = await Firmware.find({ machineId })
      .sort({ createdAt: -1 })
      .lean();

    return serializeDoc({
      machineId,
      count: allFirmware.length,
      firmware: allFirmware.map((fw) => ({
        version: fw.version,
        qrvalue: fw.qrvalue,
        uploadedAt: fw.createdAt,
        url: fw.file.url,
      })),
    });
  }
}
