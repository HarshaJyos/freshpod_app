import dns from "dns";
import mongoose from "mongoose";
import { getMongoUri } from "@/lib/env";

const globalForMongoose = globalThis as typeof globalThis & {
  __mongooseCache?: {
    conn: typeof mongoose | null;
    promise: Promise<typeof mongoose> | null;
    dnsConfigured: boolean;
  };
};

if (!globalForMongoose.__mongooseCache) {
  globalForMongoose.__mongooseCache = {
    conn: null,
    promise: null,
    dnsConfigured: false,
  };
}

export async function connectDB(): Promise<typeof mongoose> {
  const cache = globalForMongoose.__mongooseCache!;

  if (!cache.dnsConfigured) {
    try {
      dns.setServers(["8.8.8.8", "8.8.4.4"]);
      cache.dnsConfigured = true;
    } catch {
      // Ignore if environment forbids DNS server override
    }
  }

  if (cache.conn && mongoose.connection.readyState === 1) {
    return cache.conn;
  }

  if (!cache.promise) {
    const uri = getMongoUri();
    cache.promise = mongoose
      .connect(uri, {
        bufferCommands: false,
      })
      .then((m) => {
        console.log("✅ [DB] MongoDB connected successfully");
        return m;
      })
      .catch((err) => {
        cache.promise = null;
        throw err;
      });
  }

  cache.conn = await cache.promise;
  return cache.conn;
}

/**
 * Runs a callback inside a Mongoose transaction when supported (replica set / Atlas),
 * and falls back cleanly if connected to a standalone MongoDB instance.
 */
export async function withTransaction<T>(
  fn: (session: mongoose.ClientSession | null) => Promise<T>
): Promise<T> {
  await connectDB();
  const session = await mongoose.startSession();
  try {
    session.startTransaction();
    const result = await fn(session);
    await session.commitTransaction();
    return result;
  } catch (err: unknown) {
    try {
      if (session.inTransaction()) {
        await session.abortTransaction();
      }
    } catch {
      // Ignore abort errors
    }

    const msg = err instanceof Error ? err.message : String(err);
    if (
      msg.includes("Transaction numbers are only allowed on a replica set") ||
      msg.includes("does not support transactions")
    ) {
      return await fn(null);
    }
    throw err;
  } finally {
    session.endSession();
  }
}

export default connectDB;
