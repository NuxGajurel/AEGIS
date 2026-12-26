"use client";
import { useActionState, useEffect, useRef, useState, useSyncExternalStore, startTransition, type ReactNode } from "react";
import type { State } from "@/lib/form";
import { useCloseSheet } from "./sheet";

type Props = {
  action: (state: State, form: FormData) => Promise<State>;
  children?: ReactNode;
  submit: string;
  busy?: string;
  look?: string;
  className?: string;
  /** Second press needed, for anything that can't be undone. */
  confirm?: string;
  /** Clear the fields after it works, for "add another" forms. */
  clear?: boolean;
  /** Close the surrounding sheet once it works. */
  closes?: boolean;
  /** Shown once it works, in place of the form. */
  after?: ReactNode;
};

export function ActionForm({ action, children, submit, busy = "Working…", look = "", className = "space-y-4", confirm, clear, closes, after }: Props) {
  const [state, run, pending] = useActionState(action, null);
  const [sure, setSure] = useState(false);
  const closeSheet = useCloseSheet();
  const form = useRef<HTMLFormElement>(null);
  const message = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!state) return;
    if (clear && state.ok) form.current?.reset();
    if (state.error || state.codes) message.current?.focus();
    if (closes && state.ok) { const t = setTimeout(() => closeSheet?.(), 650); return () => clearTimeout(t); }
  // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per answer, not when the sheet re-renders
  }, [state]);

  const finished = Boolean(state?.codes || state?.image || (after && state?.ok));
  return (
    <div>
      {!finished && (
        <form
          ref={form} action={run} className={className}
          // Submitting by hand keeps what was typed when something needs fixing.
          onSubmit={(e) => {
            e.preventDefault();
            if (confirm && !sure) return setSure(true);
            const data = new FormData(e.currentTarget);
            setSure(false);
            startTransition(() => run(data));
          }}
        >
          {children}
          {state?.ask === "code" && (
            <label className="block"><span className="label">Code from your authenticator app</span>
              <input name="code" className="field" autoComplete="one-time-code" autoFocus required maxLength={20} />
              <span className="hint">Lost that phone? Type one of your rescue codes instead.</span></label>
          )}
          {confirm && sure && <p className="font-semibold text-alarm">{confirm}</p>}
          <div className="flex flex-wrap gap-2">
            <button className={`btn ${look} ${sure ? "btn-alarm no-underline! text-white! px-6!" : ""}`} disabled={pending}>{pending ? busy : sure ? `Yes, ${submit.charAt(0).toLowerCase()}${submit.slice(1)}` : submit}</button>
            {sure && <button type="button" className="btn btn-plain" onClick={() => setSure(false)}>Cancel</button>}
          </div>
        </form>
      )}
      <div ref={message} tabIndex={-1} aria-live="polite" className="outline-none">
        {state?.error && <p className="mt-3 font-semibold text-alarm">{state.error}</p>}
        {state?.ok && <p className="mt-3 font-semibold text-done">{state.ok}</p>}
        {state?.codes && <RescueCodes codes={state.codes} />}
        {state?.link && <ShareLink path={state.link} />}
        {state?.code && (
          <div className="mt-4 box p-5">
            <p className="text-5xl font-bold tracking-wider">{state.code}</p>
            {state.expires && <p className="hint">Read this to the official at the counter. It works once, until {state.expires}.</p>}
          </div>
        )}
        {state?.image && (
          <figure>
            {/* eslint-disable-next-line @next/next/no-img-element -- decrypted per request, must never be cached or optimised */}
            <img src={state.image} alt="Shared copy of the document" className="w-full" />
            <figcaption className="mt-4 space-y-1">{state.lines?.map((l, i) => <p key={l} className={i ? "" : "text-xl font-bold"}>{l}</p>)}</figcaption>
          </figure>
        )}
        {after && state?.ok && after}
      </div>
    </div>
  );
}

export function ShareLink({ path }: { path: string }) {
  const [said, setSaid] = useState("");
  const full = useSyncExternalStore(() => () => {}, () => window.location.origin, () => "") + path;
  return (
    <div className="mt-3 box p-5">
      <p className="font-mono text-sm break-all">{full}</p>
      {path.startsWith("/f/") && <a className="btn mt-3 mr-2" target="_blank" rel="noreferrer" href={`https://wa.me/?text=${encodeURIComponent(`If you ever get a message from me asking for money, check here first:\n${full}`)}`}>Send on WhatsApp</a>}
      <button type="button" className={`btn mt-3 ${path.startsWith("/f/") ? "btn-plain" : ""}`} onClick={() => navigator.clipboard.writeText(full).then(() => setSaid("Copied"), () => setSaid("Copy it by hand"))}>{said || "Copy link"}</button>
    </div>
  );
}

function RescueCodes({ codes }: { codes: string[] }) {
  return (
    <div className="mt-4">
      <h2>Write these rescue codes on paper</h2>
      <p className="mt-2">If your phone is stolen, codes sent by SMS go to the thief. These don&apos;t. Keep the paper at home, or give a copy to someone you trust. Each code works once.</p>
      <ol className="my-4 grid max-w-md grid-cols-2 gap-x-6 gap-y-2 border-2 border-dashed border-ink p-5 font-mono text-lg font-bold">
        {codes.map((c) => <li key={c}>{c}</li>)}
      </ol>
      <p className="hint mb-4">You won&apos;t see them again after you leave this page.</p>
      <div className="flex flex-wrap gap-2 print:hidden">
        <button type="button" className="btn btn-plain" onClick={() => window.print()}>Print</button>
        <a className="btn" href="/home">I&apos;ve written them down</a>
      </div>
    </div>
  );
}
