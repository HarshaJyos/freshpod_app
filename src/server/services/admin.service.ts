import mongoose from "mongoose";
import connectDB, { withTransaction } from "@/server/db/connect";
import { Machine, Log } from "@/server/db/models/machine.model";
import User from "@/server/db/models/user.model";
import mqttService from "@/server/services/mqttService";
import { serializeDoc } from "@/lib/utils";

export class AdminService {
  static async getConsistencyCheck() {
    await connectDB();
    const machines = await Machine.find({ isDeleted: { $ne: true } }).lean();
    const results = [];

    for (const machine of machines) {
      const logs = await Log.find({ machineId: machine.machineId })
        .select("tapCount")
        .lean();
      const calculatedTotal = logs.reduce(
        (sum, log) => sum + (log.tapCount || 0),
        0
      );

      results.push({
        machineId: machine.machineId,
        storedTotalTaps: machine.totalTaps || 0,
        calculatedTotalFromLogs: calculatedTotal,
        logsCount: logs.length,
        isConsistent: (machine.totalTaps || 0) === calculatedTotal,
        discrepancy: (machine.totalTaps || 0) - calculatedTotal,
      });
    }

    return {
      totalMachines: machines.length,
      consistentMachines: results.filter((r) => r.isConsistent).length,
      inconsistentMachines: results.filter((r) => !r.isConsistent).length,
      details: results,
    };
  }

  static async fixConsistencyCheck() {
    await connectDB();
    const machines = await Machine.find({ isDeleted: { $ne: true } });
    const fixes = [];

    for (const machine of machines) {
      const logs = await Log.find({ machineId: machine.machineId })
        .select("tapCount")
        .lean();
      const calculatedTotal = logs.reduce(
        (sum, log) => sum + (log.tapCount || 0),
        0
      );

      if (machine.totalTaps !== calculatedTotal) {
        const oldTotal = machine.totalTaps;
        machine.totalTaps = calculatedTotal;
        await machine.save();

        fixes.push({
          machineId: machine.machineId,
          oldTotalTaps: oldTotal,
          newTotalTaps: calculatedTotal,
          fixed: true,
        });
      }
    }

    return {
      message: "Data consistency fix completed",
      fixes,
      totalFixed: fixes.length,
    };
  }

  static async getTrash() {
    await connectDB();
    const deletedUsers = await User.find({ isDeleted: true })
      .select("-password -refreshToken -razorpayKeySecret")
      .sort({ deletedAt: -1 })
      .lean();
    const deletedMachines = await Machine.find({ isDeleted: true })
      .select("-razorpayKeySecret")
      .sort({ deletedAt: -1 })
      .lean();

    return serializeDoc({
      success: true,
      users: deletedUsers,
      machines: deletedMachines,
    });
  }

  static async restoreTrash(id: string, type: "user" | "machine") {
    return await withTransaction(async (session) => {
      if (type === "user") {
        const user = await User.findById(id).session(session);
        if (!user) throw new Error("User not found");
        user.isDeleted = false;
        user.deletedAt = null;
        await user.save({ session: session || undefined });
        return serializeDoc({
          success: true,
          message: "User restored successfully",
        });
      }

      const machine = await Machine.findById(id).session(session);
      if (!machine) throw new Error("Machine not found");
      machine.isDeleted = false;
      machine.deletedAt = null;
      await machine.save({ session: session || undefined });
      return serializeDoc({
        success: true,
        message: "Machine restored successfully",
      });
    });
  }

  static async hardDeleteTrash(id: string, type: "user" | "machine") {
    return await withTransaction(async (session) => {
      if (type === "user") {
        const user = await User.findById(id).session(session);
        if (!user) throw new Error("User not found");
        await user.deleteOne({ session: session || undefined });
        return { success: true, message: "User permanently deleted." };
      }

      const machine = await Machine.findById(id).session(session);
      if (!machine) throw new Error("Machine not found");
      await machine.deleteOne({ session: session || undefined });
      return { success: true, message: "Machine permanently deleted." };
    });
  }

  static async getSystemHealth() {
    await connectDB();
    const dbReady = mongoose.connection.readyState === 1;
    const mqttConnected = mqttService.isConnected;
    return {
      status: dbReady ? "healthy" : "degraded",
      database: dbReady ? "connected" : "disconnected",
      mqtt: mqttConnected ? "connected" : "reconnecting",
      timestamp: new Date().toISOString(),
    };
  }
}
