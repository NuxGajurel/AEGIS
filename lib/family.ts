import "server-only";
import { after } from "next/server";
import { emailOf, record } from "./auth";
import { closeAsk, memberLink, type How } from "./ask";
import { env } from "./env";
import { sendMail } from "./mail";
import { Ask, Member, type AskDoc, type MemberDoc, type UserDoc } from "./models";
import { notify } from "./push";
import { openSos } from "./sos";
import { Types } from "mongoose";
import { newToken, seal } from "./crypto";
import { WORDS } from "./words";

/** A family member asks. The owner's phone hears about it within a second or so. */
export async function ask(user: UserDoc, member: MemberDoc, q: { amount: number | null; to: string }) {
  await Ask.deleteMany({ memberId: member._id, answer: null }); // the newest question replaces the one before
  const _id = new Types.ObjectId();
  await Ask.create({ _id, userId: user._id, memberId: member._id, amount: q.amount, toEnc: q.to ? seal(q.to, `ask:${_id}:to`) : undefined, nonce: newToken(), at: new Date() });
  await record({ actor: "Your family", subjectId: user._id, action: "ask.sent", text: "Asked if a request for money was really from you" });
  const to = emailOf(user);
  after(() => Promise.all([
    notify({ userId: user._id, memberId: null }, { title: "Is it really you?", body: "Your family has a question. Open AEGIS to answer.", url: "/home" }),
    sendMail(to, "Did you ask for money?", `Someone in your family got a message asking for money in your name, and wants to know if it was really you.\n\n${env.appUrl ? `Answer here: ${env.appUrl}/home` : "Open AEGIS to answer."}\n\nIf it wasn't you, someone may be using your account.`),
  ]));
}

/** Records the answer and tells whoever needs to know. The caller has already checked the proof. */
export async function settle(user: UserDoc, a: AskDoc, answer: "yes" | "no", how?: How, fresh = false) {
  if (answer === "yes" && await openSos(user._id)) return "Your phone is reported stolen. Close that report first.";
  if (!(await closeAsk(a, answer, how, fresh))) return "That question was already answered or has expired.";
  await record({ actor: "You", subjectId: user._id, action: "ask.answered", text: answer === "no" ? "Said it wasn't you, and warned your family" : `Confirmed that you asked for money (${how})` });
  after(async () => {
    const family = await Member.find(answer === "no" ? { userId: user._id } : { _id: a.memberId });
    await Promise.all(family.map((p) => { const w = WORDS[p.lang]; return notify({ userId: user._id, memberId: p._id }, { title: answer === "no" ? w.pushNo : w.pushYes, body: w.pushOpen, url: memberLink(p) }); }));
  });
  return null;
}
