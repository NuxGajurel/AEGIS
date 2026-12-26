"use client";
import Link from "next/link";
import { useEffect, useState } from "react";

type Known = { name: string; path: string };
const KEY = "aegis-family", AMOUNT = "aegis-amount";
const read = (): Known[] => { try { const v = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(v) ? v.filter((x) => typeof x?.name === "string" && /^\/f\/[\w-]{43}$/.test(x?.path)) : []; } catch { return []; } };

/** Remembers on this phone only whose link this is, so a checked message can lead straight to the question. */
export function Remember({ name, path }: Known) {
  useEffect(() => { try { localStorage.setItem(KEY, JSON.stringify([{ name, path }, ...read().filter((x) => x.path !== path)].slice(0, 6))); } catch { /* private mode */ } }, [name, path]);
  return null;
}

/** After checking a message: ask the person it claims to be from. */
export function AskInstead({ message }: { message: string }) {
  const [known, setKnown] = useState<Known[]>([]);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- only the browser knows this
  useEffect(() => { setKnown(read()); }, []);
  if (!known.length) return null;
  const found = message.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 0x966)).match(/(?:rs\.?|npr|रु\.?|रू\.?)\s*([\d,]{3,12})|\b(\d{1,3}(?:,\d{2,3})+|\d{4,7})\b/i);
  const amount = (found?.[1] ?? found?.[2] ?? "").replace(/,/g, "");
  return <div className="mb-5 border border-ink px-5 pt-4 pb-5"><h3>Does it say it&apos;s from someone you know?</h3><div className="mt-3 flex flex-wrap gap-2">{known.map((k) => <Link key={k.path} className="btn" href={k.path} onClick={() => { try { sessionStorage.setItem(AMOUNT, amount); } catch { /* private mode */ } }}>Ask {k.name}</Link>)}</div></div>;
}

export function AmountField({ label }: { label: string }) {
  const [value, setValue] = useState("");
  // eslint-disable-next-line react-hooks/set-state-in-effect -- left there by the message check
  useEffect(() => { try { const v = sessionStorage.getItem(AMOUNT); if (v && /^\d{1,9}$/.test(v)) setValue(v); sessionStorage.removeItem(AMOUNT); } catch { /* private mode */ } }, []);
  return <label className="block"><span className="label">{label}</span><span className="relative block"><span aria-hidden className="absolute inset-y-0 left-3 flex items-center pt-1 text-2xl text-mute">Rs</span><input className="field min-h-16! pl-12! text-2xl! font-semibold" name="amount" inputMode="numeric" autoComplete="off" maxLength={14} value={value} onChange={(e) => setValue(e.target.value)} /></span></label>;
}
