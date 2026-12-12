export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    try {
      const { default: connectDB } = await import("@/server/db/connect");
      const { initFirebaseAdmin } = await import("@/server/services/firebaseAdmin");
      const { getMqttService } = await import("@/server/services/mqttService");
      const { startFirebaseSync } = await import("@/server/services/firebaseSync");

      await connectDB();
      initFirebaseAdmin();
      getMqttService().connect();
      startFirebaseSync();
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.error("[Instrumentation] Startup warning:", msg);
    }
  }
}
