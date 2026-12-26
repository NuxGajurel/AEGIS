"use server";
import { randomInt } from "node:crypto";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { revalidatePath } from "next/cache";
import { Types } from "mongoose";
import QRCode from "qrcode";
import { z } from "zod";
import { allow, clientIp, createSession, current, emailOf, endSession, record } from "@/lib/auth";
import { checkPassword, cleanCode, hashPassword, mac, newCode, seal, unseal } from "@/lib/crypto";
import { db } from "@/lib/db";
import { isDemo } from "@/lib/demo";
import { env } from "@/lib/env";
import { checkbox, optional, parse, text, type State } from "@/lib/form";
import { isLeaked } from "@/lib/leaked";
import { sendMail } from "@/lib/mail";
import { Ask, Counter, Doc, Event, Incident, Member, Passkey, Phone, Push, Session, Share, User, type UserDoc } from "@/lib/models";
import { checkTotp, newTotpSecret } from "@/lib/totp";

const HOUR = 3_600_000;
const SLOW = "Too many attempts. Wait 15 minutes, then try again.";
const email = z.string({ error: "Enter your email." }).trim().toLowerCase().pipe(z.email("Enter a full email address, like name@example.com."));
const password = z.string({ error: "Enter a password." }).min(12, "Use at least 12 characters. Three or four unrelated words work well.").max(200, "That password is too long.");
const COMMON = /^(password|qwerty|nepal|kathmandu|letmein|admin|welcome|iloveyou|aegis|[\d\s]+$|(.)\2+$)[\d\W]*$/i;

const LEAKED = { error: "That password is in a list of leaked passwords that thieves try first. Choose another, and change it anywhere else you use it." };

function freshCodes(userId: unknown) {
  const codes = Array.from({ length: 8 }, () => newCode(10));
  return {
    shown: codes.map((c) => `${c.slice(0, 5)}-${c.slice(5)}`),
    stored: codes.map((c) => mac(`rescue:${userId}`, c)),
  };
}

/** Uses up a rescue code. Atomic, so one code can't be spent twice at once. */
async function spendRescue(user: UserDoc, code: string) {
  const hash = mac(`rescue:${user._id}`, cleanCode(code));
  return (await User.updateOne({ _id: user._id, rescueCodes: hash }, { $pull: { rescueCodes: hash } })).modifiedCount === 1;
}

async function mailCode(user: UserDoc, to: string) {
  const code = String(randomInt(1_000_000)).padStart(6, "0");
  await User.updateOne({ _id: user._id }, { $set: { emailCodeMac: mac(`email-code:${user._id}`, code), emailCodeUntil: new Date(Date.now() + 15 * 60_000) } });
  return sendMail(to, `${code} is your AEGIS code`, `Your code is ${code}. It works for 15 minutes.\n\nIf you didn't create an AEGIS account, ignore this email. Never read this code to anyone, including us.`);
}

async function gate(kind: string, account: string) {
  const ip = await clientIp();
  const checks = [allow(`${kind}:acct:${account}`, 40, HOUR)];
  if (ip) checks.push(allow(`${kind}:ip:${ip}`, 40, HOUR / 4), allow(`${kind}:pair:${ip}:${account}`, 8, HOUR / 4));
  return (await Promise.all(checks)).every(Boolean);
}

export async function register(_: State, form: FormData): Promise<State> {
  const { data, error } = parse(z.object({ name: text("Your name", 80), email, password }), form);
  if (error !== undefined) return { error };
  if (COMMON.test(data.password)) return { error: "That password is easy to guess. Use three or four unrelated words." };
  const ip = await clientIp();
  if (ip && !(await allow(`register:${ip}`, 10, HOUR))) return { error: "Too many new accounts from this network. Try again in an hour." };
  if (await isLeaked(data.password)) return LEAKED;
  await db();
  const _id = new Types.ObjectId();
  const codes = freshCodes(_id);
  const emailMac = mac("email", data.email);
  const passwordHash = await hashPassword(data.password);
  const emailPending = Boolean(env.smtpUrl);
  if (emailPending) {
    // Someone else may have typed this address and never confirmed it. The real owner can start over.
    const stale = await User.findOneAndDelete({ emailMac, emailPending: true });
    if (stale) await Session.deleteMany({ userId: stale._id });
  }
  let user: UserDoc;
  try {
    user = await User.create({
      _id, emailMac, emailPending, passwordHash, rescueCodes: codes.stored,
      emailEnc: seal(data.email, `user:${_id}:email`), nameEnc: seal(data.name, `user:${_id}:name`),
    });
  } catch (e) {
    if ((e as { code?: number }).code === 11000) return { error: "We couldn't create an account with that email. If you already have one, sign in instead." };
    throw e;
  }
  await createSession(user, false);
  if (emailPending) await mailCode(user, data.email);
  await record({ user, subjectId: _id, action: "account.created", text: "Created this account" });
  return { ok: "Your account is ready.", codes: codes.shown };
}

export async function verifyEmail(_: State, form: FormData): Promise<State> {
  const me = await current();
  if (!me) redirect("/sign-in");
  if (!(await allow(`verify:${me.user._id}`, 8, HOUR / 4))) return { error: SLOW };
  const code = String(form.get("code") ?? "").replace(/\s/g, "").slice(0, 10);
  const r = await User.updateOne({ _id: me.user._id, emailPending: true, emailCodeMac: mac(`email-code:${me.user._id}`, code), emailCodeUntil: { $gt: new Date() } }, { $set: { emailPending: false }, $unset: { emailCodeMac: 1, emailCodeUntil: 1 } });
  if (!r.modifiedCount) return { error: "That code is wrong or expired. Check it, or send a new one." };
  await record({ user: me.user, subjectId: me.user._id, action: "email.confirmed", text: "Confirmed the email address" });
  redirect("/home");
}

export async function resendCode(): Promise<State> {
  const me = await current();
  if (!me) redirect("/sign-in");
  if (!me.user.emailPending) redirect("/home");
  if (!(await allow(`resend:${me.user._id}`, 5, HOUR))) return { error: "Too many codes sent. Try again in an hour." };
  return (await mailCode(me.user, emailOf(me.user))) ? { ok: "New code sent." } : { error: "The email couldn't be sent. Try again in a few minutes." };
}

export async function signIn(_: State, form: FormData): Promise<State> {
  const { data, error } = parse(z.object({ email, password: z.string().min(1, "Enter your password.").max(200), code: optional("Code", 20), borrowed: checkbox, next: optional("Next", 20) }), form);
  if (error !== undefined) return { error };
  const account = mac("email", data.email);
  if (!isDemo(data.email) && !(await gate("signin", account))) return { error: SLOW };
  await db();
  const user = await User.findOne({ emailMac: account });
  const good = await checkPassword(data.password, user?.passwordHash);
  if (!user || !good || user.disabled) return { error: "That email and password don't match. Check both and try again." };
  if (user.totpEnc) {
    if (!data.code) return { ask: "code" };
    const step = checkTotp(unseal(user.totpEnc, `user:${user._id}:totp`), data.code.replace(/\s/g, ""), user.totpLastStep);
    const fresh = step !== null && (await User.updateOne({ _id: user._id, totpLastStep: { $lt: step } }, { $set: { totpLastStep: step } })).modifiedCount === 1;
    if (!fresh && !(await spendRescue(user, data.code))) return { ask: "code", error: "That code didn't work. Wait for a new one, or use a rescue code." };
  }
  await createSession(user, data.borrowed);
  await record({ user, subjectId: user._id, action: "signin", text: data.borrowed ? "Signed in on a borrowed device" : "Signed in" });
  // Tells the owner if a thief gets in. Sent after the reply, so it never slows sign-in.
  after(() => sendMail(data.email, "New sign-in to AEGIS", "Someone just signed in to your AEGIS account. If it was you, ignore this.\n\nIf not, reset your password with a rescue code. That signs out every device."));
  redirect(user.role === "official" ? "/desk" : data.next === "emergency" ? "/emergency" : "/home");
}

export async function signOut() {
  await endSession();
  redirect("/");
}

export async function resetPassword(_: State, form: FormData): Promise<State> {
  const { data, error } = parse(z.object({ email, code: text("Rescue code", 20), password }), form);
  if (error !== undefined) return { error };
  if (COMMON.test(data.password)) return { error: "That password is easy to guess. Use three or four unrelated words." };
  if (isDemo(data.email)) return { error: "The demo accounts can't be changed." };
  const account = mac("email", data.email);
  if (!(await gate("reset", account))) return { error: SLOW };
  if (await isLeaked(data.password)) return LEAKED;
  await db();
  const passwordHash = await hashPassword(data.password);
  const user = await User.findOne({ emailMac: account });
  if (!user || user.disabled || !(await spendRescue(user, data.code))) return { error: "That email and rescue code don't match. Each code works once." };
  await User.updateOne({ _id: user._id }, { $set: { passwordHash } });
  await Session.deleteMany({ userId: user._id });
  await record({ user, subjectId: user._id, action: "password.reset", text: "Reset the password with a rescue code and signed out every device" });
  redirect("/sign-in?reset=1");
}

/** Asks for the password again before anything that could lock the owner out. */
async function confirmed(form: FormData) {
  const me = await current();
  if (!me) redirect("/sign-in");
  if (isDemo(emailOf(me.user))) return { error: "The demo accounts can't be changed. Create your own to try this." };
  if (!(await allow(`confirm:${me.user._id}`, 10, HOUR / 4))) return { error: SLOW };
  if (!(await checkPassword(String(form.get("password") ?? "").slice(0, 200), me.user.passwordHash))) return { error: "That password isn't right." };
  return { me };
}

export async function renewRescueCodes(_: State, form: FormData): Promise<State> {
  const { me, error } = await confirmed(form);
  if (!me) return { error };
  const codes = freshCodes(me.user._id);
  await User.updateOne({ _id: me.user._id }, { $set: { rescueCodes: codes.stored } });
  await record({ user: me.user, subjectId: me.user._id, action: "rescue.renewed", text: "Made new rescue codes" });
  return { ok: "Your old codes no longer work.", codes: codes.shown };
}

export async function startTwoStep(_: State, form: FormData): Promise<State> {
  const { me, error } = await confirmed(form);
  if (!me) return { error };
  const secret = newTotpSecret();
  await User.updateOne({ _id: me.user._id }, { $set: { totpPendingEnc: seal(secret, `user:${me.user._id}:totp`) } });
  const uri = `otpauth://totp/AEGIS:${encodeURIComponent(emailOf(me.user))}?secret=${secret}&issuer=AEGIS`;
  return { secret, qr: await QRCode.toDataURL(uri, { margin: 1, width: 220 }) };
}

export async function finishTwoStep(_: State, form: FormData): Promise<State> {
  const me = await current();
  if (!me) redirect("/sign-in");
  if (!(await allow(`totp:${me.user._id}`, 10, HOUR / 4))) return { error: SLOW };
  const pending = me.user.totpPendingEnc;
  const step = pending ? checkTotp(unseal(pending, `user:${me.user._id}:totp`), String(form.get("code") ?? "").replace(/\s/g, "")) : null;
  if (step === null) return { error: "That code didn't match. Check your phone's clock is set automatically, then use the newest code." };
  await User.updateOne({ _id: me.user._id }, { $set: { totpEnc: pending, totpLastStep: step }, $unset: { totpPendingEnc: 1 } });
  await Session.deleteMany({ userId: me.user._id, _id: { $ne: me.session._id } });
  await record({ user: me.user, subjectId: me.user._id, action: "twostep.on", text: "Turned on two-step sign-in" });
  revalidatePath("/", "layout");
  return { ok: "Two-step sign-in is on. Your rescue codes also work here if you lose the phone." };
}

export async function deleteAccount(_: State, form: FormData): Promise<State> {
  const { me, error } = await confirmed(form);
  if (!me) return { error };
  if (me.user.role !== "citizen") return { error: "Official accounts are closed by an administrator." };
  const userId = me.user._id;
  // Access goes first, so a failure part-way never leaves data reachable.
  await Session.deleteMany({ userId });
  await Promise.all([Share.deleteMany({ userId }), Counter.deleteMany({ userId }), Doc.deleteMany({ userId }), Incident.deleteMany({ userId }), Phone.deleteMany({ userId }), Member.deleteMany({ userId }), Ask.deleteMany({ userId }), Passkey.deleteMany({ userId }), Push.deleteMany({ userId }),
    // What officials did stays on the log; the citizen's own trail goes with them.
    Event.deleteMany({ subjectId: userId, official: false })]);
  await User.deleteOne({ _id: userId });
  await endSession();
  redirect("/?deleted=1");
}
