"use client";
import { startAuthentication, startRegistration } from "@simplewebauthn/browser";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { answerFinish, answerStart, passkeyFinish, passkeyStart } from "@/app/actions/family";

const FAILED = "That was cancelled or didn't work. Try again.";

/** Says yes with the fingerprint, face or PIN of this device. */
export function PasskeyYes({ askId }: { askId: string }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const router = useRouter();
  const go = async () => {
    setBusy(true); setError("");
    try {
      const s = await answerStart(askId);
      const r = s.options ? await answerFinish(askId, await startAuthentication({ optionsJSON: s.options })) : s;
      if (r.error) setError(r.error); else router.refresh();
    } catch { setError(FAILED); }
    setBusy(false);
  };
  return <div><button type="button" className="btn btn-plain" disabled={busy} onClick={go}>{busy ? "Waiting for your fingerprint…" : "Yes, it was me"}</button>{error && <p role="alert" className="mt-3 font-semibold text-alarm">{error}</p>}</div>;
}

/** Sets this device up to answer. */
export function PasskeySetup() {
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [done, setDone] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const router = useRouter();
  const go = async () => {
    setBusy(true); setError("");
    try {
      const s = await passkeyStart(String(new FormData(form.current!).get("password")));
      const r = s.options ? await passkeyFinish(await startRegistration({ optionsJSON: s.options })) : s;
      if (r.error) setError(r.error); else { setDone(true); router.refresh(); }
    } catch { setError(FAILED); }
    setBusy(false);
  };
  if (done) return <p role="status" className="text-lg font-semibold">Done. Only you can say yes now.</p>;
  return <form ref={form} className="space-y-4" onSubmit={(e) => { e.preventDefault(); void go(); }}>
    <label className="block"><span className="label">Your AEGIS password</span><input className="field" name="password" type="password" autoComplete="current-password" required maxLength={200} /></label>
    <button className="btn" disabled={busy}>{busy ? "Follow your device…" : "Use my fingerprint or face"}</button>
    {error && <p role="alert" className="font-semibold text-alarm">{error}</p>}
  </form>;
}
