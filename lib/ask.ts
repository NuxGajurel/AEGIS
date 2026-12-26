import "server-only";
import { createHash, createPublicKey, verify, type KeyObject } from "node:crypto";
import type { Types } from "mongoose";
import { mac, seal, unseal } from "./crypto";
import { db } from "./db";
import { Ask, Member, Passkey, Phone, User, type AskDoc, type MemberDoc, type UserDoc } from "./models";

const HOUR = 3_600_000;
export const OPEN_MS = 24 * HOUR;
/** A yes is for this payment, now. It isn't a standing permission. */
export const YES_MS = HOUR;
export const MAX_MEMBERS = 12;
export type How = "fingerprint" | "passkey" | "pin" | "password";

export const memberName = (p: MemberDoc) => unseal(p.nameEnc, `member:${p._id}:name`);
export const memberLink = (p: MemberDoc) => `/f/${unseal(p.tokenEnc, `member:${p._id}:token`)}`;
export const sealMember = (_id: unknown, name: string, token: string) => ({ nameEnc: seal(name, `member:${_id}:name`), tokenEnc: seal(token, `member:${_id}:token`), tokenHash: mac("member", token) });
export const askTo = (a: AskDoc) => unseal(a.toEnc, `ask:${a._id}:to`);
export const rupees = (n: number) => `Rs ${n.toLocaleString("en-IN")}`;

/** Finds the family member holding this private link, and whose family it is. */
export async function memberOf(token: string) {
  if (!/^[\w-]{43}$/.test(token)) return null;
  await db();
  const member = await Member.findOne({ tokenHash: mac("member", token) });
  const user = member && await User.findOne({ _id: member.userId, disabled: false, role: "citizen" });
  return user ? { member: member!, user } : null;
}

export const openAsks = (userId: Types.ObjectId) => Ask.find({ userId, answer: null, at: { $gt: new Date(Date.now() - OPEN_MS) } }).sort({ at: -1 });

/** Exactly what a yes signs: this question, this amount, this account. The phone builds the same line from what it shows. */
export const signedText = (a: AskDoc) => ["AEGIS-1", a._id, a.nonce, a.amount ?? 0, askTo(a)].join("|");
export const challengeOf = (a: AskDoc) => createHash("sha256").update(signedText(a)).digest();

/** A P-256 public key made inside the phone's own security chip, or null if it's anything else. */
export function phoneKey(spki: string): KeyObject | null {
  try {
    const key = createPublicKey({ key: Buffer.from(spki, "base64"), format: "der", type: "spki" });
    return key.asymmetricKeyType === "ec" && key.asymmetricKeyDetails?.namedCurve === "prime256v1" ? key : null;
  } catch { return null; }
}
export function signedBy(spki: string, a: AskDoc, signature: string) {
  const key = phoneKey(spki);
  try { return Boolean(key) && verify("sha256", Buffer.from(signedText(a)), key!, Buffer.from(signature, "base64")); } catch { return false; }
}

/** The keys that can say yes. While there is one, a password alone can't. */
export async function answerKeys(userId: Types.ObjectId) {
  const [phones, passkeys] = await Promise.all([Phone.find({ userId, keyAt: { $ne: null } }).select("keyAt labelEnc"), Passkey.find({ userId }).sort({ createdAt: 1 })]);
  return { phones, passkeys, any: phones.length + passkeys.length > 0 };
}
/** A key added today, on an older account, could be a thief's. The family is told. */
export const isFresh = (user: UserDoc, since: Date) => Date.now() - since.getTime() < 24 * HOUR && Date.now() - (user.get("createdAt") as Date).getTime() > 24 * HOUR;

/** Closes one question, once. A no also warns the whole family. */
export async function closeAsk(a: AskDoc, answer: "yes" | "no", how?: How, fresh = false) {
  const now = new Date();
  const r = await Ask.updateOne({ _id: a._id, answer: null, at: { $gt: new Date(now.getTime() - OPEN_MS) } }, { $set: { answer, answeredAt: now, ...(how ? { how, fresh } : {}) } });
  if (!r.modifiedCount) return false;
  if (answer === "no") await User.updateOne({ _id: a.userId }, { $set: { warnAt: now } });
  return true;
}
