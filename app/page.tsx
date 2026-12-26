import Link from "next/link";
import { AskStory } from "@/components/ask-story";
import { PublicHeader } from "@/components/bits";
import { ScamCheck } from "@/components/scam-check";
import { current } from "@/lib/auth";
import { env } from "@/lib/env";

const HOW = [
  ["Ask", "Tap one button on your private link. No account, no app."],
  ["They answer", "Their own phone asks them. Yes needs their fingerprint, so a hacked account can't say it."],
  ["Everyone knows", "One no warns the whole family, before the thief writes to the next person."],
];
const WHY = [
  ["“I'd just call.”", "Do. But they may be asleep or at work in another country, the thief may have sent you a new number, and a voice can be copied from one video."],
  ["“We have a family password.”", "Whoever reads your old messages can read that too. A fingerprint isn't in the chat."],
  ["“An office can check.”", "Not at ten at night, and not before the money is sent."],
];

export default async function Landing({ searchParams }: PageProps<"/">) {
  const me = await current().catch(() => null); // the front page must load even if the database is down
  const { deleted } = await searchParams;
  const home = me ? (me.user.role === "official" ? "/desk" : "/home") : undefined;
  return <>
    <PublicHeader signedIn={home} />
    <main id="main" className="flex-1">
      {deleted && <p className="wrap pt-3 font-semibold">Your account and documents are deleted.</p>}
      <section className="mx-auto max-w-6xl lg:grid lg:min-h-[calc(100dvh-6rem)] lg:grid-cols-[1fr_1.2fr]">
        <div className="wrap flex flex-col justify-center pt-8 pb-2 lg:py-14">
          <h1 className="text-[3.25rem]! leading-[0.98]! sm:text-[5.25rem]!">Is it really them?</h1>
          <p className="mt-5 max-w-md text-xl text-mute">A message from family asks for money. Ask them in AEGIS. They answer with their fingerprint.</p>
          <div className="mt-7 flex flex-wrap gap-2"><Link className="btn" href={home ?? "/join"}>{home ? "Open AEGIS" : "Protect my family"}</Link>{env.demo && <Link className="btn btn-plain" href="/demo">Try it on two phones</Link>}</div>
        </div>
        <AskStory />
      </section>
      <section className="border-t border-line"><div className="wrap grid gap-8 py-12 sm:grid-cols-3 sm:py-16">{HOW.map(([t, d]) => <div key={t} className="border-t-2 border-ink pt-4"><h2>{t}</h2><p className="mt-2 text-mute">{d}</p></div>)}</div></section>
      <section className="bg-ink text-white"><div className="wrap grid gap-8 py-12 sm:py-16 lg:grid-cols-[1fr_1.6fr] lg:gap-14"><h2 className="sm:text-[2.5rem]!">Why not just…</h2>
        <dl className="space-y-6">{WHY.map(([t, d]) => <div key={t}><dt className="text-xl font-semibold">{t}</dt><dd className="mt-1 max-w-xl text-white/80">{d}</dd></div>)}</dl></div></section>
      <section id="check" className="scroll-mt-4"><div className="wrap py-12 sm:py-16"><h2 className="sm:text-[2.125rem]!">Not from family? Check the message</h2><p className="mt-3 mb-7 max-w-xl text-mute">Fake banks, parcels and job offers, in English and Nepali.</p><ScamCheck report={me?.user.role === "citizen" ? "/report?category=fraud" : "/check#act"} /></div></section>
      <section className="border-t border-line"><div className="wrap grid gap-8 py-12 sm:py-16 lg:grid-cols-2 lg:gap-14">
        <div><h2>Phone stolen?</h2><p className="mt-2 mb-5 max-w-md text-mute">Press SOS from any phone. It signs the thief out, and nobody can answer for you while it&apos;s on.</p><Link className="btn btn-alarm" href="/emergency">SOS</Link></div>
        <div><h2>What it can&apos;t do</h2><p className="mt-2 max-w-md text-mute">It can&apos;t get money back, and it can&apos;t help if someone is forced to say yes. If there&apos;s no answer, wait and call the number you&apos;ve always used.</p></div>
      </div></section>
    </main>
    <footer className="border-t border-line"><div className="wrap flex flex-wrap items-center gap-x-8 py-4"><p className="mr-auto text-mute">AEGIS is not a government service.</p>{[["/guide", "How it works"], ["/check", "Check a message"], ["/privacy", "What we store"]].map(([h, t]) => <Link key={h} className="link flex min-h-11 items-center" href={h}>{t}</Link>)}</div></footer>
  </>;
}
