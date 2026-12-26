import type { Metadata } from "next";
import Link from "next/link";
import { PublicHeader } from "@/components/bits";
import { TryKit, TrySos } from "@/components/guide";
import { CounterDemo } from "@/components/landing";
import { PhotoGuide } from "@/components/photo-guide";
import { current } from "@/lib/auth";

export const metadata: Metadata = { title: "How to use AEGIS", description: "Get ready in ten minutes, press SOS once, and see what each person who receives it does." };

const Chapter = ({ id, title, children, demo }: { id: string; title: string; children: React.ReactNode; demo?: React.ReactNode }) => (
  <section id={id} className="scroll-mt-4 border-t-2 border-ink pt-6 pb-14 sm:pb-20"><h2 className="sm:text-[2.125rem]!">{title}</h2><div className="mt-3 max-w-2xl space-y-3">{children}</div>{demo && <div className="mt-7">{demo}</div>}</section>
);

export default async function Guide() {
  const me = await current().catch(() => null);
  const home = me ? (me.user.role === "official" ? "/desk" : "/home") : undefined;
  return <><PublicHeader signedIn={home} />
    <main id="main" className="wrap flex-1 pt-8 pb-16 sm:pt-12"><article className="lg:grid lg:grid-cols-[14rem_1fr] lg:gap-x-14">
      <header className="pb-10 lg:col-start-2"><h1>What to do before, during and after your phone is stolen</h1>
        <p className="mt-5 text-lg text-mute">Try each part here first. Nothing on this page is saved or sent.</p></header>
        <nav aria-label="On this page" className="mt-6 flex flex-wrap gap-x-6 lg:sticky lg:top-6 lg:col-start-1 lg:row-span-2 lg:row-start-1 lg:mt-2 lg:block lg:self-start">{[["ready", "Get ready"], ["photo", "Photograph your ID"], ["sos", "Press SOS"], ["counter", "At the counter"], ["money", "Fake messages"], ["back", "Get back in"]].map(([id, t]) => <a key={id} href={`#${id}`} className="link flex min-h-11 items-center">{t}</a>)}</nav><div className="lg:col-start-2">

      <Chapter id="ready" title="Get ready while you still have your phone" demo={<TryKit />}>
        <p>After a theft you&apos;re asked for things that were on the phone. Your home page lays them out in front of you. Tap an empty place to fill it.</p>
        <p>Then choose a trusted person. They get a private link that can press SOS for you, because you won&apos;t have a phone to press it on.</p>
      </Chapter>
      <Chapter id="photo" title="Photograph your ID so it can be read" demo={<PhotoGuide />}>
        <p>Open <strong>Documents</strong> and add a photo. The camera frame turns green when the writing is clear. A blurred copy is no use at a counter, so AEGIS tells you before you go.</p>
      </Chapter>
      <Chapter id="sos" title="Press one button" demo={<TrySos />}>
        <p>Borrow any phone, sign in and hold SOS. Or call your trusted person and ask them to hold it.</p>
        <p>AEGIS signs the thief out and ends every document you shared. If you agreed beforehand, it also sends each of the four below its own slip, with only what they need.</p>
      </Chapter>
      <section className="max-w-2xl pb-14 sm:pb-20"><h3 className="text-xl!">What SOS can&apos;t do</h3>
        <p className="mt-2">It can&apos;t block a SIM or freeze an account by itself. Only your operator and bank can, and none of them is connected yet, so the desks here are a demonstration. AEGIS always shows you the number to call. Call it.</p></section>
      <Chapter id="counter" title="Go to the counter prepared" demo={<CounterDemo />}>
        <p>Offices check you in person, and they should. Bring the original. You read out a code, the official compares you, the paper and your photo, and that photo gets a stamp.</p>
      </Chapter>
      <Chapter id="money" title="When a message asks for money">
        <p>Paste it into <Link className="link" href="/check">Check</Link>. You see at once what is wrong with it. On Android, install AEGIS from the browser menu and it also appears when you tap <strong>Share</strong> in another app.</p>
        <p>Your trusted person can also press <strong>Ask</strong> on their link. The question appears in your account, and saying yes needs your password, so a thief in your chat can&apos;t answer for you.</p>
      </Chapter>
      <Chapter id="back" title="Get back in without your phone">
        <p>Your password works on any device. Tick <strong>This isn&apos;t my device</strong> and it signs out after an hour.</p>
        <p>Forgot the password? Use a rescue code from your paper. We never send codes by SMS, because the thief has your SIM.</p>
        <p>When it&apos;s over, open the report and choose <strong>It&apos;s over</strong>. The desks see it as closed.</p>
        <p className="flex flex-wrap gap-2 pt-4"><Link className="btn" href={home ?? "/join"}>{home ? "Open my account" : "Create account"}</Link><Link className="btn btn-plain" href="/emergency">My phone is gone now</Link></p>
      </Chapter>
    </div></article></main></>;
}
