import { z } from "zod";
import { allow, clientIp, record } from "@/lib/auth";
import { openAsks } from "@/lib/ask";
import { Incident, Phone, User, type PhoneDoc } from "@/lib/models";
import { phoneOf } from "@/lib/phone";
import { openSos } from "@/lib/sos";

const HOUR = 3_600_000, HOLD = 45_000;
export const maxDuration = 60;
const Body = z.object({ admin: z.boolean(), secure: z.boolean(), done: z.object({ lock: z.number().int().positive().max(8.64e15), result: z.enum(["locked", "no_pin", "failed"]) }).optional(),
  // What the phone already knows. With it, the answer waits until something changes.
  seen: z.object({ sos: z.boolean(), ask: z.number().nullable() }).optional() });

/** A linked phone asks what to do. The answer holds times only: no names, numbers or documents. */
export async function POST(request: Request) {
  const ip = await clientIp();
  if (ip && !(await allow(`phone-ip:${ip}`, 6000, HOUR))) return Response.json({ error: "Too many requests" }, { status: 429 });
  const phone = await phoneOf(request.headers.get("authorization"));
  if (!phone) return Response.json({ error: "Not linked" }, { status: 401 });
  if (!(await allow(`phone:${phone._id}`, 1500, HOUR))) return Response.json({ error: "Too many requests" }, { status: 429 });
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Bad request" }, { status: 400 });
  const { admin, secure, done, seen } = body.data, now = new Date();
  if (phone.admin !== admin || phone.secure !== secure || now.getTime() - phone.lastSeen.getTime() > 30_000) await Phone.updateOne({ _id: phone._id }, { $set: { admin, secure, lastSeen: now } });

  let state = await look(phone);
  if (!state) return Response.json({ error: "Not linked" }, { status: 401 });
  if (state.lock && done?.lock === state.lock) {
    // Only the order it answers is closed, so a newer one still gets through.
    const r = await Phone.updateOne({ _id: phone._id, lockAt: new Date(state.lock), lockedAt: null }, { $set: { lockedAt: now, lockResult: done.result } });
    if (r.modifiedCount) {
      const text = done.result === "locked" ? "Locked its screen." : done.result === "no_pin" ? "Turned its screen off, but it has no screen lock." : "Couldn't lock its screen.";
      await Incident.updateOne({ _id: state.incident }, { $push: { history: { at: now, by: "Linked phone", text } } });
      await record({ actor: "Linked phone", subjectId: phone.userId, action: "phone.lock", text });
    }
    state = { ...state, lock: null };
  }
  // The phone keeps the line open and hears about anything new within a second, instead of asking all the time.
  const until = Date.now() + HOLD;
  while (seen && !state.lock && state.sos === seen.sos && state.ask === seen.ask && Date.now() < until && !request.signal.aborted) {
    await new Promise((r) => setTimeout(r, 1000));
    const next = await look(phone);
    if (!next) return Response.json({ error: "Not linked" }, { status: 401 });
    state = next;
  }
  return Response.json({ sos: state.sos, lock: state.lock, ask: state.ask });
}

async function look(phone: PhoneDoc) {
  const [now, user, sos, asks] = await Promise.all([Phone.findById(phone._id).select("lockAt lockedAt"), User.exists({ _id: phone.userId, disabled: false }), openSos(phone.userId).select("_id"), openAsks(phone.userId).limit(1).select("at")]);
  if (!now || !user) return null;
  return { sos: Boolean(sos), incident: sos?._id, lock: sos && now.lockAt && !now.lockedAt ? now.lockAt.getTime() : null, ask: asks[0]?.at.getTime() ?? null };
}
