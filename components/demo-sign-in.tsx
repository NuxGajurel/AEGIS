"use client";
import { startTransition, useActionState, useState } from "react";
import { signIn } from "@/app/actions/auth";

export function DemoSignIn({ people, password, next }: { people: { email: string; name: string; role: string }[]; password: string; next: string }) {
  const [state, run, pending] = useActionState(signIn, null);
  const [who, setWho] = useState("");
  return (
    <section>
      <h2>Demo accounts</h2><p className="mt-1 text-mute">Tap one to sign in. The people are fictional.</p>
      <ul className="ledger mt-4">{people.map((p) => <li key={p.email}><button type="button" disabled={pending} onClick={() => { setWho(p.email); const d = new FormData(); d.set("email", p.email); d.set("password", password); d.set("next", next); startTransition(() => run(d)); }}
        className="flex min-h-14 w-full items-center justify-between gap-4 pt-1 text-left hover:bg-wash disabled:opacity-50"><span><span className="font-semibold">{p.role}</span><span className="block text-[0.9375rem] leading-tight text-mute">{p.email}</span></span><span aria-hidden className="font-semibold">{pending && who === p.email ? "…" : "→"}</span></button></li>)}</ul>
      <p className="mt-3 text-[0.9375rem]">Password for all of them: <strong className="select-all">{password}</strong></p>
      {state?.error && <p role="alert" className="mt-2 font-semibold text-alarm">{state.error}</p>}
    </section>
  );
}
