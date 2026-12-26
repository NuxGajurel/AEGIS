import "server-only";
import { createHash } from "node:crypto";
import { env } from "./env";

/** Every leaked-password ending for these five characters of a hash. The service never sees more than the five. */
export async function leakedRange(prefix: string): Promise<Map<string, number> | null> {
  if (!/^[0-9A-F]{5}$/.test(prefix)) return null;
  try {
    const r = await fetch(env.leakedUrl + prefix, { headers: { "Add-Padding": "true", "User-Agent": "password-leak-check" }, signal: AbortSignal.timeout(6000), cache: "no-store" });
    if (!r.ok) return null;
    // Rows with a count of 0 are padding that hides how long the real answer was.
    return new Map((await r.text()).split(/\r?\n/).map((l) => l.split(":")).filter(([a, n]) => /^[0-9A-F]{35}$/.test(a) && Number(n) > 0).map(([a, n]) => [a, Number(n)]));
  } catch { return null; }
}

/** False when the service can't be reached: being offline must not stop someone resetting a password. */
export async function isLeaked(password: string) {
  const hash = createHash("sha1").update(password).digest("hex").toUpperCase();
  return Boolean((await leakedRange(hash.slice(0, 5)))?.has(hash.slice(5)));
}
