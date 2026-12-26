import type { Metadata } from "next";
import { headers } from "next/headers";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { Page, PublicHeader } from "@/components/bits";
import { memberLink, memberName } from "@/lib/ask";
import { mac } from "@/lib/crypto";
import { db } from "@/lib/db";
import { DEMO_PEOPLE } from "@/lib/demo";
import { env } from "@/lib/env";
import { Member, User } from "@/lib/models";

export const metadata: Metadata = { title: "Try it on two phones" };

// Only for the fictional people, and only in demo mode: these links are private for everyone else.
export default async function Demo() {
  if (!env.demo) notFound();
  const h = await headers(), host = h.get("host") ?? "", local = /^(localhost|127\.0\.0\.1|\[::1\])(:|$)/.test(host);
  const base = env.appUrl || `${local ? "http" : "https"}://${host}`;
  await db();
  const asha = await User.findOne({ emailMac: mac("email", DEMO_PEOPLE[0].email) });
  const family = asha ? await Member.find({ userId: asha._id }).sort({ createdAt: 1 }).limit(3) : [];
  const code = (path: string) => QRCode.toString(base + path, { type: "svg", margin: 0 });
  const cards = await Promise.all([
    ...family.map(async (p) => ({ who: memberName(p), does: p.lang === "ne" ? "Reads Nepali. Watch it turn red too." : "Open this, type Rs 50,000 and ask.", path: memberLink(p), svg: await code(memberLink(p)) })),
    { who: "Asha", does: `Sign in and answer. Password: ${process.env.DEMO_PASSWORD ?? ""}`, path: "/sign-in", svg: await code("/sign-in") },
  ]);
  return <><PublicHeader /><Page title="Try it on two phones" intro="One phone is the family. The other is Asha. Everyone here is fictional.">
    {local && <p className="mb-8 max-w-xl border border-ink px-5 pt-4 pb-3">This copy runs on this computer only, so other phones can&apos;t open these codes yet. Tap a card to open it here.</p>}
    {!family.length && <p className="font-semibold">Run “npm run seed” first.</p>}
    <ul className="grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">{cards.map((c) => <li key={c.path}><a href={c.path} target="_blank" className="group block border-t-2 border-ink pt-4"><h2 className="group-hover:underline">{c.who}</h2><p className="mt-1 mb-4 min-h-12 leading-snug text-mute">{c.does}</p>
      <span role="img" aria-label={`Code that opens ${c.who}'s page`} className="block max-w-56 [&_svg]:block [&_svg]:w-full" dangerouslySetInnerHTML={{ __html: c.svg }} /></a></li>)}</ul></Page></>;
}
