import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { addMember, answerAsk, endWarning, removeMember, trustPhone } from "@/app/actions/family";
import { ActionForm, ShareLink } from "@/components/action-form";
import { PasskeySetup, PasskeyYes } from "@/components/answer";
import { Bell } from "@/components/bell";
import { Live } from "@/components/live";
import { Sheet } from "@/components/sheet";
import { answerKeys, askTo, memberLink, memberName, openAsks, rupees } from "@/lib/ask";
import { requireCitizen } from "@/lib/auth";
import { env } from "@/lib/env";
import { when } from "@/lib/labels";
import { Ask, Incident, Member, Phone } from "@/lib/models";

export const metadata: Metadata = { title: "Home" };

const Password = () => <label className="block"><span className="label">Your AEGIS password</span><input className="field" type="password" name="password" autoComplete="current-password" required maxLength={200} /></label>;

export default async function Home() {
  const { user, session } = await requireCitizen();
  const userId = user._id, inApp = /\bAegisApp\//.test((await headers()).get("user-agent") ?? "");
  const [members, asks, past, keys, open, phone] = await Promise.all([
    Member.find({ userId }).sort({ createdAt: 1 }), openAsks(userId), Ask.find({ userId, answer: { $ne: null } }).sort({ answeredAt: -1 }).limit(5), answerKeys(userId),
    Incident.findOne({ userId, status: { $ne: "closed" } }).sort({ createdAt: -1 }).select("ref steps"),
    inApp ? Phone.findOne({ userId, sessionId: session._id }).select("keyPub keyAt keyBio") : null,
  ]);
  const who = (id: unknown) => { const p = members.find((x) => x._id.equals(id as never)); return p ? memberName(p) : "Someone"; };
  const here = inApp ? Boolean(phone?.keyAt) : keys.passkeys.length > 0;

  return (
    <main id="main" className="wrap flex-1 pt-6 pb-32 sm:pt-10 md:pb-20">
      <Live every={3000} />
      {asks.map((a) => <section key={String(a._id)} className="step-in mb-8 bg-ink p-5 text-white sm:p-8">
        <p className="text-white/80">{who(a.memberId)} asks, {when(a.at)}</p>
        <h2 className="mt-2 text-[2.25rem]! leading-[1.05]! sm:text-6xl!">Did you ask for {a.amount ? rupees(a.amount) : "money"}?</h2>
        {a.toEnc && <p className="mt-3 text-xl">To <strong>{askTo(a)}</strong></p>}
        <div className="mt-6 grid gap-6 bg-white p-5 text-ink sm:grid-cols-2">
          <div><p className="mb-3 text-mute">One tap warns your whole family.</p><ActionForm action={answerAsk} submit="No, it wasn’t me" look="btn-alarm"><input type="hidden" name="id" value={String(a._id)} /><input type="hidden" name="answer" value="no" /></ActionForm></div>
          <div>{keys.any ? <><p className="mb-3 text-mute">{here ? "Needs your fingerprint." : "Answer yes on the device you set up."}</p>{inApp ? here && <a className="btn btn-plain" href="aegis://answer">Yes, it was me</a> : here && <PasskeyYes askId={String(a._id)} />}</>
            : <ActionForm action={answerAsk} submit="Yes, it was me" look="btn-plain" className="space-y-3"><input type="hidden" name="id" value={String(a._id)} /><input type="hidden" name="answer" value="yes" /><Password /></ActionForm>}</div></div></section>)}

      {user.warnAt && <section className="mb-8 border-2 border-alarm p-5"><h2>Your family has been warned</h2><p className="mt-2 max-w-xl">Someone used your name to ask for money, {when(user.warnAt)}. Take your account back, then end the warning.</p>
        <div className="mt-4 flex flex-wrap gap-2"><Link className="btn btn-alarm" href="/report?category=account_access">Take my account back</Link><Sheet label="End the warning" title="End the warning?"><p className="mb-5 text-mute">Do this once nobody else can use your account.</p><ActionForm action={endWarning} submit="End it" closes><Password /></ActionForm></Sheet></div></section>}
      {open && <Link href={`/incidents/${open.ref}`} className="mb-8 flex items-center justify-between gap-4 border border-ink px-5 pt-4 pb-3 hover:bg-wash"><span className="text-lg leading-tight font-semibold">Continue your report<span className="block text-base font-normal text-mute">{open.steps.filter((s) => s.doneAt).length} of {open.steps.length} steps done</span></span><span aria-hidden className="text-2xl">→</span></Link>}

      <h1 className="max-w-2xl">{members.length ? "Your family can ask if it’s really you." : "Who would send you money?"}</h1>
      <p className="mt-3 max-w-xl text-lg text-mute">{members.length ? "If your account is hacked, they check here before they pay." : "A thief in your account will message them. Give each one a private link to check it’s you."}</p>

      <div className="mt-8 grid gap-10 lg:grid-cols-2 lg:gap-14">
        <section><h2 className="sr-only">Your family</h2>
          {members.length > 0 && <ul className="ledger">{members.map((p) => <li key={String(p._id)} className="flex min-h-16 items-center justify-between gap-4"><span className="pt-1 leading-tight"><span className="text-lg font-semibold">{memberName(p)}</span><span className="block text-mute">{p.seenAt ? "Ready to ask" : "Hasn’t opened the link yet"}</span></span>
            <Sheet label={p.seenAt ? "Link" : "Send link"} look={`btn ${p.seenAt ? "btn-plain" : ""}`} title={`${memberName(p)}’s link`}><p className="text-mute">Only for them. It lets them ask you. It shows nothing else about you.</p><ShareLink path={memberLink(p)} /><div className="mt-4"><ActionForm action={removeMember} submit="Remove" look="btn-text" confirm="Their link will stop working."><input type="hidden" name="id" value={String(p._id)} /></ActionForm></div></Sheet></li>)}</ul>}
          <div className="mt-5"><Sheet label={members.length ? "Add someone" : "Add the first person"} look={`btn ${members.length ? "btn-plain" : ""}`} title="Who should be able to ask?">
            <ActionForm action={addMember} submit="Make their link" clear>
              <label className="block"><span className="label">Their name</span><input className="field" name="name" required maxLength={40} placeholder="Sita (sister)" /></label>
              <fieldset><legend className="label">They read</legend><div className="flex gap-2"><label className="chip"><input type="radio" name="lang" value="ne" defaultChecked className="sr-only" />नेपाली</label><label className="chip"><input type="radio" name="lang" value="en" className="sr-only" />English</label></div></fieldset>
            </ActionForm></Sheet></div></section>

        <section className="space-y-8">
          <div className={`p-5 ${here ? "border border-ink" : "bg-ink text-white"}`}><h2>{here ? "Only you can say yes" : inApp && phone?.keyPub ? "One last step" : "Make sure only you can say yes"}</h2>
            <p className={`mt-2 ${here ? "text-mute" : "text-white/85"}`}>{here ? (inApp && phone?.keyBio ? "It needs your fingerprint on this phone. A stolen password can’t do it." : "It needs your fingerprint, face or PIN on this device. A stolen password can’t do it.") : inApp && phone?.keyPub ? "Type your password once, so nobody else can add their fingerprint." : keys.any ? "Another device is set up. You can add this one too." : "Right now your password is enough, and passwords get stolen. Use your fingerprint instead."}</p>
            {!here && <div className="mt-4">{inApp ? phone?.keyPub ? <div className="bg-white p-5 text-ink"><ActionForm action={trustPhone} submit="Use my fingerprint"><Password /></ActionForm></div> : <a href="aegis://protect" className="btn btn-plain">Set up this phone</a> : <Sheet label="Set up my fingerprint" title="Answer with your fingerprint"><p className="mb-5 text-mute">Your device checks your fingerprint or face. We never see it.</p><PasskeySetup /></Sheet>}</div>}</div>
          {env.vapid && !inApp && !session.borrowed && <Bell vapid={env.vapid.publicKey} words={{ ask: "Notify me when they ask", on: "You’ll be notified here when they ask.", no: "This browser can’t show notifications here. Keep this page open, or watch your email." }} />}
          {past.length > 0 && <div><h2>Lately</h2><ul className="rows mt-2">{past.map((a) => <li key={String(a._id)} className="flex justify-between gap-4 py-2.5"><span>{who(a.memberId)}{a.amount ? `, ${rupees(a.amount)}` : ""}<span className="hint mt-0">{when(a.answeredAt)}</span></span><span className={`font-semibold ${a.answer === "no" ? "text-alarm" : ""}`}>{a.answer === "no" ? "Not me" : "It was me"}</span></li>)}</ul></div>}
        </section>
      </div>
      <div className="mt-12 flex flex-wrap gap-x-8 gap-y-1 border-t border-line pt-4">
        <Link className="link flex min-h-11 items-center" href="/check">Is this message a scam?</Link>
        <Link className="link flex min-h-11 items-center" href="/ready">Get ready for a stolen phone</Link>
        <Link className="link flex min-h-11 items-center md:hidden" href="/settings">Security</Link>
        <Link className="link flex min-h-11 items-center" href="/guide">How it works</Link>
        <Link className="link flex min-h-11 items-center" href="/alerts">Alerts</Link>
      </div>
    </main>
  );
}
