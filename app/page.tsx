import Link from "next/link";
import { PublicHeader } from "@/components/bits";
import { ScamCheck } from "@/components/scam-check";
import { CounterStory, FocusDemo, HoldToLock } from "@/components/landing";
import { current } from "@/lib/auth";
import { CHECKED_ON, CONTACTS } from "@/lib/contacts";

const NUMBERS = [CONTACTS.ntc[0], CONTACTS.ncell[0], CONTACTS.police[0], CONTACTS.police[1]];

export default async function Landing({ searchParams }: PageProps<"/">) {
  const me = await current().catch(() => null); // the front page must load even if the database is down
  const { deleted } = await searchParams;
  const home = me ? (me.user.role === "official" ? "/desk" : "/home") : undefined;
  return <>
    <PublicHeader signedIn={home} />
    <main id="main" className="flex-1 pt-3">
      {deleted && <p className="wrap pb-3 font-semibold">Your account and documents are deleted.</p>}
      <section className="lg:grid lg:grid-cols-2">
        <div className="wrap flex flex-col justify-center py-8 lg:mr-0 lg:max-w-[36rem] lg:py-14 lg:pr-14">
          <h1 className="sm:text-[3.5rem]!">Phone stolen? Lock the thief out.</h1>
          <p className="mt-4 max-w-md text-lg text-mute">Your SIM, bank codes and ID photos went with it. Press SOS from any borrowed phone, or have someone you trust press it.</p>
          <div className="mt-7 flex flex-wrap gap-2"><Link className="btn btn-alarm" href="/emergency">It&apos;s gone now</Link><Link className="btn btn-plain" href="#check">Check a message</Link><Link className="btn btn-text ml-2" href={home ?? "/join"}>Get ready</Link></div>
          <h2 className="mt-12 text-lg!">Or call straight away</h2>
          <ul className="ledger mt-2">{NUMBERS.map((c) => <li key={c.label}><a href={`tel:${c.number}`} className="flex min-h-13 items-center justify-between gap-4 pt-1 hover:bg-wash"><span className="leading-tight">{c.label}{!c.official && <span className="block text-sm text-mute">Not confirmed on their own site</span>}</span><span className="shrink-0 text-xl font-semibold text-stamp">{c.number}</span></a></li>)}</ul>
          <p className="hint">Numbers checked {CHECKED_ON}.</p>
        </div>
        <HoldToLock />
      </section>
      <section id="check" className="scroll-mt-4 border-t border-line"><div className="wrap py-12 sm:py-16"><h2 className="sm:text-[2.125rem]!">Is this message a scam?</h2><p className="mt-3 mb-7 max-w-xl text-mute">A counter can check who you are. It can&apos;t stop a fake message at ten at night. Paste one and see why it&apos;s fake.</p><ScamCheck report={me?.user.role === "citizen" ? "/report?category=fraud" : "/check#act"} /></div></section>
      <CounterStory />
      <FocusDemo />
      <section className="border-t border-line"><div className="wrap grid gap-8 py-12 sm:py-16 lg:grid-cols-[1fr_1.5fr] lg:gap-14">
        <h2 className="sm:text-[2.125rem]!">What it can&apos;t do yet</h2>
        <div className="max-w-xl"><p className="text-lg">Only your operator can block a SIM, and only your bank can freeze an account. None of them has joined, so their desks here are a demonstration. Always make the call too.</p>
          <p className="mt-6 flex flex-wrap gap-x-8 gap-y-1">{[["/guide", "How to use AEGIS"], ["/check", "Check a message or password"], ["/privacy", "What we store"], ["/join", "Create account"]].map(([h, t]) => <Link key={h} className="link flex min-h-11 items-center" href={h}>{t}</Link>)}</p></div>
      </div></section>
    </main>
    <footer className="border-t border-line"><p className="wrap py-6 text-mute">AEGIS is not a government service.</p></footer>
  </>;
}
