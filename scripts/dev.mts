// One command for local work: keys, database, demo people, then Next.js.
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { createConnection } from "node:net";

const tsx = (...args: string[]) => ["node_modules/tsx/dist/cli.mjs", ...args];
if (!existsSync(".env.local")) spawnSync(process.execPath, tsx("scripts/setup.mts"), { stdio: "inherit" });
process.loadEnvFile(".env.local");

let stop = async () => {};
const uri = process.env.MONGODB_URI ?? "";
if (uri.includes("127.0.0.1:27018")) {
  const running = await new Promise<boolean>((ok) => {
    const s = createConnection(27018, "127.0.0.1", () => { s.destroy(); ok(true); }).on("error", () => ok(false));
  });
  if (!running) {
    const { MongoMemoryServer } = await import("mongodb-memory-server");
    mkdirSync(".data/db", { recursive: true });
    console.log("Starting the local database (the first run downloads it)…");
    const db = await MongoMemoryServer.create({ instance: { port: 27018, dbPath: ".data/db", storageEngine: "wiredTiger" } });
    stop = async () => { await db.stop({ doCleanup: false }); };
  }
  if (process.env.DEMO_MODE === "true") spawnSync(process.execPath, tsx("--conditions=react-server", "--env-file=.env.local", "scripts/seed.mts"), { stdio: "inherit" });
}
const next = spawn(process.execPath, ["node_modules/next/dist/bin/next", "dev", ...process.argv.slice(2)], { stdio: "inherit" });
next.on("exit", (code) => void stop().then(() => process.exit(code ?? 0)));
for (const s of ["SIGINT", "SIGTERM"] as const) process.on(s, () => { next.kill(s); });
