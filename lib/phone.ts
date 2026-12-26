import "server-only";
import type { Types } from "mongoose";
import { mac, unseal } from "./crypto";
import { db } from "./db";
import { when } from "./labels";
import { Phone, type PhoneDoc } from "./models";

export const MAX_PHONES = 4;
export const phoneName = (p: PhoneDoc) => unseal(p.labelEnc, `phone:${p._id}:label`) || "Android phone";

/** The phone's own key. It can ask "should I lock?" and nothing else. */
export async function phoneOf(header: string | null) {
  const token = header?.match(/^Bearer ([\w-]{43})$/)?.[1];
  if (!token) return null;
  await db();
  return Phone.findOne({ tokenHash: mac("phone", token) });
}

/** Tells every linked phone to lock, except the one SOS was pressed on. */
export async function orderLock(userId: Types.ObjectId, keepSession?: Types.ObjectId) {
  const others = keepSession ? { sessionId: { $ne: keepSession } } : {};
  const [r] = await Promise.all([
    Phone.updateMany({ userId, ...others }, { $set: { lockAt: new Date() }, $unset: { lockedAt: 1, lockResult: 1 } }),
    keepSession && Phone.updateMany({ userId, sessionId: keepSession }, { $unset: { lockAt: 1, lockedAt: 1, lockResult: 1 } }),
  ]);
  return r.modifiedCount;
}

/**
 * What each phone really reported. "Locked" is never shown before the phone says so.
 * The phone in the owner's hand is left out while it has no order.
 */
export async function lockStates(userId: Types.ObjectId, inHand?: Types.ObjectId): Promise<{ state: "done" | "waiting" | "you"; title: string; text: string }[]> {
  const phones = await Phone.find({ userId, ...(inHand ? { $or: [{ lockAt: { $ne: null } }, { sessionId: { $ne: inHand } }] } : {}) }).sort({ createdAt: 1 });
  return phones.map((p) => {
    const name = phoneName(p);
    if (!p.lockAt) return { state: "you", title: `${name} isn't locked`, text: "SOS leaves the phone it was pressed on open. If a thief has it now, lock it." };
    if (p.lockResult === "locked") return { state: "done", title: `${name} locked its screen`, text: `${when(p.lockedAt!)}. Opening it needs its PIN, pattern, fingerprint or face.` };
    if (p.lockResult === "no_pin") return { state: "you", title: `${name} has no screen lock`, text: "Its screen was turned off, but anyone can open it. Call the bank and operator now." };
    if (p.lockResult === "failed" || !p.admin) return { state: "you", title: `${name} can't be locked`, text: "Screen locking is turned off on it. Call the bank and operator now." };
    return { state: "waiting", title: `Waiting for ${name} to lock`, text: `It locks once it's in use and online. Last seen ${when(p.lastSeen)}.` };
  });
}
