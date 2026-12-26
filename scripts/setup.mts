// Writes .env.local with fresh random keys. Never overwrites an existing file.
import { existsSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";

if (existsSync(".env.local")) console.log(".env.local already exists, so nothing was changed.");
else {
  const key = () => randomBytes(32).toString("base64");
  writeFileSync(".env.local", [
    "MONGODB_URI=mongodb://127.0.0.1:27018/aegis", `DATA_KEY=${key()}`, `INDEX_KEY=${key()}`,
    "DEMO_MODE=true", "DEMO_PASSWORD=namaste-aegis", "",
  ].join("\n"), { mode: 0o600 });
  console.log("Wrote .env.local with new keys and a demo password.");
}
