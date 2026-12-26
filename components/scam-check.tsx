"use client";
import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { AskInstead } from "./family-memory";
import { checkMessage, MAX_TEXT, type Verdict } from "@/lib/scam";

const HEAD: Record<Verdict["level"], string> = { scam: "Looks like a scam", careful: "Be careful", code: "This is a one-time code", none: "No known signs of a scam" };

// Written for the demo. The .example addresses can't belong to anyone.
const SAMPLES = [
  ["Fake bank", "Dear customer, your eSewa account will be blocked today. Update your KYC immediately: http://esewa-login.example/verify"],
  ["“It’s me, new number”", "Dai, this is my new number, my phone is broken. Hospital ma chu, urgent 15000 pathaunu na. Pachi dinchu."],
  ["Online job", "Online job! घरमै बसी दिनको रु 5000 कमाउनुहोस्. Simple tasks only, message us on Telegram."],
  ["Parcel", "तपाईंको पार्सल भन्सारमा रोकिएको छ। छुटाउन रु 2,500 शुल्क तिर्नुहोस्।"],
];

/** Reads a message as it's typed or pasted. Everything happens in this browser. */
export function ScamCheck({ report }: { report?: string }) {
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const shown = useDeferredValue(text.trim());
  const v = useMemo(() => (shown.length > 3 ? checkMessage(shown) : null), [shown]);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    void navigator.serviceWorker.register("/sw.js").catch(() => {});
    // A message shared from another app is waiting here. Read it once, then wipe it.
    if ("caches" in window) void caches.open("shared").then(async (c) => { const r = await c.match("/shared-message"); if (r) { await c.delete("/shared-message"); setText((await r.text()).slice(0, MAX_TEXT)); } }).catch(() => {});
  }, []);

  const paste = () => navigator.clipboard?.readText().then((t) => { setText(t.slice(0, MAX_TEXT)); setNote(t ? "" : "Nothing is copied yet."); }, () => setNote("Press and hold in the box to paste."));
  const bad = v?.level === "scam";
  return <div className="grid gap-8 lg:grid-cols-2 lg:gap-14">
    <div>
      <label className="block"><span className="label">The message or link</span>
        <textarea className="field" rows={6} maxLength={MAX_TEXT} value={text} onChange={(e) => setText(e.target.value)} spellCheck={false} autoComplete="off" placeholder="Paste it here. Don't open the link." /></label>
      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-2"><button type="button" className="btn" onClick={paste}>Paste</button>{text && <button type="button" className="btn btn-text" onClick={() => setText("")}>Clear</button>}<span className="text-mute" aria-live="polite">{note}</span></div>
      <p className="hint mt-3">Checked on this device. We never receive it.</p>
      {!text && <><p className="mt-6 font-semibold">Or try one</p>
      <div className="mt-2 flex flex-wrap gap-2">{SAMPLES.map(([name, t]) => <button key={name} type="button" className="chip" onClick={() => setText(t)}>{name}</button>)}</div></>}
    </div>
    <div aria-live="polite" className="lg:min-h-96">{!v ? <p className="border-t-2 border-ink pt-4 text-mute">The answer appears here as soon as you paste.</p> : <div key={v.level} className="step-in">
      <div className={`px-5 pt-5 pb-4 ${bad ? "bg-alarm text-white" : v.level === "none" ? "border border-ink" : "bg-ink text-white"}`}><h2>{HEAD[v.level]}</h2>
        {v.level === "none" && <p className="mt-1 leading-snug">{v.official ? `The link opens ${v.official}'s own site. ` : ""}New tricks appear every week, so this isn&apos;t proof that it&apos;s safe.</p>}
        {v.level === "code" && <p className="mt-1 leading-snug">It opens your account. Anyone who asks you for it is a thief.</p>}</div>
      {v.findings.length > 0 && <ul className="rows border-b border-line">{v.findings.map((f) => <li key={f.key} className="py-3.5"><p className="leading-snug font-semibold">{f.title}</p><p className="leading-snug text-mute">{f.why}</p>{f.quote && <p className="mt-1 font-mono text-sm break-all">{f.quote}</p>}</li>)}</ul>}
      {v.level !== "code" && <div className="mt-5"><AskInstead key={shown} message={shown} /></div>}
      <h3 className="mt-5">Do this</h3><ul className="mt-1 list-inside list-disc">{v.advice.map((a) => <li key={a}>{a}</li>)}</ul>
      {(bad || v.level === "careful") && report && <Link className="btn btn-plain mt-5" href={report} onClick={() => { try { sessionStorage.setItem("aegis-message", shown.slice(0, 1400)); } catch { /* private mode */ } }}>I already clicked or paid</Link>}
    </div>}</div>
  </div>;
}
