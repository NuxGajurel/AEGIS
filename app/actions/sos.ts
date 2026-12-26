"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { allow, clientIp, nameOf, record, requireCitizen } from "@/lib/auth";
import { newToken } from "@/lib/crypto";
import { env } from "@/lib/env";
import { checkbox, parse, text, type State } from "@/lib/form";
import { sendMail } from "@/lib/mail";
import { Incident, User } from "@/lib/models";
import { orderLock } from "@/lib/phone";
import { sealPlan } from "@/lib/plan";
import { HELPER, openSos, ownerOf, raiseSos } from "@/lib/sos";

const HOUR = 3_600_000;
const DEAD = { error: "This link no longer works. Ask the person who gave it to you for a new one." };

export async function saveSosPlan(_: State, form: FormData): Promise<State> {
  const { user } = await requireCitizen();
  const { data, error } = parse(z.object({
    name: text("Their name", 40),
    phone: z.string().transform((v) => v.replace(/[\s-]/g, "")).pipe(z.string().regex(/^\+?\d{7,15}$/, "Enter their phone number.")),
    email: z.union([z.literal(""), z.email("Check their email address.").max(200)]).optional().default(""), consent: checkbox,
  }), form);
  if (error !== undefined) return { error };
  if (!(await allow(`plan:${user._id}`, 5, 24 * HOUR))) return { error: "You've changed this several times today. Try again tomorrow." };
  const token = newToken();
  await User.updateOne({ _id: user._id }, { $set: { sos: sealPlan(user, { ...data, token }) } });
  await record({ user, subjectId: user._id, action: "sos.plan", text: "Chose a trusted person for SOS" });
  if (data.email && env.appUrl) {
    // Letters only, so a name can't be used to slip a link into the email.
    const who = nameOf(user).replace(/[^\p{L}\p{M} ]/gu, "").slice(0, 40) || "Someone";
    await sendMail(data.email, "You're someone's trusted person", `${who} chose you to help if their phone is stolen.\n\nKeep this link. Open it only in an emergency:\n${env.appUrl}/c/${token}\n\nIt never shows you their documents. If you don't know this person, ignore this email.`);
  }
  revalidatePath("/", "layout");
  return { ok: "Saved. Send them this link now.", link: `/c/${token}` };
}

export async function removeSosPlan(): Promise<State> {
  const { user } = await requireCitizen();
  await User.updateOne({ _id: user._id }, { $unset: { sos: 1 } });
  await record({ user, subjectId: user._id, action: "sos.plan", text: "Removed the trusted person. Their link stopped working" });
  revalidatePath("/", "layout");
  return { ok: "Removed. Their link no longer works." };
}

export async function pressSos(_: State, form: FormData): Promise<State> {
  const { user, session } = await requireCitizen();
  if (!(await allow(`incident:${user._id}`, 10, 24 * HOUR))) return { error: "You've started several reports today. Continue one of those instead." };
  const ref = await raiseSos(user, { by: "You", keepSession: session._id, simId: String(form.get("sim") ?? "") });
  redirect(`/incidents/${ref}`);
}

/** The owner, on another device, locks a phone that SOS left open or that was opened again. */
export async function lockPhones(): Promise<State> {
  const { user, session } = await requireCitizen();
  if (!(await openSos(user._id))) return { error: "SOS is over, so there's nothing to lock." };
  if (!(await allow(`relock:${user._id}`, 20, 24 * HOUR))) return { error: "It was locked many times today. Call the bank and operator." };
  await orderLock(user._id, session._id);
  await record({ user, subjectId: user._id, action: "phone.relock", text: "Asked your other phones to lock" });
  revalidatePath("/incidents/[ref]", "page");
  return { ok: "Asked it to lock." };
}

/* ---------- The trusted person, who has a link and no account ---------- */

async function helper(form: FormData) {
  const ip = await clientIp();
  if (ip && !(await allow(`helper:${ip}`, 60, HOUR))) return null;
  return ownerOf(String(form.get("token") ?? ""));
}

export async function helperSos(_: State, form: FormData): Promise<State> {
  const user = await helper(form);
  if (!user) return DEAD;
  if (!(await openSos(user._id)) && !(await allow(`helper-sos:${user._id}`, 3, 24 * HOUR))) return { error: "SOS was pressed several times today. Call them to check." };
  await raiseSos(user, { by: HELPER });
  await Incident.updateOne({ userId: user._id, category: "stolen_phone", status: { $ne: "closed" }, "helper.ackAt": null }, { $set: { "helper.ackAt": new Date() } });
  revalidatePath("/c/[token]", "page");
  return { ok: "SOS sent." };
}

export async function helperReply(_: State, form: FormData): Promise<State> {
  const user = await helper(form);
  if (!user) return DEAD;
  const now = new Date();
  const r = await Incident.updateOne({ userId: user._id, category: "stolen_phone", status: { $ne: "closed" }, "helper.ackAt": null },
    { $set: { "helper.ackAt": now }, $push: { history: { at: now, by: HELPER, text: "Saw the SOS and is helping." } } });
  if (r.modifiedCount) await record({ actor: "Your trusted person", subjectId: user._id, action: "helper.ack", text: "Is helping with your SOS" });
  revalidatePath("/c/[token]", "page");
  return { ok: "They can see you're helping." };
}

/** The thief knew the PIN and opened the phone again. */
export async function helperLock(_: State, form: FormData): Promise<State> {
  const user = await helper(form);
  if (!user) return DEAD;
  if (!(await openSos(user._id))) return { error: "SOS is over, so the phone can't be locked from here." };
  if (!(await allow(`relock:${user._id}`, 20, 24 * HOUR))) return { error: "It was locked many times today. Call the bank and operator." };
  await orderLock(user._id);
  await record({ actor: "Your trusted person", subjectId: user._id, action: "phone.relock", text: "Asked your phone to lock again" });
  revalidatePath("/c/[token]", "page");
  return { ok: "Asked it to lock again." };
}

/** The two jobs someone else can do by phone. */
export async function helperDone(_: State, form: FormData): Promise<State> {
  const user = await helper(form);
  if (!user) return DEAD;
  const { data, error } = parse(z.object({ step: z.enum(["sim", "social"]) }), form);
  if (error !== undefined) return { error };
  const now = new Date();
  await Incident.updateOne({ userId: user._id, category: "stolen_phone", status: { $ne: "closed" }, steps: { $elemMatch: { key: data.step, doneAt: null } } },
    { $set: { "steps.$.doneAt": now }, $push: { history: { at: now, by: HELPER, text: data.step === "sim" ? "Called the mobile operator." : "Warned the family." } } });
  revalidatePath("/c/[token]", "page");
  return { ok: "Saved." };
}
