import connectDB, { withTransaction } from "@/server/db/connect";
import {
  Machine,
  IMachine,
  Log,
  SanitizationRefill,
  CustomerMachineSettings,
} from "@/server/db/models/machine.model";
import User, { UserRoleType } from "@/server/db/models/user.model";
import Payment from "@/server/db/models/payment.model";
import mqttService, { getActiveSessionsMap } from "@/server/services/mqttService";
import { clearMachineLinkCache } from "@/server/services/payment.service";
import { serializeDoc } from "@/lib/utils";

export class MachineService {
  private static buildLogMap(logs: any[]) {
    const byDate: Record<string, { tapCount: number; amount: number }> = {};
    for (const log of logs) {
      const dateKey =
        log.date || new Date(log.timestamp).toISOString().split("T")[0];
      if (!byDate[dateKey]) {
        byDate[dateKey] = { tapCount: 0, amount: 0 };
      }
      byDate[dateKey].tapCount += log.tapCount || 0;
      byDate[dateKey].amount += log.amount || 0;
    }
    return byDate;
  }

  static async getMachinesData(userId: string, role: UserRoleType) {
    await connectDB();

    let machines: any[] = [];
    if (role === "admin") {
      machines = await Machine.find({ isDeleted: { $ne: true } })
        .select("-razorpayKeySecret")
        .populate("dealership", "name email")
        .populate("assignedTo", "name email")
        .populate("operatorId", "name email")
        .lean();
    } else if (role === "dealership") {
      machines = await Machine.find({
        dealership: userId,
        isDeleted: { $ne: true },
      })
        .select("-razorpayKeySecret")
        .populate("assignedTo", "name email")
        .populate("operatorId", "name email")
        .lean();
    } else if (role === "customer") {
      machines = await Machine.find({
        assignedTo: userId,
        isDeleted: { $ne: true },
      })
        .select("-razorpayKeySecret")
        .lean();
    } else {
      machines = await Machine.find({
        operatorId: userId,
        isDeleted: { $ne: true },
      })
        .select("-razorpayKeyId -razorpayKeySecret")
        .lean();
    }

    const machineCodeList = machines.map((m) => m.machineId);

    const startOfMonth = new Date(
      new Date().getFullYear(),
      new Date().getMonth(),
      1
    );

    const [monthlyPayments, lifetimePayments, recentLogs] = await Promise.all([
      Payment.aggregate([
        {
          $match: {
            machineId: { $in: machineCodeList },
            status: "paid",
            timestamp: { $gte: startOfMonth },
          },
        },
        { $group: { _id: "$machineId", total: { $sum: "$amount" } } },
      ]),
      Payment.aggregate([
        {
          $match: {
            machineId: { $in: machineCodeList },
            status: "paid",
          },
        },
        { $group: { _id: "$machineId", total: { $sum: "$amount" } } },
      ]),
      Log.find({ machineId: { $in: machineCodeList } })
        .select("machineId date tapCount amount timestamp")
        .lean(),
    ]);

    const monthlyRevMap: Record<string, number> = {};
    monthlyPayments.forEach((p: any) => {
      monthlyRevMap[p._id] = p.total;
    });

    const totalRevMap: Record<string, number> = {};
    lifetimePayments.forEach((p: any) => {
      totalRevMap[p._id] = p.total;
    });

    const logsByMachine: Record<string, any[]> = {};
    recentLogs.forEach((l: any) => {
      if (!logsByMachine[l.machineId]) logsByMachine[l.machineId] = [];
      logsByMachine[l.machineId].push(l);
    });

    const formatted = machines.map((machine: any) => ({
      _id: machine._id.toString(),
      machineId: machine.machineId,
      qrId: machine.qrId || "",
      location: machine.location,
      state: machine.state || "",
      country: machine.country || "India",
      costPerTap: machine.costPerTap,
      machineCost: machine.machineCost || 50000,
      totalTaps: machine.totalTaps || 0,
      status: machine.status,
      lastHeartbeat: machine.lastHeartbeat || machine.updatedAt || null,
      razorpayKeyId: role === "admin" ? machine.razorpayKeyId || "" : undefined,
      owner: machine.assignedTo?.name || machine.dealership?.name || undefined,
      dealership: machine.dealership
        ? {
            id: machine.dealership._id?.toString?.() || machine.dealership.toString(),
            name: machine.dealership.name,
            email: machine.dealership.email,
          }
        : null,
      assignedTo: machine.assignedTo
        ? {
            id: machine.assignedTo._id?.toString?.() || machine.assignedTo.toString(),
            name: machine.assignedTo.name,
            email: machine.assignedTo.email,
          }
        : null,
      operatorId: machine.operatorId
        ? {
            id: machine.operatorId._id?.toString?.() || machine.operatorId.toString(),
            name: machine.operatorId.name,
            email: machine.operatorId.email,
          }
        : null,
      monthlyRevenue: monthlyRevMap[machine.machineId] || 0,
      totalRevenue: totalRevMap[machine.machineId] || 0,
      logs: this.buildLogMap(logsByMachine[machine.machineId] || []),
      createdAt: machine.createdAt,
      updatedAt: machine.updatedAt,
    }));

    return serializeDoc(formatted);
  }

  static async createMachine(data: {
    machineId: string;
    qrId?: string;
    location: string;
    state?: string;
    country?: string;
    costPerTap: number;
    machineCost?: number;
    status?: string;
    razorpayKeyId?: string;
    razorpayKeySecret?: string;
  }) {
    await connectDB();

    const existing = await Machine.findOne({ machineId: data.machineId });
    if (existing) throw new Error("Machine ID already registered");

    if (data.qrId && data.qrId.trim() !== "") {
      const existingQr = await Machine.findOne({ qrId: data.qrId.trim() });
      if (existingQr) throw new Error("QR ID Reference already registered");
    }

    const machine = await Machine.create({
      machineId: data.machineId,
      qrId: data.qrId && data.qrId.trim() !== "" ? data.qrId.trim() : undefined,
      location: data.location,
      state: data.state || "",
      country: data.country || "India",
      costPerTap: data.costPerTap,
      machineCost: data.machineCost ?? 50000,
      totalTaps: 0,
      status: (data.status || "active") as IMachine["status"],
      razorpayKeyId: data.razorpayKeyId || "",
      razorpayKeySecret:
        data.razorpayKeySecret && data.razorpayKeySecret.trim() !== ""
          ? data.razorpayKeySecret.trim()
          : "",
    });

    const clean = machine.toObject();
    delete (clean as any).razorpayKeySecret;
    return serializeDoc(clean);
  }

  static async updateMachine(
    id: string,
    data: {
      location?: string;
      state?: string;
      country?: string;
      costPerTap?: number;
      machineCost?: number;
      status?: string;
      qrId?: string;
      razorpayKeyId?: string;
      razorpayKeySecret?: string;
    }
  ) {
    await connectDB();
    const machine = await Machine.findById(id);
    if (!machine || machine.isDeleted) throw new Error("Machine not found");

    if (data.qrId && data.qrId !== machine.qrId) {
      const existingQr = await Machine.findOne({
        qrId: data.qrId,
        _id: { $ne: id },
      });
      if (existingQr) throw new Error("QR ID Reference already registered");
    }

    if (data.location !== undefined) machine.location = data.location;
    if (data.state !== undefined) machine.state = data.state;
    if (data.country !== undefined) machine.country = data.country;
    if (data.costPerTap !== undefined) {
      machine.costPerTap = data.costPerTap;
      clearMachineLinkCache(machine.machineId);
      mqttService.pushConfigUpdate(machine.machineId, data.costPerTap);
    }
    if (data.machineCost !== undefined) machine.machineCost = data.machineCost;
    if (data.status !== undefined) machine.status = data.status as any;
    if (data.qrId !== undefined)
      machine.qrId = data.qrId.trim() !== "" ? data.qrId.trim() : undefined;
    if (data.razorpayKeyId !== undefined)
      machine.razorpayKeyId = data.razorpayKeyId;
    if (data.razorpayKeySecret && data.razorpayKeySecret.trim() !== "") {
      machine.razorpayKeySecret = data.razorpayKeySecret.trim();
    }

    await machine.save();
    const clean = machine.toObject();
    delete (clean as any).razorpayKeySecret;
    return serializeDoc(clean);
  }

  static async deleteMachine(id: string) {
    return await withTransaction(async (session) => {
      const machine = await Machine.findById(id).session(session);
      if (!machine) throw new Error("Machine not found");

      if (machine.dealership) {
        await User.updateOne(
          { _id: machine.dealership },
          { $pull: { assignedMachines: machine._id } },
          { session: session || undefined }
        );
      }
      if (machine.assignedTo) {
        await User.updateOne(
          { _id: machine.assignedTo },
          { $pull: { assignedMachines: machine._id } },
          { session: session || undefined }
        );
      }
      if (machine.operatorId) {
        await User.updateOne(
          { _id: machine.operatorId },
          { $pull: { assignedMachines: machine._id } },
          { session: session || undefined }
        );
      }

      machine.isDeleted = true;
      machine.deletedAt = new Date();
      machine.dealership = null;
      machine.assignedTo = null;
      machine.operatorId = null;
      await machine.save({ session: session || undefined });

      return serializeDoc(machine.toObject());
    });
  }

  static async searchMachines(
    queryStr: string,
    userId: string,
    role: UserRoleType
  ) {
    await connectDB();
    if (!queryStr.trim()) return [];
    const escaped = queryStr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const searchRegex = new RegExp(escaped, "i");

    if (role === "admin") {
      return serializeDoc(
        await Machine.find({
          machineId: { $regex: searchRegex },
          isDeleted: { $ne: true },
        })
          .limit(10)
          .select("machineId location status assignedTo dealership")
          .lean()
      );
    }

    if (role === "dealership") {
      const dealership = await User.findById(userId).lean();
      if (!dealership) return [];
      return serializeDoc(
        await Machine.find({
          _id: { $in: dealership.assignedMachines || [] },
          machineId: { $regex: searchRegex },
          isDeleted: { $ne: true },
        })
          .limit(10)
          .select("machineId location status assignedTo")
          .lean()
      );
    }

    if (role === "customer") {
      return serializeDoc(
        await Machine.find({
          assignedTo: userId,
          machineId: { $regex: searchRegex },
          isDeleted: { $ne: true },
        })
          .limit(10)
          .select("machineId location status dealership")
          .lean()
      );
    }

    return [];
  }

  static async getRefillStatus(machineId: string) {
    await connectDB();
    const refill = await SanitizationRefill.findOne({ machineId })
      .sort({ start: -1 })
      .lean();

    if (!refill) {
      return {
        hasRefill: false,
        startTapCount: 0,
        containerSize: 5,
        usagePerTap: 0.012,
        timestamp: null,
      };
    }

    return {
      hasRefill: true,
      startTapCount: refill.tapCountAtRefill || 0,
      containerSize: refill.containerSize || 5,
      usagePerTap: refill.usagePerTap || 0.012,
      timestamp: refill.start ? new Date(refill.start).toISOString() : null,
      notes: refill.notes || "",
    };
  }

  static async updateRefill(
    machineId: string,
    tapCount: number,
    containerSize: number,
    usagePerTap: number,
    refilledBy?: string,
    notes?: string
  ) {
    await connectDB();
    const machine = await Machine.findOne({
      machineId,
      isDeleted: { $ne: true },
    });
    if (!machine) throw new Error("Machine not found");

    const effectiveTapCount =
      tapCount > 0 ? tapCount : machine.totalTaps || 0;

    let refill = await SanitizationRefill.findOne({ machineId });
    if (refill) {
      refill.tapCountAtRefill = effectiveTapCount;
      refill.containerSize = containerSize;
      refill.usagePerTap = usagePerTap;
      refill.start = new Date();
      if (refilledBy) refill.refilledBy = refilledBy;
      if (notes !== undefined) refill.notes = notes;
      await refill.save();
    } else {
      refill = await SanitizationRefill.create({
        machineId,
        tapCountAtRefill: effectiveTapCount,
        containerSize,
        usagePerTap,
        refilledBy,
        notes: notes || "",
        start: new Date(),
      });
    }

    return serializeDoc(refill.toObject());
  }

  /* ======================================================
     OPERATOR SERVICES
  ====================================================== */
  static async getOperatorMachines(operatorId: string) {
    await connectDB();
    const machines = await Machine.find({
      operatorId,
      isDeleted: { $ne: true },
    })
      .select("-razorpayKeyId -razorpayKeySecret")
      .lean();

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const machineCodes = machines.map((m) => m.machineId);
    const todayLogs = await Log.aggregate([
      {
        $match: {
          machineId: { $in: machineCodes },
          action: "TAP_DISPENSED",
          timestamp: { $gte: todayStart },
        },
      },
      {
        $group: {
          _id: "$machineId",
          cycles: { $sum: "$tapCount" },
          lastActive: { $max: "$timestamp" },
        },
      },
    ]);

    const logMap: Record<string, { cycles: number; lastActive: Date }> = {};
    todayLogs.forEach((l: any) => {
      logMap[l._id] = { cycles: l.cycles, lastActive: l.lastActive };
    });

    return serializeDoc(
      machines.map((m: any) => ({
        ...m,
        _id: m._id.toString(),
        todaysCycles: logMap[m.machineId]?.cycles || 0,
        costPerCycle: m.costPerTap || 0,
        lastActive: logMap[m.machineId]?.lastActive || m.lastStartedAt || null,
      }))
    );
  }

  static async getOperatorDashboard(operatorId: string) {
    await connectDB();
    const machines = await Machine.find({
      operatorId,
      isDeleted: { $ne: true },
    }).lean();
    const machineIds = machines.map((m) => m.machineId);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const [paymentAgg, logsAgg] = await Promise.all([
      Payment.aggregate([
        {
          $match: {
            machineId: { $in: machineIds },
            status: "paid",
            timestamp: { $gte: today, $lt: tomorrow },
          },
        },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
      Log.aggregate([
        {
          $match: {
            machineId: { $in: machineIds },
            action: "TAP_DISPENSED",
            timestamp: { $gte: today, $lt: tomorrow },
          },
        },
        { $group: { _id: null, totalCycles: { $sum: "$tapCount" } } },
      ]),
    ]);

    const activeSessions = getActiveSessionsMap();
    let activeMachinesCount = 0;
    machines.forEach((m) => {
      if (
        activeSessions.has(m._id.toString()) ||
        activeSessions.has(m.machineId)
      ) {
        activeMachinesCount++;
      }
    });

    const totalCyclesToday = logsAgg.length > 0 ? logsAgg[0].totalCycles : 0;
    const totalRevenueToday = paymentAgg.length > 0 ? paymentAgg[0].total : 0;

    return {
      totalMachines: machines.length,
      activeMachines: activeMachinesCount,
      totalCyclesToday,
      totalRevenueToday,
      avgCyclesPerMachine:
        machines.length > 0
          ? Math.round(totalCyclesToday / machines.length)
          : 0,
    };
  }

  static async startMachineTelemetry(machineMongoId: string, operatorId: string) {
    await connectDB();
    const machine = await Machine.findOne({
      _id: machineMongoId,
      operatorId,
      isDeleted: { $ne: true },
    });
    if (!machine) throw new Error("Machine not found or not assigned");

    const activeSessions = getActiveSessionsMap();
    if (
      activeSessions.has(machineMongoId) ||
      activeSessions.has(machine.machineId)
    ) {
      throw new Error("Machine is already cleaning");
    }

    if (!mqttService.isConnected) {
      throw new Error("MQTT service is currently unavailable");
    }

    const topic = `freshpod_vending_2025/${machine.machineId}`;
    const payload = JSON.stringify({
      action: "START",
      amount: machine.costPerTap || 0.5,
      userId: operatorId,
      timestamp: Date.now(),
    });

    const publishRes = await mqttService.publishRaw(topic, payload);
    if (!publishRes.success) {
      throw new Error(publishRes.error || "Failed to send MQTT command");
    }

    const sessionId = `sess_${Date.now()}`;
    const sessionInfo = {
      machineMongoId,
      machineCode: machine.machineId,
      operatorId,
      startTime: new Date(),
      taps: 1,
      sessionId,
    };
    activeSessions.set(machineMongoId, sessionInfo);
    activeSessions.set(machine.machineId, sessionInfo);

    const today = new Date().toISOString().split("T")[0];
    machine.totalTaps = (machine.totalTaps || 0) + 1;
    machine.lastStartedAt = new Date();
    await machine.save();

    const log = await Log.create({
      machineId: machine.machineId,
      date: today,
      action: "TAP_DISPENSED",
      status: "completed",
      tapCount: 1,
      initiatedBy: operatorId,
      amount: machine.costPerTap || 0.5,
      sessionId,
      sessionTaps: 1,
      timestamp: new Date(),
      metadata: { type: "tap_record", topic },
    });

    const paymentId = `PAY_TELEMETRY_${Date.now()}_${Math.random()
      .toString(36)
      .substring(2, 7)}`;

    try {
      await Payment.create({
        paymentId,
        machineId: machine.machineId,
        amount: machine.costPerTap || 0.5,
        method: "Operator",
        status: "paid",
        customerName: "Operator Run",
        customerEmail: "N/A",
        customerPhone: "N/A",
        timestamp: new Date(),
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("[DB] Failed to auto-create payment log:", msg);
    }

    mqttService.broadcastDashboardEvent("TELEMETRY_UPDATE", {
      machineId: machine.machineId,
      totalTaps: machine.totalTaps,
      status: machine.status,
      lastTap: log,
    });

    mqttService.broadcastDashboardEvent("PAYMENT_UPDATE", {
      paymentId,
      machineId: machine.machineId,
      amount: machine.costPerTap || 0.5,
      method: "Operator",
      status: "paid",
      timestamp: new Date().toISOString(),
    });

    return { success: true, message: "Start command sent successfully", sessionId };
  }

  static async getOperatorMachineHistory(
    operatorId: string,
    machineMongoId: string
  ) {
    await connectDB();
    const machine = await Machine.findOne({
      _id: machineMongoId,
      operatorId,
      isDeleted: { $ne: true },
    }).lean();
    if (!machine) throw new Error("Machine not found");

    const logs = await Log.find({
      machineId: machine.machineId,
      action: "TAP_DISPENSED",
    })
      .sort({ timestamp: -1 })
      .limit(50)
      .lean();

    return serializeDoc(
      logs.map((l: any) => ({
        _id: l._id.toString(),
        date: l.date,
        time: l.timestamp,
        cycles: l.tapCount || 1,
        revenue: l.amount || 0,
        status: l.status || "completed",
        action: l.action,
      }))
    );
  }

  /* ======================================================
     DEALERSHIP SERVICES
  ====================================================== */
  static async getDealershipMachines(dealershipId: string) {
    await connectDB();
    const machines = await Machine.find({
      dealership: dealershipId,
      isDeleted: { $ne: true },
    })
      .select("-razorpayKeyId -razorpayKeySecret")
      .populate("assignedTo", "name email phoneNumber")
      .lean();

    return serializeDoc(machines);
  }

  static async getDealershipDashboard(dealershipId: string) {
    await connectDB();
    const totalMachines = await Machine.countDocuments({
      dealership: dealershipId,
      isDeleted: { $ne: true },
    });
    const soldMachines = await Machine.countDocuments({
      dealership: dealershipId,
      assignedTo: { $ne: null },
      isDeleted: { $ne: true },
    });
    const availableMachines = totalMachines - soldMachines;
    const PROFIT_PER_MACHINE = 40000;

    return {
      totalMachines,
      soldMachines,
      availableMachines,
      totalProfit: soldMachines * PROFIT_PER_MACHINE,
      profitPerMachine: PROFIT_PER_MACHINE,
    };
  }

  static async getDealershipAnalytics(dealershipId: string) {
    await connectDB();
    const machines = await Machine.find({
      dealership: dealershipId,
      isDeleted: { $ne: true },
    }).lean();
    const machineCodes = machines.map((m) => m.machineId);

    const [logs, paymentsAgg] = await Promise.all([
      Log.find({
        machineId: { $in: machineCodes },
        action: "TAP_DISPENSED",
      }).lean(),
      Payment.aggregate([
        { $match: { machineId: { $in: machineCodes }, status: "paid" } },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
    ]);

    const PROFIT_PER_MACHINE = 40000;
    const soldMachines = machines.filter((m) => m.assignedTo);
    const salesByMonth: Record<
      string,
      { month: string; sales: number; profit: number }
    > = {};

    soldMachines.forEach((machine: any) => {
      const date = new Date(machine.updatedAt || machine.createdAt || Date.now());
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
        2,
        "0"
      )}`;
      const label = date.toLocaleString("default", {
        month: "short",
        year: "numeric",
      });
      if (!salesByMonth[key]) {
        salesByMonth[key] = { month: label, sales: 0, profit: 0 };
      }
      salesByMonth[key].sales += 1;
      salesByMonth[key].profit += PROFIT_PER_MACHINE;
    });

    const salesTrend = Object.entries(salesByMonth)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([, v]) => v)
      .slice(-6);

    const dailyData: Record<string, number> = {};
    logs.forEach((log: any) => {
      dailyData[log.date] = (dailyData[log.date] || 0) + (log.tapCount || 0);
    });

    const dailyTrend = Object.entries(dailyData)
      .sort((a, b) => new Date(a[0]).getTime() - new Date(b[0]).getTime())
      .slice(-30)
      .map(([date, taps]) => ({ date, taps }));

    return {
      totalTaps: logs.reduce((acc, log) => acc + (log.tapCount || 0), 0),
      totalRevenue: paymentsAgg.length > 0 ? paymentsAgg[0].total : 0,
      totalProfit: soldMachines.length * PROFIT_PER_MACHINE,
      totalMachines: machines.length,
      soldMachines: soldMachines.length,
      availableMachines: machines.length - soldMachines.length,
      salesTrend,
      dailyTrend,
    };
  }

  /* ======================================================
     CUSTOMER SERVICES
  ====================================================== */
  static async getCustomerMachines(customerId: string) {
    await connectDB();
    const machines = await Machine.find({
      assignedTo: customerId,
      isDeleted: { $ne: true },
    })
      .select("-razorpayKeyId -razorpayKeySecret")
      .lean();

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      0,
      23,
      59,
      59
    );

    const formatted = [];
    for (const machine of machines) {
      const [settings, monthlyTapsRes, monthlyRevRes, totalRevRes, machineLogs] =
        await Promise.all([
          CustomerMachineSettings.findOne({
            customerId,
            machineId: machine._id,
          }).lean(),
          Log.aggregate([
            {
              $match: {
                machineId: machine.machineId,
                action: "TAP_DISPENSED",
                timestamp: { $gte: startOfMonth, $lte: endOfMonth },
              },
            },
            { $group: { _id: null, total: { $sum: "$tapCount" } } },
          ]),
          Payment.aggregate([
            {
              $match: {
                machineId: machine.machineId,
                status: "paid",
                timestamp: { $gte: startOfMonth, $lte: endOfMonth },
              },
            },
            { $group: { _id: null, total: { $sum: "$amount" } } },
          ]),
          Payment.aggregate([
            {
              $match: {
                machineId: machine.machineId,
                status: "paid",
              },
            },
            { $group: { _id: null, total: { $sum: "$amount" } } },
          ]),
          Log.find({ machineId: machine.machineId })
            .select("date tapCount amount timestamp")
            .lean(),
        ]);

      formatted.push({
        ...machine,
        _id: machine._id.toString(),
        rentPerMonth: settings?.rentPerMonth || 0,
        maintenanceCostPerMonth: settings?.maintenanceCostPerMonth || 0,
        monthlyTaps: monthlyTapsRes.length > 0 ? monthlyTapsRes[0].total : 0,
        monthlyRevenue: monthlyRevRes.length > 0 ? monthlyRevRes[0].total : 0,
        totalRevenue: totalRevRes.length > 0 ? totalRevRes[0].total : 0,
        logs: this.buildLogMap(machineLogs),
      });
    }

    return serializeDoc(formatted);
  }

  static async getCustomerDashboard(customerId: string) {
    await connectDB();
    const machines = await Machine.find({
      assignedTo: customerId,
      isDeleted: { $ne: true },
    }).lean();
    const operatorCount = await User.countDocuments({
      parent: customerId,
      role: "operator",
      isDeleted: { $ne: true },
    });

    if (!machines.length) {
      return {
        totalMachines: 0,
        activeMachines: 0,
        totalTapsMonth: 0,
        totalRevenueMonth: 0,
        avgDailyTaps: 0,
        totalOperators: operatorCount,
      };
    }

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    const endOfMonth = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      0,
      23,
      59,
      59
    );
    const machineCodes = machines.map((m) => m.machineId);

    const [paymentAgg, logsAgg] = await Promise.all([
      Payment.aggregate([
        {
          $match: {
            machineId: { $in: machineCodes },
            status: "paid",
            timestamp: { $gte: startOfMonth, $lte: endOfMonth },
          },
        },
        { $group: { _id: null, total: { $sum: "$amount" } } },
      ]),
      Log.aggregate([
        {
          $match: {
            machineId: { $in: machineCodes },
            action: "TAP_DISPENSED",
            timestamp: { $gte: startOfMonth, $lte: endOfMonth },
          },
        },
        { $group: { _id: "$machineId", taps: { $sum: "$tapCount" } } },
      ]),
    ]);

    let totalTapsMonth = 0;
    let activeMachines = 0;
    logsAgg.forEach((l: any) => {
      totalTapsMonth += l.taps;
      if (l.taps > 0) activeMachines++;
    });

    return {
      totalMachines: machines.length,
      activeMachines,
      totalTapsMonth,
      totalRevenueMonth: paymentAgg.length > 0 ? paymentAgg[0].total : 0,
      avgDailyTaps: totalTapsMonth > 0 ? Math.round(totalTapsMonth / 30) : 0,
      totalOperators: operatorCount,
    };
  }

  static async setMachineCost(
    machineMongoId: string,
    cost: number,
    userId: string,
    role: UserRoleType
  ) {
    await connectDB();
    if (cost < 0 || Number.isNaN(cost)) throw new Error("Invalid cost value");

    const machine = await Machine.findOne({
      _id: machineMongoId,
      isDeleted: { $ne: true },
    });
    if (!machine) throw new Error("Machine not found");

    if (
      role === "customer" &&
      machine.assignedTo?.toString() !== userId
    ) {
      throw new Error("Forbidden: Machine does not belong to your account");
    }
    if (
      role === "dealership" &&
      machine.dealership?.toString() !== userId
    ) {
      throw new Error("Forbidden: Machine does not belong to your dealership");
    }

    machine.costPerTap = cost;
    await machine.save();

    clearMachineLinkCache(machine.machineId);
    mqttService.pushConfigUpdate(machine.machineId, cost);

    if (machine.assignedTo) {
      await CustomerMachineSettings.findOneAndUpdate(
        { customerId: machine.assignedTo, machineId: machine._id },
        { $set: { costPerTap: cost, machineCode: machine.machineId } },
        { upsert: true }
      );
    }

    return serializeDoc(machine.toObject());
  }

  static async setMachineRent(
    machineMongoId: string,
    rent: number,
    customerId: string
  ) {
    await connectDB();
    if (rent < 0 || Number.isNaN(rent)) throw new Error("Invalid rent value");

    const machine = await Machine.findOne({
      _id: machineMongoId,
      assignedTo: customerId,
      isDeleted: { $ne: true },
    });
    if (!machine) throw new Error("Machine not found");

    const settings = await CustomerMachineSettings.findOneAndUpdate(
      { customerId, machineId: machine._id },
      { $set: { rentPerMonth: rent, machineCode: machine.machineId } },
      { upsert: true, new: true }
    ).lean();

    return serializeDoc(settings);
  }

  static async setMachineMaintenance(
    machineMongoId: string,
    maintenance: number,
    customerId: string
  ) {
    await connectDB();
    if (maintenance < 0 || Number.isNaN(maintenance)) {
      throw new Error("Invalid maintenance cost");
    }

    const machine = await Machine.findOne({
      _id: machineMongoId,
      assignedTo: customerId,
      isDeleted: { $ne: true },
    });
    if (!machine) throw new Error("Machine not found");

    const settings = await CustomerMachineSettings.findOneAndUpdate(
      { customerId, machineId: machine._id },
      {
        $set: {
          maintenanceCostPerMonth: maintenance,
          machineCode: machine.machineId,
        },
      },
      { upsert: true, new: true }
    ).lean();

    return serializeDoc(settings);
  }

  static async getCustomerAvailableMachinesDropdown(customerId: string) {
    await connectDB();
    const machines = await Machine.find({
      assignedTo: customerId,
      isDeleted: { $ne: true },
    })
      .select("machineId location status")
      .lean();
    return serializeDoc(machines);
  }

  static async getCustomerDailyLogs(customerId: string) {
    await connectDB();
    const machines = await Machine.find({
      assignedTo: customerId,
      isDeleted: { $ne: true },
    }).lean();
    const codes = machines.map((m) => m.machineId);

    const dailyLogs = await Log.aggregate([
      { $match: { machineId: { $in: codes }, action: "TAP_DISPENSED" } },
      { $group: { _id: "$date", tapCount: { $sum: "$tapCount" } } },
      { $sort: { _id: -1 } },
      { $limit: 30 },
    ]);

    return dailyLogs.map((l: any) => ({
      date: l._id,
      tapCount: l.tapCount,
    }));
  }

  static async getCustomerAllLogs(customerId: string) {
    await connectDB();
    const machines = await Machine.find({
      assignedTo: customerId,
      isDeleted: { $ne: true },
    }).lean();
    const codes = machines.map((m) => m.machineId);

    const logs = await Log.find({
      machineId: { $in: codes },
      action: "TAP_DISPENSED",
    })
      .sort({ timestamp: -1 })
      .limit(100)
      .lean();

    return serializeDoc(logs);
  }
}
