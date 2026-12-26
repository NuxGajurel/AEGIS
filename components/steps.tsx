"use client";
import { startTransition, useActionState, useRef, useState, type ReactNode } from "react";
import { markStep } from "@/app/actions/citizen";

export type RunStep = { key: string; en: string; ne: string; body: ReactNode; note?: string; done?: string };

/** One step on screen at a time. The bar jumps anywhere. With `incident`, progress is saved. */
export function StepRunner({ steps, incident, locked }: { steps: RunStep[]; incident?: string; locked?: boolean }) {
  const [ticked, setTicked] = useState<string[]>([]);
  const isDone = (s: RunStep) => Boolean(s.done) || ticked.includes(s.key);
  const [at, show] = useState(() => Math.max(0, steps.findIndex((s) => !s.done)));
  const top = useRef<HTMLDivElement>(null);
  const setAt = (to: number | ((i: number) => number)) => { show(to); if (top.current!.getBoundingClientRect().top < 0) top.current!.scrollIntoView(); };
  const left = steps.filter((s) => !isDone(s)).length;
  const next = () => setAt((i) => { const n = steps.findIndex((s, j) => j > i && !isDone(s)); return n >= 0 ? n : Math.min(i + 1, steps.length - 1); });

  return (
    <div ref={top} className="scroll-mt-4 lg:grid lg:grid-cols-[17rem_1fr] lg:gap-x-14 print:block"><div>
      <nav aria-label="Steps" className="no-print flex gap-1 lg:block lg:divide-y lg:divide-line lg:border-t-2 lg:border-ink">{steps.map((s, i) => (
        <button key={s.key} type="button" onClick={() => setAt(i)} aria-current={i === at ? "step" : undefined} aria-label={`${s.en}${isDone(s) ? ", done" : ""}`} className={`flex min-h-11 flex-1 items-center justify-center border pt-1 font-semibold lg:w-full lg:justify-start lg:gap-3 lg:border-0 lg:px-2 lg:text-left ${i === at ? "border-stamp bg-stamp text-white" : isDone(s) ? "border-done text-done hover:bg-wash" : "border-line hover:bg-wash"}`}>
          <span className="lg:w-4">{isDone(s) ? "✓" : i + 1}</span><span className="hidden leading-tight lg:inline">{s.en}</span></button>))}</nav>
      <p className="no-print pt-1 text-mute" aria-live="polite">{left === 0 ? "Every step is done." : `${left} step${left === 1 ? "" : "s"} left`}</p></div><div>
      {steps.map((s, i) => (
        <section key={s.key} data-step hidden={i !== at} className="step-in pt-3 lg:pt-0">
          <h2 className="sm:text-[2.125rem]!">{s.en}</h2>
          <p className="mt-1 text-xl text-mute" lang="ne">{s.ne}</p>
          {s.done && <p className="mt-3 font-semibold text-done">{s.done}</p>}
          <div className="mt-5">{s.body}</div>
          {!locked && <div className="no-print mt-7">{incident
            ? <SaveStep incident={incident} step={s} next={next} />
            : <div className="flex flex-wrap gap-2"><button type="button" className="btn btn-alarm" onClick={() => { setTicked((t) => (t.includes(s.key) ? t : [...t, s.key])); next(); }}>{i === steps.length - 1 ? "Done" : "Done, next"}</button>{i < steps.length - 1 && <button type="button" className="btn btn-plain" onClick={() => setAt(i + 1)}>Skip for now</button>}</div>}</div>}
        </section>))}
    </div></div>
  );
}

function SaveStep({ incident, step, next }: { incident: string; step: RunStep; next: () => void }) {
  const [state, run, pending] = useActionState(async (prev: Awaited<ReturnType<typeof markStep>>, form: FormData) => {
    const r = await markStep(prev, form);
    if (r?.ok && !form.get("undo")) next();
    return r;
  }, null);
  return (
    <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); const d = new FormData(e.currentTarget); startTransition(() => run(d)); }}>
      <input type="hidden" name="ref" value={incident} /><input type="hidden" name="key" value={step.key} />
      {step.done ? <input type="hidden" name="undo" value="on" /> : step.note && <label className="block max-w-md"><span className="label">{step.note}</span><input className="field" name="note" maxLength={200} placeholder="Optional" /></label>}
      <div className="flex flex-wrap gap-2"><button className={`btn ${step.done ? "btn-plain" : "btn-alarm"}`} disabled={pending}>{pending ? "Saving…" : step.done ? "Mark as not done" : "Done, next"}</button>
        <button type="button" className="btn btn-plain" onClick={next}>{step.done ? "Next" : "Skip for now"}</button></div>
      {state?.error && <p role="alert" className="font-semibold text-alarm">{state.error}</p>}
    </form>
  );
}

/** Switches between things that are alternatives, like the two mobile operators. */
export function Choice({ label, options, start }: { label: string; options: { key: string; name: string; body: ReactNode }[]; start?: string }) {
  const [on, setOn] = useState(start ?? options[0].key);
  return <div><div role="group" aria-label={label} className="no-print tabs max-w-xl">{options.map((o) => <button key={o.key} type="button" aria-pressed={on === o.key} onClick={() => setOn(o.key)} className="tab">{o.name}</button>)}</div>
    {options.map((o) => <div key={o.key} hidden={on !== o.key} className="mt-4">{o.body}</div>)}</div>;
}
