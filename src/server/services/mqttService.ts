import mqtt, { MqttClient } from "mqtt";
import connectDB from "@/server/db/connect";
import { Machine, Log } from "@/server/db/models/machine.model";
import Payment from "@/server/db/models/payment.model";
import { getMqttBrokerUrl } from "@/lib/env";

const DASHBOARD_TOPIC = "freshpod_vending_2025/dashboard/events";

export type SSEListener = (rawJson: string) => void;

export interface ActiveSessionInfo {
  machineMongoId: string;
  machineCode: string;
  operatorId: string;
  startTime: Date;
  taps: number;
  sessionId: string;
}

const globalForMqtt = globalThis as typeof globalThis & {
  __freshpodMqttInstance?: MQTTHandler;
  __freshpodSseClients?: Set<SSEListener>;
  __freshpodActiveSessions?: Map<string, ActiveSessionInfo>;
};

function getSseClients(): Set<SSEListener> {
  if (!globalForMqtt.__freshpodSseClients) {
    globalForMqtt.__freshpodSseClients = new Set();
  }
  return globalForMqtt.__freshpodSseClients;
}

export function getActiveSessionsMap(): Map<string, ActiveSessionInfo> {
  if (!globalForMqtt.__freshpodActiveSessions) {
    globalForMqtt.__freshpodActiveSessions = new Map();
  }
  return globalForMqtt.__freshpodActiveSessions;
}

export function registerSSEClient(listener: SSEListener): () => void {
  const clients = getSseClients();
  clients.add(listener);
  return () => {
    clients.delete(listener);
  };
}

class MQTTHandler {
  public client: MqttClient | null = null;
  public isConnected = false;
  public machineSessions: Map<string, { startTime: Date; amount: number; transactionId: string; customerId: string; method?: string }> = new Map();

  public connect(): void {
    if (this.client) {
      return;
    }

    const brokerUrl = getMqttBrokerUrl();

    this.client = mqtt.connect(brokerUrl, {
      clientId: `freshpod_next_${Date.now()}`,
      keepalive: 60,
      reconnectPeriod: 5000,
    });

    this.client.on("connect", () => {
      console.log("✅ [MQTT] Connected to broker:", brokerUrl);
      this.isConnected = true;

      this.client?.subscribe("freshpod_vending_2025/+/response", (err) => {
        if (!err) console.log("[MQTT] Subscribed to machine responses");
      });

      this.client?.subscribe(DASHBOARD_TOPIC, (err) => {
        if (!err) console.log("[MQTT] Subscribed to dashboard events");
      });
    });

    this.client.on("close", () => {
      this.isConnected = false;
    });

    this.client.on("error", (err) => {
      console.error("[MQTT] Error:", err.message);
      this.isConnected = false;
    });

    this.client.on("message", (topic, message) => {
      if (topic === DASHBOARD_TOPIC) {
        this.relayToSSEClients(message.toString());
      } else {
        void this.handleMachineResponse(topic, message);
      }
    });
  }

  public broadcastDashboardEvent(type: string, data: unknown): void {
    const payload = JSON.stringify({ type, data, timestamp: Date.now() });
    if (this.isConnected && this.client) {
      this.client.publish(DASHBOARD_TOPIC, payload, { qos: 0 });
    } else {
      this.relayToSSEClients(payload);
    }
  }

  private relayToSSEClients(rawJson: string): void {
    const clients = getSseClients();
    clients.forEach((listener) => {
      try {
        listener(rawJson);
      } catch {
        // Disconnected clients are cleaned up on abort
      }
    });
  }

  private clearOperatorSession(machineCode: string) {
    const active = getActiveSessionsMap();
    active.delete(machineCode);
    for (const [key, sess] of active.entries()) {
      if (sess.machineCode === machineCode || sess.machineMongoId === machineCode) {
        active.delete(key);
      }
    }
  }

  private async handleMachineResponse(topic: string, message: Buffer): Promise<void> {
    try {
      await connectDB();
      const data = JSON.parse(message.toString());
      const machineId = topic.split("/")[1];
      if (!machineId) return;

      const machine = await Machine.findOne({ machineId, isDeleted: { $ne: true } });
      if (!machine) return;

      if (data.status === "started") {
        await Machine.updateOne(
          { machineId },
          {
            $set: {
              status: "running",
              lastStartedAt: new Date(),
              lastHeartbeat: new Date(),
            },
          }
        );
      } else if (data.status === "completed") {
        const session = this.machineSessions.get(machineId);
        const transactionId =
          data.transaction_id ||
          (session ? session.transactionId : `TXN_MQTT_${Date.now()}`);
        const amount = session ? session.amount : machine.costPerTap || 70;
        const customerId = session ? session.customerId : "unknown";
        const method = (session?.method || (session ? "Operator" : "RFID")) as
          | "Operator"
          | "RFID"
          | "MQTT"
          | "Razorpay";

        await Machine.updateOne(
          { machineId },
          {
            $set: { status: "active", lastHeartbeat: new Date() },
            $inc: { totalTaps: 1 },
          }
        );

        const today = new Date().toISOString().split("T")[0];
        const log = await Log.findOneAndUpdate(
          { machineId, date: today, action: "TAP_DISPENSED" },
          {
            $inc: { tapCount: 1 },
            $set: {
              amount,
              action: "TAP_DISPENSED",
              status: "completed",
              timestamp: new Date(),
            },
          },
          { upsert: true, new: true }
        );

        try {
          const existing = await Payment.findOne({
            $or: [{ paymentId: transactionId }, { qrId: transactionId }],
            status: "paid",
          });

          const payment =
            existing ||
            (await Payment.create({
              paymentId: transactionId,
              machineId,
              amount,
              method,
              status: "paid",
              customerName: customerId !== "unknown" ? customerId : "RFID Tap",
              customerEmail: "N/A",
              customerPhone: "N/A",
              timestamp: new Date(),
            }));

          this.broadcastDashboardEvent("PAYMENT_UPDATE", {
            _id: payment._id.toString(),
            paymentId: transactionId,
            machineId,
            amount: payment.amount,
            method: payment.method,
            status: "paid",
            customerName: payment.customerName,
            timestamp: payment.timestamp,
          });

          this.broadcastDashboardEvent("TELEMETRY_UPDATE", {
            machineId,
            totalTaps: machine.totalTaps + 1,
            status: "active",
            lastTap: log,
          });
        } catch (dbErr: unknown) {
          const msg = dbErr instanceof Error ? dbErr.message : String(dbErr);
          console.error("[DB] Failed to record MQTT completed payment:", msg);
        }

        this.clearOperatorSession(machineId);
        this.machineSessions.delete(machineId);
      } else if (data.status === "error") {
        await Machine.updateOne(
          { machineId },
          { $set: { status: "error", lastError: String(data.message || "Unknown error") } }
        );
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("[MQTT] Error handling machine response:", msg);
    }
  }

  public async publishRaw(
    topic: string,
    payload: string
  ): Promise<{ success: boolean; error?: string }> {
    if (!this.isConnected || !this.client) {
      return { success: false, error: "MQTT service unavailable" };
    }
    return new Promise((resolve) => {
      this.client!.publish(topic, payload, { qos: 1 }, (err) => {
        if (err) {
          resolve({ success: false, error: err.message });
        } else {
          resolve({ success: true });
        }
      });
    });
  }

  public async startMachine(
    machineId: string,
    amount: number,
    customerId: string
  ): Promise<{ success: boolean; transactionId?: string; error?: string }> {
    if (!this.isConnected || !this.client) {
      return { success: false, error: "MQTT service unavailable" };
    }

    const topic = `freshpod_vending_2025/${machineId}`;
    const transactionId = `TXN_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

    const payload = JSON.stringify({
      command: "start",
      amount,
      transaction_id: transactionId,
      customer_id: customerId,
      timestamp: new Date().toISOString(),
    });

    const result = await this.publishRaw(topic, payload);
    if (result.success) {
      this.machineSessions.set(machineId, {
        startTime: new Date(),
        amount,
        transactionId,
        customerId,
      });
      return { success: true, transactionId };
    }
    return result;
  }

  public async stopMachine(machineId: string): Promise<{ success: boolean; error?: string }> {
    const topic = `freshpod_vending_2025/${machineId}`;
    const payload = JSON.stringify({
      command: "stop",
      timestamp: new Date().toISOString(),
    });
    const result = await this.publishRaw(topic, payload);
    if (result.success) {
      this.machineSessions.delete(machineId);
      this.clearOperatorSession(machineId);
    }
    return result;
  }

  public pushConfigUpdate(machineId: string, amountINR: number): void {
    if (!this.isConnected || !this.client) {
      console.warn("[MQTT] Cannot push config update — broker not connected");
      return;
    }
    const topic = `freshpod_vending_2025/${machineId}/config`;
    const payload = JSON.stringify({
      command: "update_config",
      amount: amountINR,
      timestamp: new Date().toISOString(),
    });
    this.client.publish(topic, payload, { qos: 1 }, (err) => {
      if (err) {
        console.error(`[MQTT] Failed to push config to ${machineId}:`, err.message);
      } else {
        console.log(`[MQTT] Config update sent to ${machineId}: amount=₹${amountINR}`);
      }
    });
  }
}

export function getMqttService(): MQTTHandler {
  if (!globalForMqtt.__freshpodMqttInstance) {
    globalForMqtt.__freshpodMqttInstance = new MQTTHandler();
  }
  return globalForMqtt.__freshpodMqttInstance;
}

const mqttService = getMqttService();
export default mqttService;
