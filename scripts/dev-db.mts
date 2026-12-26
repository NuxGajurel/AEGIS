// A real MongoDB for local work, no install needed. Data stays in .data/db.
import { mkdirSync } from "node:fs";
import { MongoMemoryServer } from "mongodb-memory-server";

const port = Number(process.env.DB_PORT ?? 27018);
const dbPath = process.env.DB_PATH ?? ".data/db";
mkdirSync(dbPath, { recursive: true });
const server = await MongoMemoryServer.create({ instance: { port, dbPath, storageEngine: "wiredTiger" } });
console.log(`Database ready at ${server.getUri("aegis")}. Press Ctrl+C to stop.`);
for (const s of ["SIGINT", "SIGTERM"] as const) process.on(s, () => void server.stop({ doCleanup: false }).then(() => process.exit(0)));
