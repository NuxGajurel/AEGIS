import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { closeIncident, showSimCode, submitIncident } from "@/app/actions/citizen";
import { lockPhones } from "@/app/actions/sos";
import { ActionForm } from "@/components/action-form";
import { PrintButton } from "@/components/print-button";
import { Live } from "@/components/live";
import { Sheet } from "@/components/sheet";
import { StepBody } from "@/components/step-body";
import { StepRunner } from "@/components/steps";
import { Tracker, type Track } from "@/components/tracker";
import { CopyText } from "@/components/copy-text";
import { emailOf, nameOf, requireCitizen } from "@/lib/auth";
import { complaint } from "@/lib/complaint";
import { unseal } from "@/lib/crypto";
import { CATEGORIES, OPERATORS, STATUS, when } from "@/lib/labels";
import { Incident } from "@/lib/models";
import { stepsFor } from "@/lib/playbook";
import { lockStates } from "@/lib/phone";
import { planOf } from "@/lib/plan";

export const metadata: Metadata = { title: "Recovery" };

const count = (n: number | null | undefined, one: string) => `${n || "No"} ${one}${n === 1 ? "" : "s"}`;

export default async function IncidentPage({ params }: PageProps<"/incidents/[ref]">) {
  const { ref } = await params;
  const { user, session } = await requireCitizen();
  const incident = await Incident.findOne({ ref, userId: user._id });
  if (!incident) notFound();
  const at = `incident:${incident._id}`;
  const number = unseal(incident.sim?.numberEnc, `${at}:sim`), operator = incident.sim?.operator;
  const saved = user.sims.find((s) => unseal(s.numberEnc, `sim:${s._id}:number`) === number);
  const state = new Map(incident.steps.map((s) => [s.key, s]));
  const closed = incident.status === "closed";
  const accounts = (...kinds: string[]) => user.accounts.filter((a) => kinds.includes(a.kind));
  const box = "mt-6 max-w-md box p-5";

  const extra = (key: string) => {
    if (key === "sim" && number) return <div className={box}><p className="text-mute">Your number</p><p className="text-2xl font-bold">{number}</p><p>{OPERATORS[operator!]}{saved?.registeredWith && `. Registered: ${saved.registeredWith}`}</p>
      {saved?.codeEnc && <div className="no-print"><ActionForm action={showSimCode} submit="Show SIM security code" look="btn-text"><input type="hidden" name="id" value={String(saved._id)} /></ActionForm></div>}</div>;
    const list = key === "money" ? accounts("bank", "wallet") : key === "email" ? accounts("email") : key === "social" ? accounts("social", "government", "other") : [];
    if (list.length) return <div className={box}><p className="text-mute">You saved</p>{list.map((a) => <p key={String(a._id)} className="text-lg font-semibold">{a.name}{a.loginEnc && <span className="font-normal">, {unseal(a.loginEnc, `account:${a._id}:login`)}</span>}</p>)}</div>;
    const phones = key === "police" ? user.devices.filter((d) => d.imeiEnc) : [];
    if (phones.length) return <div className={box}>{phones.map((d) => <p key={String(d._id)}><span className="text-mute">{d.label}, IMEI</span><span className="block text-xl font-bold">{unseal(d.imeiEnc, `device:${d._id}:imei`)}</span></p>)}</div>;
    return null;
  };
  const steps = stepsFor(incident.category, incident.steps.map((s) => s.key)).map((s) => {
    const st = state.get(s.key), note = unseal(st?.noteEnc, `${at}:step:${s.key}`);
    return { key: s.key, en: s.en, ne: s.ne, note: s.note, done: st?.doneAt ? `Done ${when(st.doneAt)}${note && `. ${note}`}` : undefined, body: <StepBody step={s} operator={operator}>{extra(s.key)}</StepBody> };
  });
  const history = <ol className="rows">{incident.history.filter((h) => !h.internal).toReversed().map((h, i) => <li key={i} className="py-3 leading-snug"><span className="font-semibold">{h.by}</span>: {h.text}<span className="hint mt-0">{when(h.at)}</span></li>)}</ol>;

  const plan = planOf(user), sos = incident.category === "stolen_phone";
  // A desk that stays silent is said out loud, so nobody waits for help that isn't coming.
  // eslint-disable-next-line react-hooks/purity -- rendered per request on the server
  const slow = incident.status === "submitted" && Date.now() - incident.submittedAt!.getTime() > 600_000;
  const asked = (b: { requestedAt?: Date | null; confirmedAt?: Date | null } | null | undefined, title: string, done: string): Track[] => !b?.requestedAt ? [] : [b.confirmedAt ? { state: "done", title: done, text: "Call to check it's really off." } : { state: "waiting", title, text: "Not confirmed. Call them too." }];
  const phones = sos && !closed ? await lockStates(user._id, session._id) : [];
  const tracks: Track[] = [
    ...phones.map((p, i) => ({ ...p, action: i === phones.findIndex((x) => x.state !== "waiting") ? <ActionForm action={lockPhones} submit={p.title.endsWith("isn't locked") ? "Lock it" : "Lock it again"} look="btn-plain">{null}</ActionForm> : undefined })),
    ...(incident.auto ? [{ state: "done" as const, title: "AEGIS is locked", text: `${count(incident.auto.sessions, "other device")} signed out. ${count(incident.auto.shares, "shared link")} ended.` }] : []),
    incident.status === "private" ? { state: "you", title: "Not sent to a desk yet", text: "Only you can see this report." }
      : incident.status === "submitted" ? { state: slow ? "you" : "waiting", title: slow ? "No desk has answered" : "Report sent to the desk", text: slow ? "Don't wait for them. Do the steps below yourself." : "Waiting for a person to accept it." }
        : { state: "done", title: incident.status === "in_review" ? "A person at the desk has it" : STATUS[incident.status] },
    ...asked(incident.sim, "SIM block requested", "SIM recorded as blocked"),
    ...asked(incident.money, "Bank and wallet freeze requested", "Accounts recorded as frozen"),
    ...(sos && plan ? [incident.helper?.ackAt ? { state: "done" as const, title: `${plan.name} is helping` } : { state: "you" as const, title: `Tell ${plan.name}`, text: incident.helper?.toldAt ? "We emailed them. A call is faster." : "Ask them to open the AEGIS link you gave them.",
      action: closed ? undefined : <><a className="btn btn-alarm" href={`tel:${plan.phone}`}>Call {plan.name}</a><a className="btn btn-plain" href={`sms:${plan.phone}?body=${encodeURIComponent(`My phone was stolen. Don't send money to anyone using my number. Open the AEGIS link I gave you. ${nameOf(user)}`)}`}>Text</a></> }] : []),
  ];

  return (
    <main id="main" className="wrap flex-1 pt-8 pb-32 md:pb-20">
      <h1 className="sr-only">{CATEGORIES[incident.category]}</h1>
      <div className="hidden print:mb-6 print:block"><p className="text-xl font-bold">{CATEGORIES[incident.category]}, {ref}</p><p>{nameOf(user)}, {emailOf(user)}. Started {when(incident.get("createdAt"))}.</p><p>A personal record made with AEGIS. Not a police report or an official document.</p></div>
      {!closed && <Live />}
      <section className="no-print mb-12 max-w-xl"><h2 className="mb-4 text-[2rem]!">{closed ? "Closed" : sos ? (incident.status === "private" ? "SOS pressed" : "SOS sent") : "Report started"}</h2><Tracker items={tracks} /></section>
      <h2 className="no-print mb-4">What you still need to do</h2>
      <StepRunner steps={steps} incident={ref} locked={closed} />
      {!sos && !closed && <section className="no-print mt-12 max-w-xl"><h2>Your police complaint, written</h2><p className="mt-2 mb-4 text-mute">Fill the empty brackets, then copy it. Nothing is sent for you.</p>
        <CopyText label="Police complaint" text={complaint({ ref, name: nameOf(user), email: emailOf(user), what: CATEGORIES[incident.category], detail: unseal(incident.detailEnc, `${at}:detail`), started: when(incident.get("createdAt")), accounts: accounts("bank", "wallet").map((a) => a.name), done: steps.filter((s) => s.done).map((s) => s.en) })} /></section>}
      {incident.detailEnc && <p className="mt-10 max-w-xl whitespace-pre-line"><span className="text-mute">You wrote: </span>{unseal(incident.detailEnc, `${at}:detail`)}</p>}

      <div className="no-print mt-14 border-t border-line pt-6">
        <p className="mb-4"><strong>{ref}</strong>. {STATUS[incident.status]}.</p>
        <div className="flex flex-wrap gap-2">
          {incident.status === "private" && <Sheet label="Send to a desk" title="Send this report">
            <p className="mb-5 text-mute">They see your name, contact, what happened and which steps are done. Never your documents or notes.</p>
            <ActionForm action={submitIncident} submit="Send report" busy="Sending…"><input type="hidden" name="ref" value={ref} />
              <label className="block"><span className="label">How can they reach you?</span><input className="field" name="contact" required maxLength={100} placeholder="Not the stolen number" /></label>
              {number && <label className="flex items-start gap-3"><input type="checkbox" name="simRequest" className="mt-0.5 size-6 shrink-0 accent-stamp" /><span>Ask the operator desk to block {number}<span className="hint mt-0">Simulated until an operator joins. Call them yourself too.</span></span></label>}
              {accounts("bank", "wallet").length > 0 && <label className="flex items-start gap-3"><input type="checkbox" name="moneyRequest" className="mt-0.5 size-6 shrink-0 accent-stamp" /><span>Ask the bank desk to freeze {accounts("bank", "wallet").map((a) => a.name).join(", ")}<span className="hint mt-0">They see your name, these accounts and their usernames. Simulated too.</span></span></label>}
              <label className="flex items-start gap-3"><input type="checkbox" name="consent" className="mt-0.5 size-6 shrink-0 accent-stamp" required /><span>I agree to share this report</span></label></ActionForm></Sheet>}
          <Sheet label="History" title="What happened so far">{history}</Sheet>
          <PrintButton label="Print" />
          {!closed && <Sheet label="It's over" title="Close this report?"><p className="mb-5 text-lg">Use this when it&apos;s over, or if it was a false alarm. The desks see it as closed.</p><ActionForm action={closeIncident} submit="Close report" closes><input type="hidden" name="ref" value={ref} /></ActionForm></Sheet>}
        </div>
      </div>
      <div className="mt-6 hidden print:block"><h2>History</h2>{history}</div>
    </main>
  );
}
