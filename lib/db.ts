import "server-only";
import mongoose from "mongoose";
import { env } from "./env";

mongoose.set("strictQuery", "throw");

const store = globalThis as unknown as { aegisDb?: Promise<typeof mongoose> };

export function db() {
  store.aegisDb ??= mongoose
    .connect(env.mongoUri, { maxPoolSize: 10, serverSelectionTimeoutMS: 6000 })
    .catch((e) => { store.aegisDb = undefined; throw e; });
  return store.aegisDb;
}
