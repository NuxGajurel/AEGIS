import { notFound } from "next/navigation";
import { confirmBlock, updateIncident } from "@/app/actions/desk";
import { ActionForm } from "@/components/action-form";
import { Page } from "@/components/bits";
import { Sheet } from "@/components/sheet";
import { record, requireOfficial } from "@/lib/auth";
import { unseal } from "@/lib/crypto";
import { scope } from "@/lib/desk";
import { CATEGORIES, DEPARTMENTS, OPERATORS, STATUS, when, type Department } from "@/lib/labels";
import { Incident } from "@/lib/models";
import { stepsFor } from "@/lib/playbook";

// What each desk does once it has accepted a report.
const JOB: Record<Department, string[]> = {
  triage: ["Call the contact. Confirm by voice that it is real.", "Watch the SIM and bank requests on this page.", "If money or identity was used, assign it to the cyber crime desk."],
  police: ["Call the contact and take the details.", "Ask for the IMEI and purchase bill.", "Register the complaint and write its number in a note."],
  documents: ["Confirm which document is affected.", "Tell the citizen how to replace or flag it."],
  telecom: ["Verify the owner in your own system.", "Block the SIM there, then record it here."],
  bank: ["Verify the owner in your own system.", "Freeze the accounts there, then record it here."],
};
const STAGES = ["submitted", "in_review", "action_taken", "closed"] as const;

export default async function DeskIncident({ params }: PageProps<"/desk/incidents/[ref]">) {
  const { ref } = await params;
  const { user, department } = await requireOfficial();
  const incident = await Incident.findOne({ $and: [{ ref }, scope(department)] });
  if (!incident) notFound();
  await record({ user, subjectId: incident.userId, action: "desk.viewed", text: `Read report ${incident.ref} at ${DEPARTMENTS[department]}` });
  const at = `incident:${incident._id}`;
  const assigned = department === "triage" || incident.department === department;
  const done = new Set(incident.steps.filter((s) => s.doneAt).map((s) => s.key));
  const stage = STAGES.indexOf(incident.status as (typeof STAGES)[number]);
  const move = (status: string, label: string, look = "") => <ActionForm action={updateIncident} submit={label} look={look}><input type="hidden" name="ref" value={ref} /><input type="hidden" name="status" value={status} /></ActionForm>;
  const record_ = (label: string) => <div className="mt-4"><p className="mb-3">Do it in your own system first. This only records it.</p><ActionForm action={confirmBlock} submit={label}><input type="hidden" name="ref" value={ref} /><label className="block"><span className="label">Your reference number</span><input className="field bg-white!" name="operatorRef" required minLength={3} maxLength={40} /></label></ActionForm></div>;
  return (
    <Page title={CATEGORIES[incident.category]} intro={`${incident.ref}, sent ${when(incident.submittedAt)}. ${STATUS[incident.status]}.`} back={{ href: "/desk", label: "reports" }}>
      <ol className="mb-8 grid grid-cols-4 gap-1.5">{["Received", "Accepted", "Acted", "Closed"].map((s, i) => <li key={s} aria-current={i === stage ? "step" : undefined}><span className={`block h-2 rounded-full ${i <= stage ? "bg-ink" : "bg-line"}`} /><span className={`mt-1.5 block ${i === stage ? "font-semibold" : "text-mute"}`}>{s}</span></li>)}</ol>
      {assigned && stage < 3 && <section className="mb-10 box p-6">
        {stage === 0 ? <><h2>Someone is waiting</h2><p className="mt-1 mb-4">Accept it so they know a person has it.</p>{move("in_review", "Accept", "btn-alarm")}</>
          : stage === 1 ? <><h2>Do this now</h2><ol className="mt-3 mb-5 list-inside list-decimal space-y-1.5 text-lg">{JOB[department].map((j) => <li key={j}>{j}</li>)}</ol>{move("action_taken", "We've acted")}</>
            : <><h2>Finished?</h2><p className="mt-1 mb-4">Check with the citizen before you close it.</p>{move("closed", "Close report")}</>}
      </section>}
      <div className="grid gap-10 lg:grid-cols-2">
        <div className="space-y-8">
          {assigned && <section><h2>Citizen</h2><dl className="mt-2 grid grid-cols-[6rem_1fr] gap-y-1"><dt className="text-mute">Name</dt><dd>{unseal(incident.nameEnc, `${at}:name`)}</dd><dt className="text-mute">Contact</dt><dd className="break-words">{unseal(incident.contactEnc, `${at}:contact`)}</dd></dl>
            <p className="hint">The citizen can see that you opened this report.</p></section>}
          {assigned && incident.detailEnc && <section><h2>What happened</h2><p className="mt-2 whitespace-pre-line">{unseal(incident.detailEnc, `${at}:detail`)}</p></section>}
          {incident.sim?.requestedAt && <section className="box p-5"><h2>SIM block request</h2>
            {department === "telecom" ? <><p className="mt-2 text-xl font-bold">{unseal(incident.sim.numberEnc, `${at}:sim`)}</p><p className="text-mute">{OPERATORS[incident.sim.operator!]}</p></> : <p className="mt-2 text-mute">Only the mobile operator desk sees the number.</p>}
            {incident.sim.confirmedAt ? <p className="mt-2 font-semibold text-done">Recorded as blocked {when(incident.sim.confirmedAt)}. Reference {incident.sim.operatorRef}.</p>
              : department === "telecom" && incident.status !== "closed" && record_("Record as blocked")}</section>}
          {incident.money?.requestedAt && <section className="box p-5"><h2>Bank and wallet freeze</h2>
            {department === "bank" ? <><p className="mt-2 text-mute">Account holder</p><p className="text-xl font-bold">{unseal(incident.nameEnc, `${at}:name`)}</p><p className="mt-2 whitespace-pre-line">{unseal(incident.money.listEnc, `${at}:money`)}</p></> : <p className="mt-2 text-mute">Only the bank and wallet desk sees the accounts.</p>}
            {incident.money.confirmedAt ? <p className="mt-2 font-semibold text-done">Recorded as frozen {when(incident.money.confirmedAt)}. Reference {incident.money.operatorRef}.</p>
              : department === "bank" && incident.status !== "closed" && record_("Record as frozen")}</section>}
          <section><h2>Steps the citizen has done</h2><ul className="mt-2">{stepsFor(incident.category, incident.steps.map((s) => s.key)).map((s) => <li key={s.key} className={done.has(s.key) ? "" : "text-mute"}>{done.has(s.key) ? "Done" : "Not yet"}: {s.en}</li>)}</ul></section>
        </div>
        <div className="space-y-8">
          {assigned && <Sheet label={department === "triage" ? "Assign or add a note" : "Add a note"} title="Update this report"><ActionForm action={updateIncident} submit="Save update"><input type="hidden" name="ref" value={ref} />
            {department === "triage" && <label className="block"><span className="label">Assigned desk</span><select name="department" className="field" defaultValue={incident.department}>{Object.entries(DEPARTMENTS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>}
            <fieldset><legend className="label">Status</legend><div className="flex flex-wrap gap-2">{["submitted", "in_review", "action_taken", "closed"].map((k) => <label key={k} className="chip"><input type="radio" name="status" value={k} defaultChecked={k === incident.status} className="sr-only" />{STATUS[k]}</label>)}</div></fieldset>
            <label className="block"><span className="label">Note (optional)</span><textarea name="note" className="field" rows={3} maxLength={500} /></label>
            <label className="flex items-center gap-3"><input type="checkbox" name="internal" className="size-5 accent-stamp" />Internal note, hidden from the citizen</label></ActionForm></Sheet>}
          <section><h2>History</h2><ol className="rows mt-3">{incident.history.filter((h) => !h.internal || assigned).toReversed().map((h, i) => <li key={i} className="py-3 leading-snug"><span className="font-semibold">{h.by === "You" ? "Citizen" : h.by}</span>: {h.text}{h.internal && <span className="font-semibold text-warn"> (internal)</span>}<span className="hint mt-0">{when(h.at)}</span></li>)}</ol></section>
        </div>
      </div>
    </Page>
  );
}
