// Writes .env.local with fresh random keys. In an existing file it only adds missing notification keys.
import { appendFileSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import * as webpush from "web-push";

const push = () => { const k = webpush.generateVAPIDKeys(); return [`VAPID_PUBLIC_KEY=${k.publicKey}`, `VAPID_PRIVATE_KEY=${k.privateKey}`]; };
if (existsSync(".env.local")) {
  if (/^VAPID_PUBLIC_KEY=/m.test(readFileSync(".env.local", "utf8"))) console.log(".env.local already exists, so nothing was changed.");
  else { appendFileSync(".env.local", `\n${push().join("\n")}\n`); console.log("Added keys for notifications to .env.local. Nothing else was changed."); }
}
else {
  const key = () => randomBytes(32).toString("base64");
  writeFileSync(".env.local", [
    "MONGODB_URI=mongodb://127.0.0.1:27018/aegis", `DATA_KEY=${key()}`, `INDEX_KEY=${key()}`,
    "DEMO_MODE=true", "DEMO_PASSWORD=namaste-aegis", ...push(), "",
  ].join("\n"), { mode: 0o600 });
  console.log("Wrote .env.local with new keys and a demo password.");
}
