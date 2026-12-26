"use client";
import { useEffect, useRef, useState } from "react";
import { checkPhoto, type PhotoCheck } from "@/lib/photo-check";
import { HoldButton } from "./hold-button";
import { paper } from "./paper";
import { Scene, type SceneRef } from "./scene";

/** Hold SOS and watch the lock screen change from what a thief can read to what SOS does. */
export function HoldToLock() {
  const [done, setDone] = useState(false);
  const scene = useRef<SceneRef>(null);
  const move = (v: number) => scene.current?.progress(v);
  return (
    <div className="mat relative flex h-full flex-col lg:min-h-[42rem]">
      <div className="relative h-[25rem] sm:h-[30rem] lg:h-auto lg:flex-1"><Scene ref={scene} name="theft" start="0" label="A stolen phone. Its lock screen shows bank and password codes anyone can read." className="absolute inset-0 size-full" /></div>
      <div className="flex min-h-40 items-center gap-5 px-5 pt-2 pb-6 sm:px-10">
        {done ? <button type="button" className="btn btn-plain border-white! text-ink" onClick={() => { setDone(false); move(0); }}>Try again</button>
          : <HoldButton label="Hold SOS to try it" className="size-28! bg-alarm text-white" ms={2600} onProgress={move} onDone={() => setDone(true)}><span className="text-2xl">SOS</span></HoldButton>}
        <p className="max-w-xs leading-snug" aria-live="polite">{done ? "The first two happen at once. The last two are requests: only your operator and bank can act on them." : "This is what a thief reads without unlocking anything. Hold SOS to see what changes."}</p>
      </div>
    </div>
  );
}

const STEPS = [
  { key: "code", title: "You show a code.", text: "Nobody can open your documents without it.", next: "Let them compare" },
  { key: "compare", title: "They compare.", text: "You, the paper, and the photo you saved.", next: "Stamp it" },
  { key: "seen", title: "Checked by a person.", text: "Anyone you share it with can see that the original was seen.", next: "Start over" },
];

export function CounterDemo() {
  const [i, setI] = useState(0);
  const scene = useRef<SceneRef>(null);
  const go = (n: number) => { setI(n); scene.current?.show(STEPS[n].key); };
  return (
    <div>
      <Scene ref={scene} name="counter" start="code" label="A citizen and an official at a counter with a document, a phone and a stamp" className="mat h-72 w-full sm:h-96" />
      <div className="flex min-h-28 items-center justify-between gap-4" aria-live="polite">
        <div key={i} className="step-in"><h3 className="text-xl!">{STEPS[i].title}</h3><p className="text-mute">{STEPS[i].text}</p></div>
        <button type="button" className={`btn shrink-0 ${i === 2 ? "btn-plain" : ""}`} onClick={() => go((i + 1) % 3)}>{STEPS[i].next}</button>
      </div>
    </div>
  );
}

export function CounterStory() {
  return (
    <section className="wrap grid gap-8 py-16 sm:py-24 lg:grid-cols-[1fr_1.5fr] lg:gap-14">
      <div><h2 className="sm:text-[2.125rem]!">Offices still check you in person</h2>
        <p className="mt-3 text-mute">AEGIS works around that visit. It doesn&apos;t replace it.</p>
        <dl className="ledger mt-6">{[["Before", "A theft at night can’t wait for an office to open. SOS works at any hour."], ["At the counter", "The official compares you, the original and your saved photo."], ["Afterwards", "That photo carries a stamp saying the original was seen."]].map(([a, b]) => <div key={a} className="grid grid-cols-[8rem_1fr] gap-x-3 py-3.5"><dt className="font-semibold">{a}</dt><dd>{b}</dd></div>)}</dl></div>
      <CounterDemo />
    </section>
  );
}

const W = 1056, H = 744;

/** Runs the real photo check on a sample, live, as the slider moves. */
export function FocusDemo() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [blur, setBlur] = useState(70);
  const [check, setCheck] = useState<PhotoCheck | null>(null);

  useEffect(() => {
    let gone = false;
    void document.fonts.ready.then(() => {
      const el = canvas.current;
      if (gone || !el) return;
      const c = el.getContext("2d", { willReadFrequently: true })!;
      const sharp = document.createElement("canvas"); sharp.width = W; sharp.height = H;
      const s = sharp.getContext("2d")!; s.scale(W / 880, H / 620); paper(s, 880, 620, getComputedStyle(document.body).fontFamily);
      // Shrink and stretch: blurs the same way in every browser.
      const k = 1 / (1 + (blur / 100) ** 2 * 11), small = document.createElement("canvas");
      small.width = Math.round(W * k); small.height = Math.round(H * k);
      const m = small.getContext("2d")!; m.imageSmoothingQuality = "high"; m.drawImage(sharp, 0, 0, small.width, small.height);
      c.imageSmoothingQuality = "high"; c.drawImage(small, 0, 0, W, H);
      const { data } = c.getImageData(0, 0, W, H), gray = new Uint8Array(W * H);
      for (let i = 0; i < gray.length; i++) gray[i] = 0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2];
      setCheck(checkPhoto(gray, W, H));
    });
    return () => { gone = true; };
  }, [blur]);

  const bad = check?.problems.includes("blurred") ?? true;
  return (
    <section className="border-t border-line"><div className="wrap grid items-center gap-8 py-16 sm:py-24 lg:grid-cols-[1.5fr_1fr] lg:gap-14">
      <div className="relative overflow-hidden border border-ink">
        <canvas ref={canvas} width={W} height={H} role="img" aria-label="A sample certificate going in and out of focus" className="block w-full" />
        <div aria-hidden className="absolute inset-0 grid grid-cols-6 grid-rows-4">{check?.tiles.map((x, i) => <span key={i} className={`transition-colors duration-200 ${x === "blurred" ? "bg-alarm/40" : ""}`} />)}</div>
      </div>
      <div className="order-first lg:order-none">
        <h2 className="sm:text-[2.125rem]!">Check the photo before the trip</h2>
        <p className={`mt-3 text-lg font-semibold ${bad ? "text-alarm" : "text-done"}`} aria-live="polite">{bad ? "Too blurred to read" : "Clear enough to read"}</p>
        <label className="mt-6 block"><span className="font-semibold">Drag to focus</span>
          <input type="range" className="focus-slider mt-1" min={0} max={100} value={100 - blur} onChange={(e) => setBlur(100 - Number(e.target.value))} /></label>
        <p className="mt-3 text-mute">This is the check your own photos get. It tests whether a photo can be read. Only a person can say it&apos;s genuine.</p>
      </div>
    </div></section>
  );
}
