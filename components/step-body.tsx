import type { ReactNode } from "react";
import { CHECKED_ON, CONTACTS, type Contact } from "@/lib/contacts";
import type { Step } from "@/lib/playbook";
import { Calls } from "./bits";
import { Choice } from "./steps";

const OPERATOR = { ntc: "NTC", ncell: "Ncell" } as const;

/** With an operator saved, only that one's advice shows. Otherwise the person picks. */
export function StepBody({ step, operator, children }: { step: Step; operator?: string | null; children?: ReactNode }) {
  const mine = (o: keyof typeof OPERATOR) => step.how.filter((h) => !h.startsWith(OPERATOR[o === "ntc" ? "ncell" : "ntc"]));
  const list = (how: string[]) => <ul className="max-w-xl space-y-2.5 text-lg leading-snug">{how.map((h) => <li key={h} className="flex gap-3"><span aria-hidden className="mt-2.5 h-0.5 w-3 shrink-0 bg-ink" />{h}</li>)}</ul>;
  const calls = (c: Contact[]) => <div className="mb-6 max-w-md"><Calls contacts={c} checked={CHECKED_ON} /></div>;
  const splits = step.how.some((h) => h.startsWith("NTC")) && step.how.some((h) => h.startsWith("Ncell"));
  const block = (o: keyof typeof OPERATOR) => <>{step.key === "sim" && calls(CONTACTS[o])}{list(mine(o))}</>;
  return <>
    <p className="mb-5 max-w-xl text-lg text-mute">{step.why}</p>
    {!splits ? <>{step.contacts && calls(step.contacts)}{list(step.how)}</>
      : operator === "ntc" || operator === "ncell" ? block(operator)
        : <Choice label="Your mobile operator" options={[{ key: "ntc", name: "NTC", body: block("ntc") }, { key: "ncell", name: "Ncell", body: block("ncell") }]} />}
    {step.links && <p className="no-print mt-5 flex flex-wrap gap-2">{step.links.map((l) => <a key={l.href} className="btn btn-plain" href={l.href} target="_blank" rel="noopener noreferrer">{l.label}</a>)}</p>}
    {children}
  </>;
}
