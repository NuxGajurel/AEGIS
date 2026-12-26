import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { mongo } from "mongoose";
import { db } from "./db";
import { env } from "./env";
import { mac, newToken, unseal } from "./crypto";
import { Event, Rate, Session, User, type UserDoc } from "./models";
import type { Department } from "./labels";

const COOKIE = process.env.NODE_ENV === "production" ? "__Host-aegis" : "aegis";
const MIN = 60_000, HOUR = 60 * MIN, DAY = 24 * HOUR;

export const isId = (v: unknown): v is string => typeof v === "string" && /^[a-f0-9]{24}$/.test(v);
export const nameOf = (u: UserDoc) => unseal(u.nameEnc, `user:${u._id}:name`);
export const emailOf = (u: UserDoc) => unseal(u.emailEnc, `user:${u._id}:email`);

export async function clientIp(): Promise<string | null> {
  return env.ipHeader ? (await headers()).get(env.ipHeader) : null;
}

/** Counts one attempt. Returns false once the limit for this window is passed. */
export async function allow(key: string, limit: number, windowMs: number): Promise<boolean> {
  await db();
  const bucket = Math.floor(Date.now() / windowMs);
  const _id = mac("rate", `${key}:${bucket}`);
  const bump = () => Rate.findOneAndUpdate(
    { _id }, { $inc: { count: 1 }, $setOnInsert: { expiresAt: new Date((bucket + 2) * windowMs) } },
    { upsert: true, returnDocument: "after" });
  // Two first requests can race to insert the same key; the loser retries as an update.
  const row = await bump().catch((e) => {
    if (e instanceof mongo.MongoServerError && e.code === 11000) return bump();
    throw e;
  });
  return (row?.count ?? 0) <= limit;
}

function describeDevice(ua: string) {
  const os = /iPhone|iPad/.test(ua) ? "iPhone or iPad" : /Android/.test(ua) ? "Android phone" : /Windows/.test(ua) ? "Windows computer" : /Mac OS/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux computer" : "Unknown device";
  const app = /Edg\//.test(ua) ? "Edge" : /OPR\//.test(ua) ? "Opera" : /Firefox|FxiOS/.test(ua) ? "Firefox" : /Chrome|CriOS/.test(ua) ? "Chrome" : /Safari/.test(ua) ? "Safari" : "a browser";
  return `${os}, ${app}`;
}

export async function createSession(user: UserDoc, borrowed: boolean) {
  const token = newToken();
  const life = borrowed ? HOUR : user.role === "official" ? 10 * HOUR : 30 * DAY;
  const expiresAt = new Date(Date.now() + life);
  await Session.create({
    tokenHash: mac("session", token), userId: user._id, borrowed, expiresAt, lastSeen: new Date(),
    device: describeDevice((await headers()).get("user-agent") ?? ""),
  });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/",
    ...(borrowed ? {} : { expires: expiresAt }),
  });
}

export async function endSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) { await db(); await Session.deleteOne({ tokenHash: mac("session", token) }); }
  jar.delete({ name: COOKIE, path: "/", secure: process.env.NODE_ENV === "production" });
}

export const current = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  await db();
  const session = await Session.findOne({ tokenHash: mac("session", token) });
  if (!session || session.expiresAt.getTime() < Date.now()) return null;
  const user = await User.findById(session.userId);
  if (!user || user.disabled) return null;
  const idle = Date.now() - session.lastSeen.getTime();
  if (idle > (user.role === "official" ? 30 * MIN : 14 * DAY)) {
    await Session.deleteOne({ _id: session._id });
    return null;
  }
  if (idle > MIN) await Session.updateOne({ _id: session._id }, { $set: { lastSeen: new Date() } });
  return { user, session };
});

export async function requireCitizen() {
  const me = await current();
  if (!me) redirect("/sign-in");
  if (me.user.role !== "citizen") redirect("/desk");
  if (me.user.emailPending) redirect("/verify");
  return me;
}

/** Officials of the named departments only. Anyone else sees "not found". */
export async function requireOfficial(...departments: Department[]) {
  const me = await current();
  if (!me) redirect("/sign-in");
  if (me.user.role !== "official") notFound();
  if (!me.user.totpEnc && !env.demo) redirect("/two-step");
  const department = me.user.department as Department;
  if (departments.length && !departments.includes(department)) notFound();
  return { ...me, department };
}

type EventInput = { user?: UserDoc; actor?: string; subjectId?: unknown; documentId?: unknown; action: string; text: string };
export async function record({ user, actor, subjectId, documentId, action, text }: EventInput) {
  await Event.create({
    actorId: user?._id, actor: actor ?? (user?.role === "official" ? nameOf(user) : "You"),
    subjectId: subjectId as never, documentId: documentId as never, official: user?.role === "official", action, text,
  });
}
