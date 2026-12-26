import { allow, clientIp } from "@/lib/auth";
import { leakedRange } from "@/lib/leaked";

/** The browser sends five characters of a hash and does the comparing itself. */
export async function GET(request: Request) {
  const prefix = new URL(request.url).searchParams.get("p") ?? "";
  if (!/^[0-9A-F]{5}$/.test(prefix)) return Response.json({ error: "Bad request" }, { status: 400 });
  const ip = await clientIp();
  if (ip && !(await allow(`leaked:${ip}`, 60, 3_600_000))) return Response.json({ error: "Too many checks" }, { status: 429 });
  const range = await leakedRange(prefix);
  return range ? Response.json(Object.fromEntries(range)) : Response.json({ error: "Unavailable" }, { status: 503 });
}
