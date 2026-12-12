import connectDB from "@/server/db/connect";
import { Machine, Log } from "@/server/db/models/machine.model";
import { getFirebaseRTDB } from "./firebaseAdmin";

const globalForSync = globalThis as typeof globalThis & {
  __firebaseSyncStarted?: boolean;
  __firebaseWatchedMachines?: Set<string>;
};

async function syncLog(machineId: string, date: string, data: any): Promise<void> {
  try {
    if (!date || date === "1970-01-01") return;
    await connectDB();

    const tapCount = Number(data?.tapCount || 0);

    await Log.updateOne(
      { machineId, date, action: "TAP_DISPENSED" },
      {
        $set: {
          tapCount,
          action: "TAP_DISPENSED",
          status: "completed",
        },
        $setOnInsert: {
          amount: 0,
          type: "operator",
          timestamp: new Date(),
        },
      },
      { upsert: true }
    );

    const allLogs = await Log.find({ machineId }).select("tapCount").lean();
    const totalTaps = allLogs.reduce((sum, l) => sum + (l.tapCount || 0), 0);

    await Machine.updateOne(
      { machineId },
      { $set: { totalTaps, lastHeartbeat: new Date() } }
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[FirebaseSync] Error syncing log:", msg);
  }
}

function listenToMachineLogs(machineId: string) {
  if (!globalForSync.__firebaseWatchedMachines) {
    globalForSync.__firebaseWatchedMachines = new Set();
  }
  if (globalForSync.__firebaseWatchedMachines.has(machineId)) {
    return;
  }
  globalForSync.__firebaseWatchedMachines.add(machineId);

  const db = getFirebaseRTDB();
  const logsRef = db.ref(`machines/${machineId}/logs`);

  logsRef.on("child_added", (snap) => {
    if (snap.key) {
      void syncLog(machineId, snap.key, snap.val());
    }
  });

  logsRef.on("child_changed", (snap) => {
    if (snap.key) {
      void syncLog(machineId, snap.key, snap.val());
    }
  });
}

export function startFirebaseSync(): void {
  if (globalForSync.__firebaseSyncStarted) {
    return;
  }

  try {
    const db = getFirebaseRTDB();
    const machinesRef = db.ref("machines");

    machinesRef.on("child_added", (machineSnap) => {
      const machineId = machineSnap.key;
      if (machineId) {
        listenToMachineLogs(machineId);
      }
    });

    globalForSync.__firebaseSyncStarted = true;
    console.log("🚀 [FirebaseSync] Firebase RTDB → MongoDB sync started");
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[FirebaseSync] Failed to start sync:", msg);
  }
}
