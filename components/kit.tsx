"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Scene, type SceneRef } from "./scene";
import { SheetBody } from "./sheet";

export type KitItem = { key: string; name: string; why: string; title: string; done: boolean; body: ReactNode };

/** What you'd need after a theft, laid out in 3D. An empty place is something still missing. */
export function Kit({ items }: { items: KitItem[] }) {
  const [open, setOpen] = useState<string | null>(null);
  const scene = useRef<SceneRef>(null);
  const state = JSON.stringify(Object.fromEntries(items.map((i) => [i.key, i.done])));
  useEffect(() => { scene.current?.saved(JSON.parse(state)); }, [state]);
  // What's left to do comes first. What's saved needs only its name.
  const order = [...items.filter((i) => !i.done), ...items.filter((i) => i.done)];
  return <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr] lg:gap-10">
    <Scene ref={scene} name="kit" start={state} onPick={setOpen} label="Your phone and the things you need if it is stolen, laid out flat" className="aspect-[2/1] w-full self-start lg:aspect-[8/5]" />
    <ul className="ledger self-start" onPointerLeave={() => scene.current?.lift(null)}>{order.map((i) => (
      <li key={i.key}><button type="button" onClick={() => setOpen(i.key)} onPointerEnter={(e) => { if (e.pointerType === "mouse") scene.current?.lift(i.key); }} onFocus={() => scene.current?.lift(i.key)} onBlur={() => scene.current?.lift(null)} className={`flex w-full items-center justify-between gap-4 text-left transition-colors hover:bg-wash ${i.done ? "min-h-12" : "min-h-18 py-2"}`}>
        <span className="pt-1 leading-tight"><span className="font-semibold">{i.name}</span>{!i.done && <span className="block text-[0.9375rem] text-mute">{i.why}</span>}</span>
        {i.done ? <span className="shrink-0 pt-1 text-mute">Saved</span> : <span className="shrink-0 rounded-[4px] bg-ink px-4 pt-2 pb-1 font-semibold text-white">Add</span>}</button></li>))}</ul>
    {items.map((i) => <SheetBody key={i.key} open={open === i.key} onClose={() => setOpen(null)} title={i.title}>{i.body}</SheetBody>)}
  </div>;
}
