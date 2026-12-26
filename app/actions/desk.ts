"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { allow, nameOf, record, requireOfficial } from "@/lib/auth";
import { cleanCode, mac, seal } from "@/lib/crypto";
import { checkbox, id, optional, parse, text, type State } from "@/lib/form";
import { DEPARTMENTS, STATUS, type Department } from "@/lib/labels";
import { scope } from "@/lib/desk";
import { Alert, Counter, Doc, Incident } from "@/lib/models";

const refId = z.string().regex(/^AG-[A-Z0-9]{4}-[A-Z0-9]{4}$/, "Report not found.");

export async function updateIncident(_: State, form: FormData): Promise<State> {
  const { user, department } = await requireOfficial();
  const { data, error } = parse(z.object({
    ref: refId, status: z.enum(["submitted", "in_review", "action_taken", "closed"]),
    department: z.enum(["triage", "documents", "telecom", "bank", "police"]).optional(), note: optional("Note", 500), internal: checkbox,
  }), form);
  if (error !== undefined) return { error };
  const incident = await Incident.findOne({ $and: [{ ref: data.ref }, scope(department)] });
  if (!incident) return { error: "Report not found." };
  // The operator desk can see SIM requests held by other desks, but not change them.
  if (department !== "triage" && incident.department !== department) return { error: "This report is assigned to another desk." };
  const now = new Date(), by = DEPARTMENTS[department];
  const history: { at: Date; by: string; text: string; internal: boolean }[] = [];
  const set: Record<string, unknown> = {};
  // Only the coordination desk moves reports between desks.
  if (data.department && data.department !== incident.department) {
    if (department !== "triage") return { error: "Only the coordination desk can reassign a report." };
    set.department = data.department;
    history.push({ at: now, by, text: `Assigned to: ${DEPARTMENTS[data.department as Department]}.`, internal: false });
  }
  if (data.status !== incident.status) {
    set.status = data.status;
    if (data.status === "closed") set.closedAt = now;
    history.push({ at: now, by, text: `Status changed to: ${STATUS[data.status]}.`, internal: false });
  }
  if (data.note) history.push({ at: now, by, text: data.note, internal: data.internal });
  if (!history.length) return { error: "Nothing to save. Change the desk or status, or write a note." };
  // Matching on the old status stops two officials overwriting each other.
  const r = await Incident.updateOne({ _id: incident._id, status: incident.status, department: incident.department }, { $set: set, $push: { history: { $each: history } } });
  if (!r.modifiedCount) return { error: "Someone else just updated this report. Refresh to see it." };
  await record({ user, subjectId: incident.userId, action: "desk.updated", text: `Updated report ${data.ref}` });
  revalidatePath(`/desk/incidents/${data.ref}`);
  return { ok: "Saved. The citizen can see it, except for internal notes." };
}

const BLOCKS = {
  telecom: { field: "sim", what: "SIM as blocked", log: "a SIM block" },
  bank: { field: "money", what: "accounts as frozen", log: "an account freeze" },
} as const;

/** The operator or bank desk records what it did in its own system. AEGIS never blocks anything itself. */
export async function confirmBlock(_: State, form: FormData): Promise<State> {
  const { user, department } = await requireOfficial("telecom", "bank");
  const { data, error } = parse(z.object({ ref: refId, operatorRef: text("Reference", 40, 3) }), form);
  if (error !== undefined) return { error };
  const { field, what, log } = BLOCKS[department as keyof typeof BLOCKS], now = new Date();
  const incident = await Incident.findOneAndUpdate(
    { ref: data.ref, status: { $nin: ["private", "closed"] }, [`${field}.requestedAt`]: { $ne: null }, [`${field}.confirmedAt`]: null },
    { $set: { [`${field}.confirmedAt`]: now, [`${field}.operatorRef`]: data.operatorRef }, $push: { history: { at: now, by: DEPARTMENTS[department], text: `Recorded the ${what}. Reference: ${data.operatorRef}.` } } });
  if (!incident) return { error: "This request was already handled." };
  // Ticks the same step on the citizen's list, unless they already did it.
  await Incident.updateOne({ _id: incident._id, steps: { $elemMatch: { key: field, doneAt: null } } }, { $set: { "steps.$.doneAt": now, "steps.$.noteEnc": seal(`Recorded by the desk, reference ${data.operatorRef}`, `incident:${incident._id}:step:${field}`) } });
  await record({ user, subjectId: incident.userId, action: `desk.${field}`, text: `Recorded ${log} for ${data.ref}` });
  revalidatePath(`/desk/incidents/${data.ref}`);
  return { ok: "Recorded. The citizen can see it." };
}

export async function redeemCounterCode(_: State, form: FormData): Promise<State> {
  const { user } = await requireOfficial("documents");
  if (!(await allow(`redeem:${user._id}`, 30, 3_600_000))) return { error: "Too many codes tried. Wait an hour." };
  const code = cleanCode(String(form.get("code") ?? "").slice(0, 20));
  if (code.length !== 8) return { error: "The code has 8 characters, like ABCD-2345." };
  const now = new Date();
  const visit = await Counter.findOneAndUpdate(
    { codeMac: mac("counter", code), officialId: null, expiresAt: { $gt: now } },
    { $set: { officialId: user._id, viewUntil: new Date(now.getTime() + 10 * 60_000) } });
  if (!visit) return { error: "That code is wrong, used or expired. Ask the citizen to make a new one." };
  await record({ user, subjectId: visit.userId, documentId: visit.documentId, action: "counter.opened", text: `Opened this copy at ${DEPARTMENTS.documents} using your code` });
  redirect(`/desk/counter/${visit._id}`);
}

export async function finishCounter(_: State, form: FormData): Promise<State> {
  const { user } = await requireOfficial("documents");
  const { data, error } = parse(z.object({ id, outcome: z.enum(["match", "mismatch"]), person: checkbox, original: checkbox, copy: checkbox }), form);
  if (error !== undefined) return { error };
  if (data.outcome === "match" && !(data.person && data.original && data.copy)) return { error: "Tick all three checks to record a match." };
  const now = new Date();
  const visit = await Counter.findOneAndUpdate(
    { _id: data.id, officialId: user._id, outcome: null, viewUntil: { $gt: now } }, { $set: { outcome: data.outcome, viewUntil: now } });
  if (!visit) return { error: "This visit has ended. Ask the citizen for a new code." };
  const office = DEPARTMENTS.documents;
  if (data.outcome === "match") {
    const doc = await Doc.findById(visit.documentId).select("contentMac");
    if (doc) await Doc.updateOne({ _id: doc._id }, { $set: { seen: { at: now, office, officialName: nameOf(user), contentMac: doc.contentMac } } });
  } else await Doc.updateOne({ _id: visit.documentId }, { $unset: { seen: 1 } });
  await record({ user, subjectId: visit.userId, documentId: visit.documentId, action: `counter.${data.outcome}`, text: data.outcome === "match" ? `Compared this copy with the original in person at ${office}: it matches` : `Compared this copy at ${office}: it does not match the original` });
  redirect(`/desk/counter?done=${data.outcome}`);
}

export async function publishAlert(_: State, form: FormData): Promise<State> {
  const { user, department } = await requireOfficial("triage", "police");
  const { data, error } = parse(z.object({ title: text("Headline", 90), body: text("Message", 800) }), form);
  if (error !== undefined) return { error };
  await Alert.create({ ...data, office: DEPARTMENTS[department] });
  await record({ user, action: "alert.published", text: `Published an alert: ${data.title}` });
  revalidatePath("/", "layout");
  return { ok: "Published." };
}

export async function withdrawAlert(_: State, form: FormData): Promise<State> {
  const { user, department } = await requireOfficial("triage", "police");
  const { data, error } = parse(z.object({ id }), form);
  if (error !== undefined) return { error };
  const alert = await Alert.findOneAndUpdate({ _id: data.id, withdrawnAt: null, office: DEPARTMENTS[department] }, { $set: { withdrawnAt: new Date() } });
  if (!alert) return { error: "Only the desk that published an alert can withdraw it." };
  await record({ user, action: "alert.withdrawn", text: `Withdrew an alert: ${alert.title}` });
  revalidatePath("/", "layout");
  return { ok: "Withdrawn." };
}
