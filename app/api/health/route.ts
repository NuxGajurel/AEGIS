import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
export async function GET() {
  try {
    await (await db()).connection.db!.admin().ping();
    return Response.json({ ok: true });
  } catch {
    return Response.json({ ok: false }, { status: 503 });
  }
}
