"use server";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { Types } from "mongoose";
import { generateAuthenticationOptions, generateRegistrationOptions, verifyAuthenticationResponse, verifyRegistrationResponse, type AuthenticationResponseJSON, type AuthenticatorTransport, type RegistrationResponseJSON } from "@simplewebauthn/server";
import { z } from "zod";
import { allow, clientIp, record, requireCitizen } from "@/lib/auth";
import { answerKeys, challengeOf, isFresh, MAX_MEMBERS, memberOf, openAsks, sealMember } from "@/lib/ask";
import { checkPassword, newToken } from "@/lib/crypto";
import { env } from "@/lib/env";
import { ask, settle } from "@/lib/family";
import { id, optional, parse, text, type State } from "@/lib/form";
import { Ask, Member, Passkey, Phone, Push, Session, User, type UserDoc } from "@/lib/models";
import { notify, savePush, Subscription } from "@/lib/push";
import { WORDS } from "@/lib/words";

const HOUR = 3_600_000;
const SLOW = "Too many attempts. Wait 15 minutes, then try again.", WRONG = "That password isn't right.";

async function passwordOk(user: UserDoc, from: FormData | string) {
  const password = typeof from === "string" ? from : String(from.get("password") ?? "");
  if (!(await allow(`confirm:${user._id}`, 10, HOUR / 4))) return SLOW;
  return (await checkPassword(password.slice(0, 200), user.passwordHash)) ? null : WRONG;
}

/* ---------- The owner ---------- */

export async function addMember(_: State, form: FormData): Promise<State> {
  const { user } = await requireCitizen();
  const { data, error } = parse(z.object({ name: text("Their name", 40), lang: z.enum(["en", "ne"]) }), form);
  if (error !== undefined) return { error };
  if (!(await allow(`member:${user._id}`, 30, 24 * HOUR))) return { error: "You've added many people today. Try again tomorrow." };
  if ((await Member.countDocuments({ userId: user._id })) >= MAX_MEMBERS) return { error: `You can add ${MAX_MEMBERS} people. Remove one first.` };
  const _id = new Types.ObjectId(), token = newToken();
  await Member.create({ _id, userId: user._id, lang: data.lang, ...sealMember(_id, data.name, token) });
  await record({ user, subjectId: user._id, action: "family.added", text: "Added someone to your family" });
  revalidatePath("/home");
  return { ok: "Send them this link.", link: `/f/${token}` };
}

export async function removeMember(_: State, form: FormData): Promise<State> {
  const { user } = await requireCitizen();
  const { data, error } = parse(z.object({ id }), form);
  if (error !== undefined) return { error };
  const gone = await Member.findOneAndDelete({ _id: data.id, userId: user._id });
  if (!gone) return { error: "They were already removed." };
  await Promise.all([Ask.deleteMany({ memberId: gone._id }), Push.deleteMany({ memberId: gone._id })]);
  await record({ user, subjectId: user._id, action: "family.removed", text: "Removed someone from your family. Their link stopped working" });
  revalidatePath("/home");
  return { ok: "Removed." };
}

const openAsk = async (user: UserDoc, askId: unknown) => (await openAsks(user._id)).find((a) => String(a._id) === askId);
const EXPIRED = "That question was already answered or has expired.";

/** No is one tap. Yes by password works only until a fingerprint or passkey is set up. */
export async function answerAsk(_: State, form: FormData): Promise<State> {
  const { user } = await requireCitizen();
  const { data, error } = parse(z.object({ id, answer: z.enum(["yes", "no"]) }), form);
  if (error !== undefined) return { error };
  const a = await openAsk(user, data.id);
  if (!a) return { error: EXPIRED };
  if (data.answer === "yes") {
    if ((await answerKeys(user._id)).any) return { error: "Answer with your fingerprint. A password isn't enough any more." };
    const wrong = await passwordOk(user, form);
    if (wrong) return { error: wrong };
  }
  const failed = await settle(user, a, data.answer, data.answer === "yes" ? "password" : undefined);
  if (failed) return { error: failed };
  revalidatePath("/home");
  return { ok: "Answered." };
}

/** The owner has their account back, so the family's warning ends. */
export async function endWarning(_: State, form: FormData): Promise<State> {
  const { user } = await requireCitizen();
  const wrong = await passwordOk(user, form);
  if (wrong) return { error: wrong };
  await User.updateOne({ _id: user._id }, { $unset: { warnAt: 1 } });
  await record({ user, subjectId: user._id, action: "warning.ended", text: "Ended the warning to your family" });
  revalidatePath("/home");
  return { ok: "Ended." };
}

/** Lets the key made inside this phone say yes. The password shows it's the owner adding it. */
export async function trustPhone(_: State, form: FormData): Promise<State> {
  const { user, session } = await requireCitizen();
  const wrong = await passwordOk(user, form);
  if (wrong) return { error: wrong };
  const r = await Phone.updateOne({ userId: user._id, sessionId: session._id, keyPub: { $ne: null }, keyAt: null }, { $set: { keyAt: new Date() } });
  if (!r.modifiedCount) return { error: "Open the AEGIS app on this phone and connect it first." };
  await keyAdded(user, "Set this phone up to answer with a fingerprint");
  return { ok: "Done." };
}

async function keyAdded(user: UserDoc, what: string) {
  await record({ user, subjectId: user._id, action: "key.added", text: what });
  await notify({ userId: user._id, memberId: null }, { title: "A new way to answer was added", body: "If this wasn't you, open AEGIS now.", url: "/settings" });
  revalidatePath("/", "layout");
}

/* ---------- Passkeys: the fingerprint or face reader of any phone or computer ---------- */

async function site() {
  const h = await headers(), host = h.get("host") ?? "";
  const origin = env.appUrl || `${/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host) ? "http" : "https"}://${host}`;
  return { origin, rpID: new URL(origin).hostname };
}

export async function passkeyStart(password: string) {
  const { user, session } = await requireCitizen();
  const wrong = await passwordOk(user, String(password));
  if (wrong) return { error: wrong };
  const { rpID } = await site(), have = await Passkey.find({ userId: user._id });
  if (have.length >= 5) return { error: "You already have five. Remove one in Security first." };
  const options = await generateRegistrationOptions({
    rpName: "AEGIS", rpID, userName: "AEGIS", userDisplayName: "AEGIS", attestationType: "none",
    excludeCredentials: have.map((k) => ({ id: k.credId })), authenticatorSelection: { userVerification: "required", residentKey: "preferred" },
  });
  await Session.updateOne({ _id: session._id }, { $set: { challenge: `${Date.now() + 5 * 60_000}.${options.challenge}` } });
  return { options };
}

export async function passkeyFinish(response: RegistrationResponseJSON): Promise<{ error?: string }> {
  const { user, session } = await requireCitizen();
  // Taken out first, so it can't be used twice.
  const was = await Session.findOneAndUpdate({ _id: session._id, challenge: { $ne: null } }, { $unset: { challenge: 1 } });
  const [until, challenge] = (was?.challenge ?? "").split(".");
  if (!challenge || Number(until) < Date.now()) return { error: "That took too long. Try again." };
  const { origin, rpID } = await site();
  try {
    const { verified, registrationInfo: info } = await verifyRegistrationResponse({ response, expectedChallenge: challenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true });
    if (!verified || !info) throw new Error();
    await Passkey.create({ userId: user._id, credId: info.credential.id, publicKey: Buffer.from(info.credential.publicKey).toString("base64url"), counter: info.credential.counter, device: session.device });
  } catch { return { error: "Your device didn't confirm it. Try again." }; }
  await keyAdded(user, "Added a fingerprint, face or PIN to answer with");
  return {};
}

/** The challenge is the question itself, so the answer fits this amount and account only. */
export async function answerStart(askId: string) {
  const { user } = await requireCitizen();
  const a = await openAsk(user, askId);
  if (!a) return { error: EXPIRED };
  const keys = await Passkey.find({ userId: user._id });
  return { options: await generateAuthenticationOptions({ rpID: (await site()).rpID, challenge: new Uint8Array(challengeOf(a)), userVerification: "required", allowCredentials: keys.map((k) => ({ id: k.credId, transports: ["internal", "hybrid"] as AuthenticatorTransport[] })) }) };
}

export async function answerFinish(askId: string, response: AuthenticationResponseJSON): Promise<{ error?: string }> {
  const { user } = await requireCitizen();
  if (!(await allow(`passkey:${user._id}`, 30, HOUR))) return { error: SLOW };
  const [a, key] = await Promise.all([openAsk(user, askId), Passkey.findOne({ userId: user._id, credId: String(response?.id ?? "") })]);
  if (!a) return { error: EXPIRED };
  if (!key) return { error: "This device isn't set up to answer." };
  const { origin, rpID } = await site();
  try {
    const { verified, authenticationInfo } = await verifyAuthenticationResponse({
      response, expectedChallenge: challengeOf(a).toString("base64url"), expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: true,
      credential: { id: key.credId, publicKey: new Uint8Array(Buffer.from(key.publicKey, "base64url")), counter: key.counter },
    });
    if (!verified) throw new Error();
    await Passkey.updateOne({ _id: key._id }, { $set: { counter: authenticationInfo.newCounter } });
  } catch { return { error: "Your device didn't confirm it. Try again." }; }
  const failed = await settle(user, a, "yes", "passkey", isFresh(user, key.get("createdAt")));
  if (failed) return { error: failed };
  revalidatePath("/home");
  return {};
}

export async function removePasskey(_: State, form: FormData): Promise<State> {
  const { user } = await requireCitizen();
  const { data, error } = parse(z.object({ id, password: z.string().max(200) }), form);
  if (error !== undefined) return { error };
  const wrong = await passwordOk(user, form);
  if (wrong) return { error: wrong };
  await Passkey.deleteOne({ _id: data.id, userId: user._id });
  await record({ user, subjectId: user._id, action: "key.removed", text: "Removed a fingerprint, face or PIN you answered with" });
  revalidatePath("/settings");
  return { ok: "Removed." };
}

export async function saveOwnerPush(sub: unknown): Promise<boolean> {
  const { user, session } = await requireCitizen();
  const ok = Subscription.safeParse(sub);
  if (!ok.success || session.borrowed || !(await allow(`push:${user._id}`, 20, HOUR))) return false;
  return savePush(user._id, undefined, ok.data);
}

/* ---------- A family member, who has a link and no account ---------- */

async function family(token: unknown) {
  const ip = await clientIp();
  if (ip && !(await allow(`family:${ip}`, 120, HOUR))) return null;
  return memberOf(String(token ?? ""));
}

export async function askThem(_: State, form: FormData): Promise<State> {
  const me = await family(form.get("token"));
  if (!me) return { error: WORDS.en.gone };
  const w = WORDS[me.member.lang];
  const { data, error } = parse(z.object({
    // Typed in Nepali digits, with commas, or left empty.
    amount: optional("Amount", 20).transform((v) => v.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966)).replace(/[^\d.]/g, "").replace(/\..*$/, "")).pipe(z.string().regex(/^\d{0,9}$/, "Check the amount.")),
    to: optional("Account", 40).transform((v) => v.replace(/[^\p{L}\p{M}\p{N} .+/-]/gu, "")),
  }), form);
  if (error !== undefined) return { error };
  if (!(await allow(`ask:${me.member._id}`, 20, 24 * HOUR)) || !(await allow(`asks:${me.user._id}`, 60, 24 * HOUR))) return { error: w.stop };
  await ask(me.user, me.member, { amount: Number(data.amount) || null, to: data.to });
  revalidatePath("/f/[token]", "page");
  return { ok: w.wait };
}

/** Puts the last answer away, so the next question can be asked. */
export async function askNew(_: State, form: FormData): Promise<State> {
  const me = await family(form.get("token"));
  if (!me) return { error: WORDS.en.gone };
  await Ask.deleteMany({ memberId: me.member._id });
  revalidatePath("/f/[token]", "page");
  return null;
}

export async function setLang(_: State, form: FormData): Promise<State> {
  const me = await family(form.get("token"));
  if (me) await Member.updateOne({ _id: me.member._id }, { $set: { lang: form.get("lang") === "ne" ? "ne" : "en" } });
  revalidatePath("/f/[token]", "page");
  return null;
}

export async function saveMemberPush(token: string, sub: unknown): Promise<boolean> {
  const me = await family(token), ok = Subscription.safeParse(sub);
  if (!me || !ok.success || !(await allow(`push:${me.member._id}`, 20, HOUR))) return false;
  return savePush(me.user._id, me.member._id, ok.data);
}
