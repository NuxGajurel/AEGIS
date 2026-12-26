import { current, isId } from "@/lib/auth";
import { unsealFile } from "@/lib/crypto";
import { env } from "@/lib/env";
import { stampCopy } from "@/lib/images";
import { Counter, Doc } from "@/lib/models";

/** Only the official who entered the citizen's code, only until the visit ends. */
export async function GET(_: Request, ctx: RouteContext<"/api/counter/[id]/image">) {
  const { id } = await ctx.params;
  const me = await current();
  const none = () => new Response(null, { status: 404 });
  if (!me || me.user.role !== "official" || me.user.department !== "documents" || !isId(id)) return none();
  if (!me.user.totpEnc && !env.demo) return none();
  const visit = await Counter.findOne({ _id: id, officialId: me.user._id, outcome: null, viewUntil: { $gt: new Date() } });
  if (!visit) return none();
  const doc = await Doc.findOne({ _id: visit.documentId, userId: visit.userId }).select("+cipher +wrappedKey");
  if (!doc) return none();
  const file = await stampCopy(unsealFile(Buffer.from(doc.cipher), doc.wrappedKey, `doc:${doc._id}`), ["Counter check only"]);
  return new Response(new Uint8Array(file), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-store" } });
}
