import { z } from "zod";
import { allow } from "@/lib/auth";
import { askTo, isFresh, memberName, openAsks, signedBy } from "@/lib/ask";
import { settle } from "@/lib/family";
import { Member, User } from "@/lib/models";
import { phoneOf } from "@/lib/phone";

const Body = z.object({ id: z.string().regex(/^[a-f0-9]{24}$/), answer: z.enum(["yes", "no"]), signature: z.string().max(200).optional() }).optional();

/** The app shows the open question, then sends the answer. A yes counts only if this phone's own key signed it. */
export async function POST(request: Request) {
  const phone = await phoneOf(request.headers.get("authorization"));
  if (!phone) return Response.json({ error: "Not linked" }, { status: 401 });
  if (!(await allow(`phone-ask:${phone._id}`, 300, 3_600_000))) return Response.json({ error: "Too many requests" }, { status: 429 });
  const raw = await request.json().catch(() => null), body = Body.safeParse(raw?.answer ? raw : undefined);
  if (!body.success) return Response.json({ error: "Bad request" }, { status: 400 });
  const user = await User.findOne({ _id: phone.userId, disabled: false });
  if (!user) return Response.json({ error: "Not linked" }, { status: 401 });
  const asks = await openAsks(user._id);

  if (body.data) {
    const { id, answer, signature } = body.data, a = asks.find((x) => String(x._id) === id);
    if (!a) return Response.json({ error: "That question was already answered or has expired." }, { status: 410 });
    if (answer === "yes" && !(phone.keyAt && phone.keyPub && signature && signedBy(phone.keyPub, a, signature))) return Response.json({ error: "Not confirmed" }, { status: 403 });
    const failed = await settle(user, a, answer, answer === "yes" ? (phone.keyBio ? "fingerprint" : "pin") : undefined, answer === "yes" && isFresh(user, phone.keyAt!));
    return failed ? Response.json({ error: failed }, { status: 409 }) : Response.json({ ok: true });
  }
  const a = asks[0], member = a && await Member.findById(a.memberId);
  if (!a || !member) return Response.json({ ask: null });
  return Response.json({ ask: { id: String(a._id), nonce: a.nonce, from: memberName(member), amount: a.amount ?? 0, to: askTo(a), at: a.at.getTime(), ready: Boolean(phone.keyAt) } });
}
