"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Scene, type SceneRef } from "./scene";
import { SheetBody } from "./sheet";

export type KitItem = { key: string; name: string; why: string; title: string; done: boolean; body: ReactNode };

/** What you'd need after a theft, laid out on the mat. An empty place is something still missing. */
export function Kit({ items }: { items: KitItem[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const scene = useRef<SceneRef>(null);
  const state = JSON.stringify(Object.fromEntries(items.map((i) => [i.key, i.done])));
  useEffect(() => { scene.current?.saved(JSON.parse(state)); }, [state]);
  return <div className="grid gap-6 lg:grid-cols-[1.35fr_1fr] lg:gap-10">
    <Scene ref={scene} name="kit" start={state} onPick={setOpen} label="Your phone and the things you need if it is stolen, laid out on a mat" className="mat aspect-[8/5] w-full self-start lg:aspect-[7/5]" />
    <ul className="ledger self-start">{items.map((i) => (
      <li key={i.key}><button type="button" onClick={() => setOpen(i.key)} className="flex min-h-16 w-full items-center justify-between gap-4 py-2 text-left hover:bg-wash">
        <span className="pt-1 leading-tight"><span className="font-semibold">{i.name}</span><span className="block text-[0.9375rem] text-mute">{i.why}</span></span>
        <span className={`shrink-0 pt-1 font-semibold ${i.done ? "text-done" : "text-stamp underline decoration-1 underline-offset-4"}`}>{i.done ? "Saved" : "Add"}</span></button></li>))}</ul>
    {items.map((i) => <SheetBody key={i.key} open={open === i.key} onClose={() => setOpen(null)} title={i.title}>{i.body}</SheetBody>)}
  </div>;
}
