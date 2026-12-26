import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { askOwner, helperDone, helperReply, helperSos } from "@/app/actions/sos";
import { ActionForm } from "@/components/action-form";
import { Calls, Wordmark } from "@/components/bits";
import { HoldForm } from "@/components/hold-form";
import { Live } from "@/components/live";
import { Tracker, type Track } from "@/components/tracker";
import { nameOf } from "@/lib/auth";
import { unseal } from "@/lib/crypto";
import { CHECKED_ON, CONTACTS } from "@/lib/contacts";
import { OPERATORS, when } from "@/lib/labels";
import { openSos, ownerOf } from "@/lib/sos";

export const metadata: Metadata = { title: "Trusted person", robots: { index: false }, referrer: "no-referrer" };

// Opened by someone with no account. It never shows documents, accounts or security codes.
export default async function Helper({ params }: PageProps<"/c/[token]">) {
  const { token } = await params;
  await headers();
  const user = await ownerOf(token);
  const top = <header className="wrap pt-4"><Wordmark /></header>;
  if (!user) return <>{top}<main id="main" className="wrap flex-1 pt-10 pb-20"><h1>This link no longer works</h1><p className="mt-3 max-w-md text-lg text-mute">Ask the person who gave it to you for a new one. If their phone was stolen, <Link className="link" href="/emergency">see what to do first</Link>.</p></main></>;
  const name = nameOf(user).split(" ")[0], incident = await openSos(user._id);
  const hidden = <input type="hidden" name="token" value={token} />;

  // eslint-disable-next-line react-hooks/purity -- rendered per request on the server
  const ask = user.ask?.at && Date.now() - user.ask.at.getTime() < 86_400_000 ? user.ask : null;
  if (!incident) return (<><Live />
    <main id="main" className="flex flex-1 flex-col bg-alarm text-white"><div className="wrap flex flex-1 flex-col justify-between gap-8 pt-10 pb-12">
      <div><h1 className="sm:text-6xl!">Was {name}&apos;s phone stolen?</h1>
        <p className="mt-4 max-w-md text-lg">Hold SOS. It signs the thief out, ends shared documents and tells the desks {name} agreed to. You won&apos;t see {name}&apos;s documents.</p>
        <p className="mt-3 max-w-md text-lg font-semibold">Hear it from {name} first, by voice. A message can come from the thief.</p></div>
      <HoldForm action={helperSos} label={`Hold for SOS: ${name}'s phone was stolen`}>{hidden}</HoldForm>
    </div></main>
    <section className="wrap py-12"><div className="max-w-xl"><h2>Did {name} message you for money?</h2>
      {ask?.answer === "no" ? <p className="mt-3 bg-alarm px-5 pt-4 pb-3 text-lg font-semibold text-white" role="status">It isn&apos;t {name}. Don&apos;t send anything. Block the sender.</p>
        : ask?.answer === "yes" ? <p className="mt-3 border border-ink px-5 pt-4 pb-3 text-lg" role="status"><strong>{name} says yes</strong>, confirmed with their password {when(ask.answeredAt)}. For a large amount, hear their voice too.</p>
          : ask ? <p className="mt-3 bg-ink px-5 pt-4 pb-3 text-lg text-white" role="status"><strong>No answer yet.</strong> Don&apos;t send anything. Asked {when(ask.at)}. This page updates by itself.</p>
            : <p className="mt-2 text-lg text-mute">Accounts get hacked and copied. Ask through AEGIS, where only {name} can answer.</p>}
      <div className="mt-4 flex flex-wrap items-start gap-2">{(!ask || ask.answeredAt) && <ActionForm action={askOwner} submit={ask ? "Ask again" : `Ask ${name}`}>{hidden}</ActionForm>}<Link className="btn btn-plain" href="/check">Check the message</Link></div></div></section></>
  );

  const c = `incident:${incident._id}`, operator = incident.sim?.operator, done = (k: string) => incident.steps.find((s) => s.key === k)?.doneAt;
  const tick = (step: string, label: string) => <ActionForm action={helperDone} submit={label}>{hidden}<input type="hidden" name="step" value={step} /></ActionForm>;
  const items: Track[] = [
    done("social") ? { state: "done", title: "Family warned" }
      : { state: "you", title: "Warn the family", text: `Tell them not to send money to anyone writing from ${name}'s number.`, action: tick("social", "I told them") },
    done("sim") ? { state: "done", title: incident.sim?.confirmedAt ? "SIM recorded as blocked" : "Operator called", text: incident.sim?.confirmedAt ? "Call the number to check it's off." : undefined }
      : { state: "you", title: "Call the operator", text: <>Ask them to block {incident.sim ? <strong className="text-ink">{unseal(incident.sim.numberEnc, `${c}:sim`)}</strong> : "the SIM"}{operator && `, ${OPERATORS[operator]}`}. They may need {name} on the line.{operator !== "other" && <Calls contacts={operator === "ntc" || operator === "ncell" ? CONTACTS[operator] : [...CONTACTS.ntc, ...CONTACTS.ncell]} checked={CHECKED_ON} />}</>, action: tick("sim", "I called them") },
    { state: "you", title: `Lend ${name} your phone`, text: "They can sign in here to do the rest. It signs out after an hour.", action: <Link className="btn btn-plain" href="/sign-in?next=emergency">Let them sign in</Link> },
    incident.status === "private" ? { state: "waiting", title: "Not sent to a desk", text: `${name} has to choose that.` }
      : incident.status === "submitted" ? { state: "waiting", title: "Waiting for the desk", text: "They may call you." }
        : { state: "done", title: "The desk has the report", text: "They may call you." },
  ];
  return <>{top}<Live />
    <main id="main" className="wrap flex-1 pt-8 pb-20"><div className="max-w-lg">
      <h1>{name} needs your help</h1><p className="mt-3 text-lg text-mute">SOS pressed {when(incident.get("createdAt"))}. {name}&apos;s account is locked and shared documents are closed.</p>
      <div className="my-6">{incident.helper?.ackAt ? <p className="font-semibold text-done">{name} can see that you&apos;re helping.</p> : <ActionForm action={helperReply} submit="I'm helping" look="btn-alarm">{hidden}</ActionForm>}</div>
      <Tracker items={items} />
    </div></main></>;
}
