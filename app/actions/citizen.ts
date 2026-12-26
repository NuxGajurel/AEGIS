"use server";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Types } from "mongoose";
import { z } from "zod";
import { allow, clientIp, record, requireCitizen } from "@/lib/auth";
import { checkPassword, mac, newCode, newToken, seal, sealFile, unseal, unsealFile } from "@/lib/crypto";
import { db } from "@/lib/db";
import { checkbox, id, optional, parse, text, type State } from "@/lib/form";
import { readPhoto, stampCopy } from "@/lib/images";
import { ACCOUNT_KINDS, CATEGORIES, DOC_KINDS, OPERATORS, when } from "@/lib/labels";
import { Counter, Doc, Incident, Phone, Session, Share, User } from "@/lib/models";
import { stepsFor } from "@/lib/playbook";
import { lockDown, sendReport } from "@/lib/sos";

const HOUR = 3_600_000;
const oneOf = (o: Record<string, unknown>, message: string) => z.string().refine((v) => Object.hasOwn(o, v), message);
const GONE = "That item no longer exists. Refresh the page.";

/* ---------- Documents ---------- */

export async function addDocument(_: State, form: FormData): Promise<State> {
  const { user } = await requireCitizen();
  const file = form.get("photo");
  const { data, error } = parse(z.object({ kind: oneOf(DOC_KINDS, "Choose what kind of document this is."), title: optional("Name", 60), photo: z.any() }), form);
  if (error !== undefined) return { error };
  if (!(file instanceof File) || file.size === 0) return { error: "Take or choose a photo first." };
  if (file.size > 3_900_000) return { error: "That photo is too big. Use one under 3.9 MB." };
  if (!(await allow(`upload:${user._id}`, 30, HOUR))) return { error: "You've added a lot of photos. Try again in an hour." };
  if ((await Doc.countDocuments({ userId: user._id })) >= 40) return { error: "Your vault holds 40 documents. Delete one to add another." };
  let photo;
  try { photo = await readPhoto(Buffer.from(await file.arrayBuffer())); }
  catch { return { error: "That file couldn't be opened as a photo. Use a JPEG, PNG or WebP picture." }; }
  const _id = new Types.ObjectId();
  await Doc.create({
    _id, userId: user._id, kind: data.kind,
    titleEnc: seal(data.title || DOC_KINDS[data.kind].en, `doc:${_id}:title`),
    ...sealFile(photo.image, `doc:${_id}`), contentMac: mac("content", photo.image),
    readable: photo.check.readable, problems: photo.check.problems,
  });
  await record({ user, subjectId: user._id, documentId: _id, action: "document.added", text: "Added this document" });
  redirect(`/documents/${_id}`);
}

export async function deleteDocument(_: State, form: FormData): Promise<State> {
  const { user } = await requireCitizen();
  const { data, error } = parse(z.object({ id }), form);
  if (error !== undefined) return { error };
  const gone = await Doc.findOneAndDelete({ _id: data.id, userId: user._id }).select("kind");
  if (!gone) return { error: GONE };
  await Promise.all([Share.deleteMany({ documentId: gone._id }), Counter.deleteMany({ documentId: gone._id })]);
  await record({ user, subjectId: user._id, action: "document.deleted", text: `Deleted a document: ${DOC_KINDS[gone.kind].en}` });
  redirect("/documents");
}

export async function shareDocument(_: State, form: FormData): Promise<State> {
  const { user } = await requireCitizen();
  const { data, error } = parse(z.object({
    id, recipient: text("Who it is for", 50), purpose: text("What it is for", 60),
    hours: z.enum(["1", "24", "168"]), views: z.enum(["1", "3", "10"]),
  }), form);
  if (error !== undefined) return { error };
  if (!(await allow(`share:${user._id}`, 40, HOUR))) return { error: "You've made a lot of links. Try again in an hour." };
  const doc = await Doc.findOne({ _id: data.id, userId: user._id }).select("_id");
  if (!doc) return { error: GONE };
  const token = newToken();
  const _id = new Types.ObjectId();
  const expiresAt = new Date(Date.now() + Number(data.hours) * HOUR);
  await Share.create({
    _id, tokenHash: mac("share", token), userId: user._id, documentId: doc._id, maxViews: Number(data.views), expiresAt,
    recipientEnc: seal(data.recipient, `share:${_id}:recipient`), purposeEnc: seal(data.purpose, `share:${_id}:purpose`),
  });
  await record({ user, subjectId: user._id, documentId: doc._id, action: "share.created", text: `Made a sharing link that ends ${when(expiresAt)}` });
  revalidatePath(`/documents/${doc._id}`);
  return { ok: "Copy this link now. It is shown only once.", link: `/s/${token}` };
}

export async function endShare(_: State, form: FormData): Promise<State> {
  const { user } = await requireCitizen();
  const { data, error } = parse(z.object({ id }), form);
  if (error !== undefined) return { error };
  const share = await Share.findOneAndUpdate({ _id: data.id, userId: user._id, revokedAt: null }, { $set: { revokedAt: new Date() } });
  if (!share) return { error: GONE };
  await record({ user, subjectId: user._id, documentId: share.documentId, action: "share.ended", text: "Ended a sharing link" });
  revalidatePath("/", "layout");
  return { ok: "Link ended." };
}

/** Public. Runs on a button press, so link previews in chat apps don't use up a view. */
export async function openShare(_: State, form: FormData): Promise<State> {
  const token = String(form.get("token") ?? "");
  const ended = { error: "This link has ended. Ask the person who sent it for a new one." };
  if (!/^[\w-]{43}$/.test(token)) return ended;
  const ip = await clientIp();
  if (ip && !(await allow(`open:${ip}`, 60, HOUR))) return { error: "Too many documents opened from this network. Try again later." };
  await db();
  const share = await Share.findOneAndUpdate(
    { tokenHash: mac("share", token), revokedAt: null, expiresAt: { $gt: new Date() }, $expr: { $lt: ["$views", "$maxViews"] } },
    { $inc: { views: 1 } }, { returnDocument: "after" });
  if (!share) return ended;
  const doc = await Doc.findOne({ _id: share.documentId, userId: share.userId }).select("+cipher +wrappedKey");
  if (!doc) return ended;
  const recipient = unseal(share.recipientEnc, `share:${share._id}:recipient`);
  const purpose = unseal(share.purposeEnc, `share:${share._id}:purpose`);
  const copy = await stampCopy(unsealFile(Buffer.from(doc.cipher), doc.wrappedKey, `doc:${doc._id}`), [`For ${recipient} only`, purpose, when(share.get("createdAt"))]);
  await record({ actor: `Link for ${recipient}`, subjectId: share.userId, documentId: doc._id, action: "share.opened", text: `Opened the shared copy (${share.views} of ${share.maxViews})` });
  const seen = doc.seen && doc.seen.contentMac === doc.contentMac;
  return {
    image: `data:image/jpeg;base64,${copy.toString("base64")}`,
    lines: [DOC_KINDS[doc.kind].en, `Shared with ${recipient} for ${purpose}.`, seen ? `The original was seen in person at ${doc.seen!.office} on ${when(doc.seen!.at)}.` : "The original has not been checked in person."],
  };
}

/** A short-lived code that lets one official compare this copy with the original. */
export async function makeCounterCode(_: State, form: FormData): Promise<State> {
  const { user } = await requireCitizen();
  const { data, error } = parse(z.object({ id }), form);
  if (error !== undefined) return { error };
  const doc = await Doc.findOne({ _id: data.id, userId: user._id }).select("readable");
  if (!doc) return { error: GONE };
  if (!doc.readable) return { error: "This photo isn't clear enough to compare. Take it again first." };
  if (!(await allow(`counter:${user._id}`, 20, HOUR))) return { error: "Too many codes. Try again in an hour." };
  await Counter.deleteMany({ documentId: doc._id, officialId: null });
  const code = newCode(8);
  const expiresAt = new Date(Date.now() + 10 * 60_000);
  await Counter.create({ codeMac: mac("counter", code), userId: user._id, documentId: doc._id, expiresAt });
  await record({ user, subjectId: user._id, documentId: doc._id, action: "counter.code", text: "Made a counter code" });
  return { code: `${code.slice(0, 4)}-${code.slice(4)}`, expires: when(expiresAt) };
}

/* ---------- What you'd need if the phone is gone ---------- */

export async function addSim(_: State, form: FormData): Promise<State> {
  const { user } = await requireCitizen();
  const { data, error } = parse(z.object({
    operator: oneOf(OPERATORS, "Choose your operator."),
    number: z.string().transform((v) => v.replace(/[\s-]/g, "")).pipe(z.string().regex(/^(\+?977)?9\d{9}$/, "Enter a 10-digit mobile number starting with 9.")),
    code: optional("Security code", 20), registeredWith: optional("ID used", 40),
  }), form);
  if (error !== undefined) return { error };
  const _id = new Types.ObjectId();
  const r = await User.updateOne({ _id: user._id, "sims.7": { $exists: false } }, { $push: { sims: {
    _id, operator: data.operator, numberEnc: seal(data.number, `sim:${_id}:number`),
    codeEnc: data.code ? seal(data.code, `sim:${_id}:code`) : undefined, registeredWith: data.registeredWith || undefined,
  } } });
  if (!r.modifiedCount) return { error: "You can save up to 8 SIMs." };
  revalidatePath("/", "layout");
  return { ok: "SIM saved." };
}

export async function addDevice(_: State, form: FormData): Promise<State> {
  const { user } = await requireCitizen();
  const { data, error } = parse(z.object({
    label: text("Phone name", 60),
    imei: z.string().transform((v) => v.replace(/[\s-]/g, "")).pipe(z.string().regex(/^(\d{15})?$/, "An IMEI has 15 digits. Dial *#06# on the phone to see it.")),
  }), form);
  if (error !== undefined) return { error };
  const _id = new Types.ObjectId();
  const r = await User.updateOne({ _id: user._id, "devices.7": { $exists: false } }, { $push: { devices: { _id, label: data.label, imeiEnc: data.imei ? seal(data.imei, `device:${_id}:imei`) : undefined } } });
  if (!r.modifiedCount) return { error: "You can save up to 8 phones." };
  revalidatePath("/", "layout");
  return { ok: "Phone saved." };
}

export async function addAccount(_: State, form: FormData): Promise<State> {
  const { user } = await requireCitizen();
  const { data, error } = parse(z.object({ kind: oneOf(ACCOUNT_KINDS, "Choose a type."), name: text("Service name", 60), login: optional("Username", 100) }), form);
  if (error !== undefined) return { error };
  const _id = new Types.ObjectId();
  const r = await User.updateOne({ _id: user._id, "accounts.29": { $exists: false } }, { $push: { accounts: { _id, kind: data.kind, name: data.name, loginEnc: data.login ? seal(data.login, `account:${_id}:login`) : undefined } } });
  if (!r.modifiedCount) return { error: "You can save up to 30 accounts." };
  revalidatePath("/", "layout");
  return { ok: "Account saved." };
}

export async function removeItem(_: State, form: FormData): Promise<State> {
  const { user } = await requireCitizen();
  const { data, error } = parse(z.object({ id, list: z.enum(["sims", "devices", "accounts"]) }), form);
  if (error !== undefined) return { error };
  await User.updateOne({ _id: user._id }, { $pull: { [data.list]: { _id: data.id } } });
  revalidatePath("/", "layout");
  return { ok: "Removed." };
}

export async function showSimCode(_: State, form: FormData): Promise<State> {
  const { user } = await requireCitizen();
  const { data, error } = parse(z.object({ id }), form);
  if (error !== undefined) return { error };
  const sim = user.sims.find((s) => String(s._id) === data.id);
  if (!sim?.codeEnc) return { error: GONE };
  await record({ user, subjectId: user._id, action: "sim.code", text: "Viewed a SIM security code" });
  return { code: unseal(sim.codeEnc, `sim:${sim._id}:code`) };
}

/** Needs the password: a thief signed in on the phone must not be able to free it. */
export async function removePhone(_: State, form: FormData): Promise<State> {
  const { user } = await requireCitizen();
  const { data, error } = parse(z.object({ id, password: z.string().max(200) }), form);
  if (error !== undefined) return { error };
  if (!(await allow(`confirm:${user._id}`, 10, HOUR / 4))) return { error: "Too many attempts. Wait 15 minutes, then try again." };
  if (!(await checkPassword(data.password, user.passwordHash))) return { error: "That password isn't right." };
  const r = await Phone.deleteOne({ _id: data.id, userId: user._id });
  if (!r.deletedCount) return { error: GONE };
  await record({ user, subjectId: user._id, action: "phone.removed", text: "Removed a phone. SOS can't lock it any more" });
  revalidatePath("/settings");
  return { ok: "Removed." };
}

export async function endOtherSessions(_: State, form: FormData): Promise<State> {
  const { user, session } = await requireCitizen();
  const one = form.get("id");
  const target = typeof one === "string" && /^[a-f0-9]{24}$/.test(one) ? { _id: one } : { _id: { $ne: session._id } };
  const { deletedCount } = await Session.deleteMany({ $and: [{ userId: user._id }, target] });
  await record({ user, subjectId: user._id, action: "sessions.ended", text: `Signed out ${deletedCount} other device${deletedCount === 1 ? "" : "s"}` });
  revalidatePath("/", "layout");
  return { ok: deletedCount === 1 ? "Signed out 1 device." : `Signed out ${deletedCount} devices.` };
}

/* ---------- Incidents ---------- */

export async function startIncident(_: State, form: FormData): Promise<State> {
  const { user, session } = await requireCitizen();
  const { data, error } = parse(z.object({ category: oneOf(CATEGORIES, "Choose what happened."), detail: optional("What happened", 1500) }), form);
  if (error !== undefined) return { error };
  if (data.category === "stolen_phone") redirect("/emergency");
  if (!(await allow(`incident:${user._id}`, 10, 24 * HOUR))) return { error: "You've started several reports today. Continue one of those instead." };
  const auto = await lockDown(user._id, session._id);
  const _id = new Types.ObjectId();
  const ref = `AG-${newCode(4)}-${newCode(4)}`;
  await Incident.create({
    _id, ref, userId: user._id, category: data.category, auto,
    detailEnc: data.detail ? seal(data.detail, `incident:${_id}:detail`) : undefined,
    steps: stepsFor(data.category).map((s) => ({ key: s.key })),
    history: [{ at: new Date(), by: "You", text: `Started this report. AEGIS signed out ${auto.sessions} other device(s) and ended ${auto.shares} shared link(s).` }],
  });
  await record({ user, subjectId: user._id, action: "incident.started", text: `Started report ${ref}` });
  redirect(`/incidents/${ref}`);
}

const refId = z.string().regex(/^AG-[A-Z0-9]{4}-[A-Z0-9]{4}$/, GONE);

export async function markStep(_: State, form: FormData): Promise<State> {
  const { user } = await requireCitizen();
  const { data, error } = parse(z.object({ ref: refId, key: z.string().regex(/^[a-z]{1,20}$/), note: optional("Note", 200), undo: checkbox }), form);
  if (error !== undefined) return { error };
  const incident = await Incident.findOne({ ref: data.ref, userId: user._id });
  if (!incident) return { error: GONE };
  if (incident.status === "closed") return { error: "This report is closed." };
  await Incident.updateOne({ _id: incident._id, "steps.key": data.key }, { $set: {
    "steps.$.doneAt": data.undo ? null : new Date(),
    "steps.$.noteEnc": data.note && !data.undo ? seal(data.note, `incident:${incident._id}:step:${data.key}`) : null,
  } });
  revalidatePath(`/incidents/${data.ref}`);
  return { ok: "Saved." };
}

export async function submitIncident(_: State, form: FormData): Promise<State> {
  const { user } = await requireCitizen();
  const { data, error } = parse(z.object({ ref: refId, contact: text("A way to reach you", 100, 5), consent: checkbox, simRequest: checkbox, moneyRequest: checkbox }), form);
  if (error !== undefined) return { error };
  if (!data.consent) return { error: "Tick the box to agree to share this report." };
  const incident = await Incident.findOne({ ref: data.ref, userId: user._id });
  if (!incident) return { error: GONE };
  const sent = await sendReport(incident, user, { contact: data.contact, sim: data.simRequest, money: data.moneyRequest, by: "You" });
  if (!sent) return { error: "This report was already sent." };
  await record({ user, subjectId: user._id, action: "incident.sent", text: `Sent report ${data.ref} to the desk` });
  revalidatePath(`/incidents/${data.ref}`);
  return { ok: "Report sent." };
}

export async function closeIncident(_: State, form: FormData): Promise<State> {
  const { user } = await requireCitizen();
  const { data, error } = parse(z.object({ ref: refId }), form);
  if (error !== undefined) return { error };
  const now = new Date();
  await Incident.updateOne({ ref: data.ref, userId: user._id, status: { $ne: "closed" } }, {
    $set: { status: "closed", closedAt: now }, $push: { history: { at: now, by: "You", text: "Closed this report." } } });
  revalidatePath(`/incidents/${data.ref}`);
  return { ok: "Closed." };
}
