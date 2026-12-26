import "server-only";
import { after } from "next/server";
import { Types } from "mongoose";
import { nameOf, record } from "./auth";
import { mac, newCode, seal, unseal } from "./crypto";
import { db } from "./db";
import { env } from "./env";
import { sendMail } from "./mail";
import { orderLock } from "./phone";
import { planOf } from "./plan";
import { Counter, Incident, Session, Share, User, type IncidentDoc, type UserDoc } from "./models";
import { stepsFor } from "./playbook";

export const HELPER = "Trusted person";
/** Finds whose trusted person holds this link. */
export async function ownerOf(token: string) {
  if (!/^[\w-]{43}$/.test(token)) return null;
  await db();
  return User.findOne({ "sos.tokenHash": mac("helper", token), disabled: false, role: "citizen" });
}

export const openSos = (userId: unknown) => Incident.findOne({ userId: userId as never, category: "stolen_phone", status: { $ne: "closed" } }).sort({ createdAt: -1 });

/** What AEGIS controls itself: other sign-ins, shared copies and unused counter codes. */
export async function lockDown(userId: Types.ObjectId, keepSession?: Types.ObjectId) {
  const now = new Date();
  const [sessions, shares] = await Promise.all([
    Session.deleteMany({ userId, ...(keepSession ? { _id: { $ne: keepSession } } : {}) }),
    Share.updateMany({ userId, revokedAt: null, expiresAt: { $gt: now } }, { $set: { revokedAt: now } }),
    Counter.deleteMany({ userId, outcome: null }),
  ]);
  return { sessions: sessions.deletedCount, shares: shares.modifiedCount };
}

/** Hands the report to the desks. Each desk gets only its own part (see lib/desk.ts). */
export async function sendReport(incident: IncidentDoc, user: UserDoc, o: { contact: string; sim: boolean; money: boolean; by: string }) {
  const now = new Date(), c = `incident:${incident._id}`;
  const places = o.money ? user.accounts.filter((a) => a.kind === "bank" || a.kind === "wallet") : [];
  const sim = o.sim && Boolean(incident.sim?.numberEnc);
  const asked = [sim && "a SIM block", places.length && "a bank and wallet freeze"].filter(Boolean).join(" and ");
  const r = await Incident.updateOne({ _id: incident._id, status: "private" }, {
    $set: {
      status: "submitted", submittedAt: now, nameEnc: seal(nameOf(user), `${c}:name`), contactEnc: seal(o.contact, `${c}:contact`),
      ...(sim ? { "sim.requestedAt": now } : {}),
      ...(places.length ? { money: { requestedAt: now, listEnc: seal(places.map((a) => (a.loginEnc ? `${a.name}: ${unseal(a.loginEnc, `account:${a._id}:login`)}` : a.name)).join("\n"), `${c}:money`) } } : {}),
    },
    $push: { history: { at: now, by: o.by, text: `Sent this report${asked ? ` and asked for ${asked}` : ""}.` } },
  });
  return r.modifiedCount > 0;
}

/**
 * The SOS button. Does everything AEGIS can do without another tap:
 * locks the account, then, if the citizen agreed beforehand, reports and alerts.
 */
export async function raiseSos(user: UserDoc, o: { by: string; keepSession?: Types.ObjectId; simId?: string }): Promise<string> {
  // Only one press at a time creates a report, however often the button is hit.
  const got = await User.updateOne({ _id: user._id, $or: [{ sosAt: null }, { sosAt: { $lt: new Date(Date.now() - 10_000) } }] }, { $set: { sosAt: new Date() } });
  if (!got.modifiedCount) {
    for (let i = 0; i < 20; i++) { const open = await openSos(user._id).select("ref"); if (open) return open.ref; await new Promise((r) => setTimeout(r, 150)); }
  }
  const [locked] = await Promise.all([lockDown(user._id, o.keepSession), orderLock(user._id, o.keepSession)]);
  let incident = await openSos(user._id);
  if (!incident) {
    const _id = new Types.ObjectId(), sim = user.sims.find((s) => String(s._id) === o.simId) ?? user.sims[0];
    incident = await Incident.create({
      _id, ref: `AG-${newCode(4)}-${newCode(4)}`, userId: user._id, category: "stolen_phone",
      steps: stepsFor("stolen_phone").map((s) => ({ key: s.key })), auto: locked,
      sim: sim ? { operator: sim.operator, numberEnc: seal(unseal(sim.numberEnc, `sim:${sim._id}:number`), `incident:${_id}:sim`) } : undefined,
      history: [{ at: new Date(), by: o.by, text: `Pressed SOS. AEGIS signed out ${locked.sessions} device(s) and ended ${locked.shares} shared link(s).` }],
    }) as IncidentDoc;
    await record({ actor: o.by === "You" ? "You" : "Your trusted person", subjectId: user._id, action: "sos.pressed", text: `Pressed SOS and started report ${incident.ref}` });
  }
  const plan = planOf(user);
  if (plan?.consent) await sendReport(incident, user, { contact: `${plan.name} (trusted person), ${plan.phone}`, sim: true, money: true, by: o.by });
  if (plan?.email && o.by === "You") {
    const id = incident._id;
    after(async () => {
      const link = env.appUrl ? `Open this now: ${env.appUrl}${plan.link}` : "Open the AEGIS link they gave you before.";
      if (await sendMail(plan.email, "Emergency: a phone was stolen", `Someone who chose you as their trusted person just pressed SOS in AEGIS.\n\nDon't send money to anyone writing from their number.\n\n${link}`)) await Incident.updateOne({ _id: id }, { $set: { "helper.toldAt": new Date() } });
    });
  }
  return incident.ref;
}
