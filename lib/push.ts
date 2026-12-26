import "server-only";
import type { Types } from "mongoose";
import * as webpush from "web-push";
import { z } from "zod";
import { mac, seal, unseal } from "./crypto";
import { env } from "./env";
import { Push } from "./models";

// Only the browsers' own notification services. Otherwise a made-up address could make our server call anything.
const HOSTS = /^(fcm\.googleapis\.com|updates\.push\.services\.mozilla\.com|web\.push\.apple\.com|[\w-]+\.notify\.windows\.com|[\w-]+\.push\.apple\.com)$/;
export const Subscription = z.object({
  endpoint: z.url().max(1000).refine((v) => { const u = new URL(v); return u.protocol === "https:" && !u.port && !u.username && HOSTS.test(u.hostname); }),
  keys: z.object({ p256dh: z.string().regex(/^[\w-]{80,100}=*$/), auth: z.string().regex(/^[\w-]{20,30}=*$/) }),
});

/** Saves where to send this browser's notifications: the owner's, or one family member's. */
export async function savePush(userId: Types.ObjectId, memberId: Types.ObjectId | undefined, sub: z.infer<typeof Subscription>) {
  const endpointMac = mac("push", sub.endpoint);
  if ((await Push.countDocuments({ userId, memberId: memberId ?? null, endpointMac: { $ne: endpointMac } })) >= 5) return false;
  await Push.updateOne({ endpointMac }, { $set: { userId, memberId: memberId ?? null, subEnc: seal(JSON.stringify(sub), `push:${endpointMac}`) } }, { upsert: true });
  return true;
}

export type Note = { title: string; body: string; url: string };
/** Notifications can show on a lock screen, so they never carry a name or an amount. */
export async function notify(to: { userId: Types.ObjectId; memberId: Types.ObjectId | null }, note: Note) {
  if (!env.vapid) return;
  const rows = await Push.find(to);
  await Promise.all(rows.map(async (r) => {
    try {
      await webpush.sendNotification(JSON.parse(unseal(r.subEnc, `push:${r.endpointMac}`)), JSON.stringify(note), { TTL: 3600, urgency: "high", timeout: 8000, vapidDetails: env.vapid! });
    } catch (e) {
      if (e instanceof webpush.WebPushError && [404, 410].includes(e.statusCode)) await Push.deleteOne({ _id: r._id });
    }
  }));
}
