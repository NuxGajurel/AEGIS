import { current, isId } from "@/lib/auth";
import { unsealFile } from "@/lib/crypto";
import { Doc } from "@/lib/models";

export async function GET(_: Request, ctx: RouteContext<"/api/documents/[id]/image">) {
  const { id } = await ctx.params;
  const me = await current();
  if (!me || me.user.role !== "citizen" || me.user.emailPending || !isId(id)) return new Response(null, { status: 404 });
  const doc = await Doc.findOne({ _id: id, userId: me.user._id }).select("+cipher +wrappedKey");
  if (!doc) return new Response(null, { status: 404 });
  const file = unsealFile(Buffer.from(doc.cipher), doc.wrappedKey, `doc:${doc._id}`);
  return new Response(new Uint8Array(file), { headers: { "Content-Type": "image/jpeg", "Cache-Control": "private, no-store" } });
}
