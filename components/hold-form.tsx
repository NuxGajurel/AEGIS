"use client";
import { startTransition, useActionState, useRef, type ReactNode } from "react";
import type { State } from "@/lib/form";
import { HoldButton } from "./hold-button";

/** A form sent by holding the big button. */
export function HoldForm({ action, label, children }: { action: (s: State, f: FormData) => Promise<State>; label: string; children?: ReactNode }) {
  const [state, run, pending] = useActionState(action, null);
  const form = useRef<HTMLFormElement>(null);
  return (
    <form ref={form} action={run} className="space-y-8">
      {children}
      <HoldButton label={label} disabled={pending || Boolean(state?.ok)} className="size-56! bg-white text-ink" onDone={() => { const d = new FormData(form.current!); startTransition(() => run(d)); }}>
        <span className="block text-6xl leading-none tracking-tight">{pending ? "…" : "SOS"}</span><span className="block pt-1 text-lg">{pending ? "Sending" : "Hold"}</span></HoldButton>
      {state?.error && <p role="alert" className="text-lg font-semibold">{state.error}</p>}
    </form>
  );
}
