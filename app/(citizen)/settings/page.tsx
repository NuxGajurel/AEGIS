import type { Metadata } from "next";
import Link from "next/link";
import { deleteAccount, renewRescueCodes, signOut } from "@/app/actions/auth";
import { endOtherSessions, removePhone } from "@/app/actions/citizen";
import { removePasskey } from "@/app/actions/family";
import { ActionForm } from "@/components/action-form";
import { PasskeySetup } from "@/components/answer";
import { Page } from "@/components/bits";
import { Sheet } from "@/components/sheet";
import { TwoStep } from "@/components/two-step";
import { requireCitizen } from "@/lib/auth";
import { when } from "@/lib/labels";
import { phoneName } from "@/lib/phone";
import { Event, Passkey, Phone, Session } from "@/lib/models";

export const metadata: Metadata = { title: "Security" };

const Password = () => <label className="block"><span className="label">Your password</span><input className="field" name="password" type="password" autoComplete="current-password" required /></label>;

export default async function Settings() {
  const { user, session } = await requireCitizen();
  const [sessions, events, phones, passkeys] = await Promise.all([
    Session.find({ userId: user._id, expiresAt: { $gt: new Date() } }).sort({ lastSeen: -1 }),
    Event.find({ subjectId: user._id }).sort({ at: -1 }).limit(200),
    Phone.find({ userId: user._id }).sort({ createdAt: 1 }),
    Passkey.find({ userId: user._id }).sort({ createdAt: 1 }),
  ]);
  return (
    <Page title="Security">
      <div className="max-w-2xl space-y-12">
        <section><h2>Signed in on</h2>
          <ul className="rows my-4">{sessions.map((s) => { const here = s._id.equals(session._id); return <li key={String(s._id)} className="flex min-h-16 items-center justify-between gap-4 py-2"><span className="leading-snug"><span className="font-semibold">{s.device}</span><span className="hint mt-0">{here ? "This device" : `Last used ${when(s.lastSeen)}`}{s.borrowed && ", borrowed"}</span></span>
            {!here && <ActionForm action={endOtherSessions} submit="Sign out" look="btn-plain"><input type="hidden" name="id" value={String(s._id)} /></ActionForm>}</li>; })}</ul>
          <form action={signOut} className="mb-2"><button className="btn btn-plain">Sign out here</button></form>
          {sessions.length > 1 && <ActionForm action={endOtherSessions} submit="Sign out every other device" look="btn-plain" />}</section>
        <section id="answer" className="scroll-mt-6"><h2>Who can say “yes, it was me”</h2><p className="mt-2">Only the devices here, with your fingerprint, face or PIN. Without any, your password is enough, and your family is told to call you too.</p>
          <ul className="rows my-4 empty:hidden">{phones.filter((p) => p.keyAt).map((p) => <li key={String(p._id)} className="flex min-h-14 items-center justify-between gap-4 py-2"><span className="leading-snug"><span className="font-semibold">{phoneName(p)}</span><span className="hint mt-0">AEGIS app, {p.keyBio ? "fingerprint" : "PIN"}. Added {when(p.keyAt)}</span></span><a className="link" href="#phones">Remove below</a></li>)}
            {passkeys.map((k) => <li key={String(k._id)} className="flex min-h-14 items-center justify-between gap-4 py-2"><span className="leading-snug"><span className="font-semibold">{k.device}</span><span className="hint mt-0">Added {when(k.get("createdAt"))}</span></span><Sheet label="Remove" title={`Remove ${k.device}?`}><ActionForm action={removePasskey} submit="Remove" closes><input type="hidden" name="id" value={String(k._id)} /><Password /></ActionForm></Sheet></li>)}</ul>
          <Sheet label="Add this device" title="Answer from this device"><p className="mb-5 text-mute">Your device checks your fingerprint or face. We never see it.</p><PasskeySetup /></Sheet></section>
        <section id="phones" className="scroll-mt-6"><h2>Phones with the AEGIS app</h2>
          {phones.length ? <ul className="rows mt-4">{phones.map((p) => <li key={String(p._id)} className="flex min-h-16 items-center justify-between gap-4 py-2"><span className="leading-snug"><span className="font-semibold">{phoneName(p)}</span><span className="hint mt-0">{!p.admin ? "SOS can't lock it. Turn that on in the app" : !p.secure ? "Has no screen lock. Set a PIN on it" : "SOS can lock it"}. Last seen {when(p.lastSeen)}</span></span>
            <Sheet label="Remove" title={`Remove ${phoneName(p)}?`}><p className="mb-5 text-mute">It can no longer answer your family, and SOS can&apos;t lock it.</p><ActionForm action={removePhone} submit="Remove" closes><input type="hidden" name="id" value={String(p._id)} /><Password /></ActionForm></Sheet></li>)}</ul>
            : <p className="mt-2">None yet. This needs the AEGIS app for Android. Open it on the phone, sign in, then tap Set up this phone.</p>}</section>
        <section id="codes" className="scroll-mt-6"><h2>Rescue codes</h2><p className="mt-2 mb-4">{user.rescueCodes.length} of 8 left. They get you back in without your phone or SIM. Making new ones cancels the old ones.</p>
          <div className="max-w-md print:max-w-none"><ActionForm action={renewRescueCodes} submit="Make new codes" look="btn-plain"><Password /></ActionForm></div></section>
        <section><h2>Two-step sign-in</h2>{user.totpEnc ? <p className="mt-2">On. You need your authenticator app or a rescue code to sign in.</p> : <><p className="mt-2 mb-4">Adds a code from an app on your phone. Keep your rescue codes on paper first, because they replace the app if the phone is stolen.</p><TwoStep /></>}</section>
        <section id="activity" className="scroll-mt-6"><h2>Everything that happened</h2><p className="mt-2">Includes every time an official opened your report or document. Shows the latest 200.</p>
          <ul className="rows mt-4 max-h-96 overflow-y-auto" tabIndex={0} aria-label="Account history">{events.map((e) => <li key={String(e._id)} className="py-3 leading-snug"><span className="font-semibold">{e.actor}</span>: {e.text}<span className="hint mt-0">{when(e.at)}</span></li>)}</ul></section>
        <section><h2>Delete my account</h2><p className="mt-2 mb-4">Deletes your documents, links, SIM details and reports, including ones you sent to a desk. A log of official actions stays, without your name. <Link className="link" href="/privacy">What we store</Link></p>
          <div className="max-w-md"><ActionForm action={deleteAccount} submit="Delete everything" look="btn-plain" confirm="This can't be undone. Delete your account?"><Password /></ActionForm></div></section>
      </div>
    </Page>
  );
}
