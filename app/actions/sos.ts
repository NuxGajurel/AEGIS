"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { z } from "zod";
import { allow, clientIp, emailOf, nameOf, record, requireCitizen } from "@/lib/auth";
import { checkPassword, newToken } from "@/lib/crypto";
import { env } from "@/lib/env";
import { checkbox, parse, text, type State } from "@/lib/form";
import { sendMail } from "@/lib/mail";
import { Incident, User } from "@/lib/models";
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

/** "Was it really you who asked for money?" The answer comes from the owner's account, not from the chat. */
export async function askOwner(_: State, form: FormData): Promise<State> {
  const user = await helper(form);
  if (!user) return DEAD;
  if (await openSos(user._id)) return { error: "Their phone was reported stolen. It isn't them." };
  if (!(await allow(`ask:${user._id}`, 6, 24 * HOUR))) return { error: "You've asked several times today. Call them instead." };
  await User.updateOne({ _id: user._id }, { $set: { ask: { at: new Date() } } });
  await record({ actor: "Your trusted person", subjectId: user._id, action: "ask.sent", text: "Asked if a request for money was really from you" });
  const to = emailOf(user);
  after(() => sendMail(to, "Did you ask for money?", `Your trusted person got a message asking for money in your name, and wants to know if it was really you.\n\n${env.appUrl ? `Answer here: ${env.appUrl}/home` : "Open AEGIS to answer."}\n\nIf it wasn't you, someone may be using your account.`));
  revalidatePath("/c/[token]", "page");
  return { ok: "Asked. Don't send anything yet." };
}

export async function answerAsk(_: State, form: FormData): Promise<State> {
  const { user } = await requireCitizen();
  const { data, error } = parse(z.object({ answer: z.enum(["yes", "no"]), password: z.string().max(200).optional().default("") }), form);
  if (error !== undefined) return { error };
  if (data.answer === "yes") {
    // A thief holding the unlocked phone must not be able to vouch for themselves.
    if (!(await allow(`confirm:${user._id}`, 10, HOUR / 4))) return { error: "Too many attempts. Wait 15 minutes, then try again." };
    if (!(await checkPassword(data.password, user.passwordHash))) return { error: "That password isn't right." };
  }
  const r = await User.updateOne({ _id: user._id, "ask.at": { $gt: new Date(Date.now() - 24 * HOUR) }, "ask.answeredAt": null }, { $set: { "ask.answer": data.answer, "ask.answeredAt": new Date() } });
  if (!r.modifiedCount) return { error: "That question has expired. Call them instead." };
  await record({ user, subjectId: user._id, action: "ask.answered", text: data.answer === "yes" ? "Confirmed, with the password, that you asked for money" : "Told your trusted person it wasn't you" });
  revalidatePath("/home");
  return { ok: "Answered." };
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
