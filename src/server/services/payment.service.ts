import mongoose from "mongoose";
import Razorpay from "razorpay";
import connectDB from "@/server/db/connect";
import { Payment, Idempotency } from "@/server/db/models/payment.model";
import Machine from "@/server/db/models/machine.model";
import User, { UserRoleType } from "@/server/db/models/user.model";
import { getFirebaseFirestore } from "@/server/services/firebaseAdmin";
import mqttService from "@/server/services/mqttService";
import { getDefaultRazorpayCredentials } from "@/lib/env";
import { serializeDoc } from "@/lib/utils";

const globalForLinks = globalThis as typeof globalThis & {
  __freshpodPaymentLinks?: Map<
    string,
    { id: string; short_url: string; amount: number; machineId: string }
  >;
};

function getLinkCache() {
  if (!globalForLinks.__freshpodPaymentLinks) {
    globalForLinks.__freshpodPaymentLinks = new Map();
  }
  return globalForLinks.__freshpodPaymentLinks;
}

export function clearMachineLinkCache(machineId: string): void {
  const cache = getLinkCache();
  if (cache.has(machineId)) {
    cache.delete(machineId);
    console.log(`[PAYMENT] Evicted cached payment link for ${machineId}`);
  }
}

interface MachineConfig {
  machineId: string;
  vendorUid: string;
  location: string;
  amount: number;
  razorpayKeyId: string;
  razorpayKeySecret: string;
  updatedAt: number;
}

export class PaymentService {
  private static async getRazorpayInstance(
    machineId: string
  ): Promise<{ instance: Razorpay; config: MachineConfig }> {
    await connectDB();
    const defaults = getDefaultRazorpayCredentials();

    const config: MachineConfig = {
      machineId,
      vendorUid: "",
      location: "Fallback Default",
      amount: Number(process.env.QR_AMOUNT) || 50,
      razorpayKeyId: "",
      razorpayKeySecret: "",
      updatedAt: Date.now(),
    };

    let resolvedUserKeyId = "";
    let resolvedUserKeySecret = "";
    let actualMachineId = machineId;
    let mongoAmountSet = false;

    try {
      let query: Record<string, unknown> = { machineId };
      if (mongoose.Types.ObjectId.isValid(machineId)) {
        query = { $or: [{ _id: machineId }, { machineId }] };
      }

      const mongoMachine = await Machine.findOne(query).select(
        "+razorpayKeySecret +razorpayKeyId"
      );
      if (mongoMachine) {
        actualMachineId = mongoMachine.machineId;
        config.machineId = actualMachineId;

        const userId =
          mongoMachine.assignedTo ||
          mongoMachine.dealership ||
          mongoMachine.operatorId;
        if (userId) {
          const mongoUser = await User.findById(userId).select(
            "+razorpayKeySecret +razorpayKeyId"
          );
          if (mongoUser) {
            resolvedUserKeyId = mongoUser.razorpayKeyId || "";
            resolvedUserKeySecret = mongoUser.razorpayKeySecret || "";
          }
        }

        config.razorpayKeyId = mongoMachine.razorpayKeyId || config.razorpayKeyId;
        config.razorpayKeySecret =
          mongoMachine.razorpayKeySecret || config.razorpayKeySecret;
        config.location = mongoMachine.location || config.location;

        if (mongoMachine.costPerTap > 0) {
          config.amount = mongoMachine.costPerTap;
          mongoAmountSet = true;
        }
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error(`[DB] Error fetching MongoDB machine config for ${machineId}:`, msg);
    }

    // Fallback to Firestore legacy machine doc if available
    try {
      const db = getFirebaseFirestore();
      const machineDoc = await db.collection("machines").doc(actualMachineId).get();
      if (machineDoc.exists) {
        const data = machineDoc.data();
        if (data) {
          config.vendorUid = data.vendorUid || config.vendorUid;
          if (!mongoAmountSet && data.amount !== undefined) {
            config.amount = Number(data.amount);
          }
          config.location = data.location || config.location;
          config.razorpayKeyId = data.razorpayKeyId || config.razorpayKeyId;
          config.razorpayKeySecret =
            data.razorpayKeySecret || config.razorpayKeySecret;

          if (!resolvedUserKeyId && config.vendorUid) {
            const linkedUser = await User.findOne({
              $or: [{ _id: config.vendorUid }, { email: config.vendorUid }],
            }).select("+razorpayKeySecret +razorpayKeyId");
            if (linkedUser) {
              resolvedUserKeyId = linkedUser.razorpayKeyId || "";
              resolvedUserKeySecret = linkedUser.razorpayKeySecret || "";
            }
          }
        }
      }
    } catch {
      // Ignore if Firestore not configured/reachable
    }

    const finalKeyId =
      resolvedUserKeyId || config.razorpayKeyId || defaults.keyId;
    const finalKeySecret =
      resolvedUserKeySecret || config.razorpayKeySecret || defaults.keySecret;

    if (!finalKeyId || !finalKeySecret) {
      throw new Error("Razorpay credentials are not configured for this machine");
    }

    config.razorpayKeyId = finalKeyId;
    config.razorpayKeySecret = finalKeySecret;

    const instance = new Razorpay({
      key_id: finalKeyId,
      key_secret: finalKeySecret,
    });

    return { instance, config };
  }

  static async createPaymentLink(machine_id: string) {
    await connectDB();
    const { instance, config } = await this.getRazorpayInstance(machine_id);
    const resolvedMachineId = config.machineId;
    const amountInPaise = Math.round(config.amount * 100);
    const cache = getLinkCache();

    const cachedLink = cache.get(resolvedMachineId);
    if (cachedLink && cachedLink.amount === amountInPaise) {
      return {
        upi_intent: cachedLink.short_url,
        qr_id: cachedLink.id,
      };
    }

    const paymentLink = await instance.paymentLink.create({
      amount: amountInPaise,
      currency: "INR",
      accept_partial: false,
      description: "Payment for FreshPod Kiosk",
      customer: { name: "FreshPod Customer" },
      notify: { sms: false, email: false },
      reminder_enable: false,
      notes: { machine_id: resolvedMachineId },
    });

    cache.set(resolvedMachineId, {
      id: paymentLink.id,
      short_url: paymentLink.short_url,
      amount: amountInPaise,
      machineId: resolvedMachineId,
    });

    try {
      await Payment.create({
        paymentId: paymentLink.id,
        qrId: paymentLink.id,
        machineId: resolvedMachineId,
        amount: Number(paymentLink.amount) / 100,
        method: "Razorpay",
        status: "pending",
        customerName: "FreshPod Customer",
        customerEmail: "N/A",
        customerPhone: "N/A",
        timestamp: new Date(),
      });
    } catch (dbErr: unknown) {
      const msg = dbErr instanceof Error ? dbErr.message : String(dbErr);
      console.error("[DB] Failed to create pending payment record:", msg);
    }

    return {
      upi_intent: paymentLink.short_url,
      qr_id: paymentLink.id,
    };
  }

  private static async resolveMachineIdForQr(qr_id: string): Promise<string> {
    const cache = getLinkCache();
    for (const [mId, cached] of cache.entries()) {
      if (cached.id === qr_id) {
        return mId;
      }
    }

    const pending = await Payment.findOne({
      $or: [{ qrId: qr_id }, { paymentId: qr_id }],
      machineId: { $ne: "default" },
    }).lean();

    return pending?.machineId || "default";
  }

  private static async syncPaidPaymentLink(
    instance: Razorpay,
    paymentLink: any,
    qr_id: string,
    fallbackMachineId: string
  ) {
    const cache = getLinkCache();
    const actualMachineId = String(
      paymentLink.notes?.machine_id || fallbackMachineId
    );
    if (actualMachineId !== "default") {
      cache.delete(actualMachineId);
    }

    let customerName = paymentLink.customer?.name || "FreshPod Customer";
    let customerEmail = paymentLink.customer?.email || "N/A";
    let customerPhone = paymentLink.customer?.contact || "N/A";

    const paymentsArray = paymentLink.payments;
    if (Array.isArray(paymentsArray) && paymentsArray.length > 0) {
      try {
        const firstPaymentId =
          paymentsArray[0].payment_id || paymentsArray[0].id;
        const actualPayment = await instance.payments.fetch(firstPaymentId);
        if (actualPayment) {
          customerEmail = actualPayment.email || customerEmail;
          customerPhone = String(actualPayment.contact || customerPhone);
          if (actualPayment.email) {
            customerName = actualPayment.email.split("@")[0];
          }
        }
      } catch {
        // Ignore sub-payment enrichment failures
      }
    }

    const saved = await Payment.findOneAndUpdate(
      { $or: [{ qrId: qr_id }, { paymentId: paymentLink.id }] },
      {
        $set: {
          paymentId: paymentLink.id,
          qrId: qr_id,
          machineId: actualMachineId,
          amount: Number(paymentLink.amount) / 100,
          method: "Razorpay",
          status: "paid",
          customerName,
          customerEmail,
          customerPhone,
          timestamp: new Date(),
        },
      },
      { upsert: true, new: true }
    ).lean();

    mqttService.broadcastDashboardEvent("PAYMENT_UPDATE", {
      _id: saved?._id?.toString(),
      paymentId: paymentLink.id,
      machineId: actualMachineId,
      qrId: qr_id,
      amount: Number(paymentLink.amount) / 100,
      method: "Razorpay",
      status: "paid",
      customerName,
      timestamp: new Date().toISOString(),
    });
  }

  static async verifyPaymentStatus(qr_id: string) {
    await connectDB();
    const machineId = await this.resolveMachineIdForQr(qr_id);
    const { instance } = await this.getRazorpayInstance(machineId);
    const paymentLink = await instance.paymentLink.fetch(qr_id);

    let status = "pending";
    if (paymentLink.status === "paid") {
      status = "paid";
      await this.syncPaidPaymentLink(instance, paymentLink, qr_id, machineId);
    } else if (
      paymentLink.status === "expired" ||
      paymentLink.status === "cancelled"
    ) {
      status = "failed";
    }

    return { qr_id, status };
  }

  static async verifyPaymentManual(
    qr_id: string,
    userId: string,
    role: UserRoleType
  ) {
    await connectDB();
    const machineId = await this.resolveMachineIdForQr(qr_id);

    if (role !== "admin" && machineId !== "default") {
      const allowedIds = await this.getAccessibleMachineCodes(userId, role);
      if (!allowedIds.includes(machineId)) {
        throw new Error("Forbidden: You do not have access to this machine payment");
      }
    }

    const { instance } = await this.getRazorpayInstance(machineId);
    const paymentLink = await instance.paymentLink.fetch(qr_id);

    if (paymentLink.status === "paid") {
      await this.syncPaidPaymentLink(instance, paymentLink, qr_id, machineId);
      return {
        success: true,
        status: "paid",
        message: "Payment link successfully verified and recorded.",
      };
    }

    return {
      success: true,
      status: paymentLink.status,
      message: `Payment link status is: ${paymentLink.status}`,
    };
  }

  static async getAccessibleMachineCodes(
    userId: string,
    role: UserRoleType
  ): Promise<string[]> {
    await connectDB();
    if (role === "admin") {
      const machines = await Machine.find({ isDeleted: { $ne: true } })
        .select("machineId")
        .lean();
      return machines.map((m) => m.machineId);
    }
    if (role === "dealership") {
      const dealership = await User.findById(userId).lean();
      const assignedIds = (dealership?.assignedMachines || []).map((m) =>
        m.toString()
      );
      const machines = await Machine.find({
        $or: [{ dealership: userId }, { _id: { $in: assignedIds } }],
        isDeleted: { $ne: true },
      })
        .select("machineId")
        .lean();
      return machines.map((m) => m.machineId);
    }
    if (role === "customer") {
      const machines = await Machine.find({
        assignedTo: userId,
        isDeleted: { $ne: true },
      })
        .select("machineId")
        .lean();
      return machines.map((m) => m.machineId);
    }
    const machines = await Machine.find({
      operatorId: userId,
      isDeleted: { $ne: true },
    })
      .select("machineId")
      .lean();
    return machines.map((m) => m.machineId);
  }

  static async getPaymentsHistory(
    userId: string,
    role: UserRoleType,
    machineIdFilter?: string
  ) {
    await connectDB();
    const query: Record<string, unknown> = {};
    const shouldFilterSensitiveData = role !== "admin";

    if (role === "admin") {
      if (machineIdFilter) {
        query.machineId = machineIdFilter;
      }
    } else {
      const ids = await this.getAccessibleMachineCodes(userId, role);
      if (machineIdFilter) {
        query.machineId = ids.includes(machineIdFilter)
          ? machineIdFilter
          : "__none__";
      } else {
        query.machineId = { $in: ids };
      }
    }

    const payments = await Payment.find(query)
      .sort({ timestamp: -1 })
      .limit(1000)
      .lean();

    let totalAmount = 0;
    let mqttAmount = 0;
    let razorpayAmount = 0;

    const formattedPayments = payments.map((payment: any) => {
      const amt = payment.amount || 0;
      if (payment.status === "paid") {
        totalAmount += amt;
        if (payment.method === "Razorpay") {
          razorpayAmount += amt;
        } else {
          mqttAmount += amt;
        }
      }

      const formatted: Record<string, unknown> = {
        _id: payment._id.toString(),
        paymentId: payment.paymentId,
        qrId: payment.qrId || "",
        machineId: payment.machineId,
        amount: amt,
        method: payment.method,
        status: payment.status,
        timestamp: payment.timestamp,
      };

      if (!shouldFilterSensitiveData) {
        formatted.customerName = payment.customerName;
        formatted.customerEmail = payment.customerEmail;
        formatted.customerPhone = payment.customerPhone;
      }

      return formatted;
    });

    return serializeDoc({
      summary: {
        totalAmount,
        mqttAmount,
        razorpayAmount,
        count: formattedPayments.length,
      },
      payments: formattedPayments,
    });
  }

  static async checkIdempotency(key: string) {
    await connectDB();
    return await Idempotency.findOne({ key }).lean();
  }

  static async saveIdempotency(key: string, status: number, body: unknown) {
    try {
      await connectDB();
      await Idempotency.create({ key, response: { status, body } });
    } catch {
      // Ignore cache write errors
    }
  }
}
