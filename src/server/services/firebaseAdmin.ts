import { initializeApp, cert, getApps, App } from "firebase-admin/app";
import { getFirestore } from "firebase-admin/firestore";
import { getAuth } from "firebase-admin/auth";
import { getDatabase } from "firebase-admin/database";
import { getFirebaseDatabaseUrl } from "@/lib/env";

const globalForFirebase = globalThis as typeof globalThis & {
  __firebaseAdminApp?: App;
};

export function initFirebaseAdmin(): App | null {
  if (globalForFirebase.__firebaseAdminApp) {
    return globalForFirebase.__firebaseAdminApp;
  }

  if (getApps().length > 0) {
    globalForFirebase.__firebaseAdminApp = getApps()[0];
    return globalForFirebase.__firebaseAdminApp;
  }

  const databaseURL = getFirebaseDatabaseUrl();

  if (process.env.FIREBASE_SERVICE_ACCOUNT) {
    try {
      const serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT);
      if (serviceAccount.private_key) {
        serviceAccount.private_key = serviceAccount.private_key.replace(/\\n/g, "\n");
      }
      globalForFirebase.__firebaseAdminApp = initializeApp({
        credential: cert(serviceAccount),
        databaseURL,
      });
      console.log("✅ [FIREBASE] Admin SDK initialized using Service Account JSON.");
      return globalForFirebase.__firebaseAdminApp;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn("[FIREBASE] Service account parse error, trying ADC fallback:", msg);
    }
  }

  try {
    globalForFirebase.__firebaseAdminApp = initializeApp({
      projectId: process.env.FIREBASE_PROJECT_ID || "freshpod-901ed",
      databaseURL,
    });
    console.log("✅ [FIREBASE] Admin SDK initialized using fallback configuration.");
    return globalForFirebase.__firebaseAdminApp;
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err);
    console.error("[FIREBASE] Failed to initialize Admin SDK:", msg);
    return null;
  }
}

export function getFirebaseFirestore() {
  initFirebaseAdmin();
  return getFirestore();
}

export function getFirebaseAuth() {
  initFirebaseAdmin();
  return getAuth();
}

export function getFirebaseRTDB() {
  initFirebaseAdmin();
  return getDatabase();
}
