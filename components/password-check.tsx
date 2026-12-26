"use client";
import { useState } from "react";

/** Hashes the password here, asks for every leaked hash that starts the same way, and compares here. */
export function PasswordCheck() {
  const [said, setSaid] = useState<{ bad?: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  async function check(form: HTMLFormElement) {
    const word = String(new FormData(form).get("word") ?? "");
    if (!word) return;
    setBusy(true);
    try {
      const bytes = new Uint8Array(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(word)));
      const hash = [...bytes].map((b) => b.toString(16).padStart(2, "0")).join("").toUpperCase();
      const r = await fetch(`/api/leaked?p=${hash.slice(0, 5)}`);
      if (!r.ok) throw new Error();
      const n = ((await r.json()) as Record<string, number>)[hash.slice(5)];
      setSaid(n ? { bad: true, text: `Leaked. It appears ${n.toLocaleString("en")} time${n === 1 ? "" : "s"} in stolen lists. Change it everywhere you use it.` } : { text: "Not found in known leaks." });
      form.reset();
    } catch { setSaid({ text: "The check isn't available right now. Try again later." }); }
    setBusy(false);
  }
  return <form className="max-w-md" onSubmit={(e) => { e.preventDefault(); void check(e.currentTarget); }}>
    <label className="block"><span className="label">A password you use</span><input className="field" type="password" name="word" autoComplete="off" required maxLength={200} onChange={() => setSaid(null)} /></label>
    <p className="hint">It stays on this device. Only five characters of its scrambled form are sent, which match hundreds of other passwords.</p>
    <button className="btn mt-3" disabled={busy}>{busy ? "Checking…" : "Check it"}</button>
    <p aria-live="polite" className={`mt-3 font-semibold ${said?.bad ? "text-alarm" : ""}`}>{said?.text}</p>
  </form>;
}
