"use client";
import { useRef, useState } from "react";
import { HoldButton } from "./hold-button";
import { Scene, type SceneRef } from "./scene";

const SAVE = [["person", "Trusted person", "They get a link that presses SOS for you."], ["sim", "SIM", "The code on the paper it came with, and whose ID it's under."], ["phone", "Phone", "Dial *#06# and save the number it shows."], ["money", "Bank", "Which banks and wallets to freeze."], ["email", "Email", "The one that resets your other passwords."], ["documents", "ID", "A clear photo of your citizenship."], ["codes", "Rescue codes", "Write them on paper. They get you in without your phone."]];

/** Tap each thing to save it, the way the home page works. */
export function TryKit() {
  const [saved, setSaved] = useState<string[]>([]);
  const [last, setLast] = useState("");
  const scene = useRef<SceneRef>(null);
  const start = JSON.stringify(Object.fromEntries(SAVE.map(([k]) => [k, false])));
  const add = (k: string) => { const next = saved.includes(k) ? saved : [...saved, k]; setSaved(next); setLast(k); scene.current?.saved(Object.fromEntries(SAVE.map(([x]) => [x, next.includes(x)]))); };
  return <div>
    <Scene ref={scene} name="kit" start={start} onPick={add} label="A mat with places for a phone, SIM, bank card, email, ID, rescue codes and a trusted person" className="mat aspect-[8/5] w-full sm:aspect-[2/1]" />
    <div className="mt-4 flex flex-wrap gap-2">{SAVE.map(([k, name]) => <button key={k} type="button" aria-pressed={saved.includes(k)} onClick={() => add(k)} className={`chip ${saved.includes(k) ? "border-line! text-done" : ""}`}>{saved.includes(k) ? "✓" : "+"} {name}</button>)}</div>
    <p className="mt-4 min-h-14 text-lg" aria-live="polite">{last ? <span key={last} className="step-in block">{SAVE.find(([k]) => k === last)![2]}</span> : "Tap one to save it."}</p>
  </div>;
}

const WHO = [
  { k: "trusted", name: "Trusted person", sees: "Your first name, the stolen number, and which steps are done.", does: ["Taps “I'm helping”. You see it at once.", "Warns the family not to send money.", "Calls the operator, then lends you their phone."] },
  { k: "desk", name: "Coordination desk", sees: "Your name, the report, and your trusted person's number.", does: ["Accepts it, so you know a person has it.", "Calls to confirm it's real.", "Follows it until it's closed, or passes it to the cyber crime desk."] },
  { k: "telecom", name: "Mobile operator", sees: "Only the SIM number. Not who you are.", does: ["Checks the owner in its own system.", "Blocks the SIM there.", "Records a reference, and your step ticks itself."] },
  { k: "bank", name: "Bank and wallets", sees: "Your name and the accounts you saved. Never a password.", does: ["Checks the owner in its own system.", "Freezes the accounts there.", "Records a reference, and your step ticks itself."] },
];

/** Hold SOS, then look at it from each receiver's side. */
export function TrySos() {
  const [sent, setSent] = useState(false);
  const [who, setWho] = useState(0);
  const scene = useRef<SceneRef>(null);
  const pick = (i: number) => { setWho(i); scene.current?.show(WHO[i].k); };
  const w = WHO[who];
  return <div>
    <Scene ref={scene} name="sos" start="ready" label="A phone with an SOS button, and four slips of paper, each showing what one receiver sees" className="mat h-72 w-full sm:h-[26rem]" />
    {!sent ? <div className="flex min-h-72 items-center gap-5"><HoldButton label="Hold SOS to try it" className="bg-alarm text-white" onDone={() => { setSent(true); scene.current?.show("sent"); setTimeout(() => pick(0), 1700); }}><span className="text-4xl">SOS</span></HoldButton><p className="text-lg">Hold it. Nothing real is sent from this page.</p></div>
      : <div className="min-h-72">
        <div role="group" aria-label="Who receives it" className="tabs">{WHO.map((x, i) => <button key={x.k} type="button" aria-pressed={i === who} onClick={() => pick(i)} className="tab">{x.name}</button>)}</div>
        <div key={who} className="step-in mt-5 max-w-2xl" aria-live="polite"><p className="text-lg"><span className="font-semibold">They see: </span>{w.sees}</p>
          <ol className="mt-3 list-inside list-decimal space-y-1.5 text-lg">{w.does.map((d) => <li key={d}>{d}</li>)}</ol></div>
      </div>}
  </div>;
}
