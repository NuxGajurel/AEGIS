import { Types } from "mongoose";
import { z } from "zod";
import { allow, current, record } from "@/lib/auth";
import { phoneKey } from "@/lib/ask";
import { mac, newToken, seal } from "@/lib/crypto";
import { Phone } from "@/lib/models";
import { MAX_PHONES, phoneOf } from "@/lib/phone";

const Body = z.object({ label: z.string().trim().min(1).max(60), admin: z.boolean(), secure: z.boolean(), key: z.object({ pub: z.string().max(200).refine((v) => phoneKey(v) !== null), bio: z.boolean() }).optional() });

/** Links the phone the AEGIS app runs on. Uses the app's own sign-in, and returns a key for this phone only. */
export async function POST(request: Request) {
  // Another website can't add this header without permission, which we never give.
  if (request.headers.get("x-aegis-app") !== "1") return Response.json({ error: "Bad request" }, { status: 400 });
  const me = await current();
  if (!me || me.user.role !== "citizen" || me.user.emailPending) return Response.json({ error: "Sign in first" }, { status: 401 });
  const { user, session } = me;
  if (session.borrowed) return Response.json({ error: "This is signed in as a borrowed phone" }, { status: 403 });
  const body = Body.safeParse(await request.json().catch(() => null));
  if (!body.success) return Response.json({ error: "Bad request" }, { status: 400 });
  if (!(await allow(`phone-link:${user._id}`, 10, 3_600_000))) return Response.json({ error: "Too many attempts" }, { status: 429 });
  // Linking again after signing back in replaces the old entry.
  const old = await phoneOf(request.headers.get("authorization"));
  await Phone.deleteMany({ userId: user._id, $or: [{ sessionId: session._id }, ...(old ? [{ _id: old._id }] : [])] });
  if ((await Phone.countDocuments({ userId: user._id })) >= MAX_PHONES) return Response.json({ error: "Remove an old phone first" }, { status: 409 });
  const _id = new Types.ObjectId(), token = newToken(), { label, admin, secure, key } = body.data;
  // The same key, confirmed before, stays confirmed. A new one needs the password first.
  const keyAt = key && old?.keyAt && old.keyPub === key.pub && old.userId.equals(user._id) ? old.keyAt : undefined;
  await Phone.create({ _id, userId: user._id, sessionId: session._id, tokenHash: mac("phone", token), labelEnc: seal(label, `phone:${_id}:label`), admin, secure, lastSeen: new Date(), ...(key ? { keyPub: key.pub, keyBio: key.bio, keyAt } : {}) });
  await record({ user, subjectId: user._id, action: "phone.linked", text: "Connected a phone" });
  return Response.json({ token });
}
