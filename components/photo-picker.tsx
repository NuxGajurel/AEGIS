"use client";
import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { addDocument } from "@/app/actions/citizen";
import { DOC_KINDS, PROBLEMS } from "@/lib/labels";
import { CHECK_SIZE, checkPhoto, type PhotoCheck } from "@/lib/photo-check";

type Source = ImageBitmap | HTMLVideoElement;
type Shot = { url: string; blob: Blob; check: PhotoCheck };

function draw(source: Source, max: number, canvas = document.createElement("canvas")) {
  const w = "videoWidth" in source ? source.videoWidth : source.width, h = "videoHeight" in source ? source.videoHeight : source.height;
  const k = Math.min(1, max / Math.max(w, h));
  canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
  const c = canvas.getContext("2d", { willReadFrequently: true })!;
  c.fillStyle = "#fff"; c.fillRect(0, 0, canvas.width, canvas.height);
  c.imageSmoothingQuality = "high"; c.drawImage(source, 0, 0, canvas.width, canvas.height);
  return { canvas, c };
}
function judge(source: Source, canvas?: HTMLCanvasElement) {
  const { canvas: el, c } = draw(source, CHECK_SIZE, canvas), { data } = c.getImageData(0, 0, el.width, el.height);
  const gray = new Uint8Array(el.width * el.height);
  for (let i = 0; i < gray.length; i++) gray[i] = 0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2];
  return checkPhoto(gray, el.width, el.height);
}
async function take(source: Source): Promise<Shot> {
  const check = judge(source);
  // Redrawing also drops the location most phones store inside photos, before upload.
  const blob = await new Promise<Blob>((ok, no) => draw(source, 2200).canvas.toBlob((b) => (b ? ok(b) : no(new Error("encode"))), "image/jpeg", 0.88));
  return { blob, check, url: URL.createObjectURL(blob) };
}

const LIVE: Record<string, string> = { blurred: "Hold still", glare: "Tilt away from the light", dark: "Find more light", small: "This camera isn't sharp enough", empty: "Point at the document" };

/** The camera with the readability check running on what it sees. */
function Camera({ onShot, onFail, onClose }: { onShot: (s: Shot) => void; onFail: () => void; onClose: () => void }) {
  const video = useRef<HTMLVideoElement>(null), box = useRef<HTMLDialogElement>(null);
  const [check, setCheck] = useState<PhotoCheck | null>(null);
  const fail = useRef(onFail);
  useEffect(() => { fail.current = onFail; });
  useEffect(() => {
    let stream: MediaStream | undefined, timer = 0, gone = false;
    const scratch = document.createElement("canvas"), el = video.current!;
    box.current?.showModal();
    navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: "environment", width: { ideal: 2560 }, height: { ideal: 1440 } } }).then(async (s) => {
      if (gone) return s.getTracks().forEach((t) => t.stop());
      stream = s; el.srcObject = s; await el.play();
      const look = () => { if (gone) return; const began = performance.now(); if (el.videoWidth) setCheck(judge(el, scratch)); timer = window.setTimeout(look, Math.max(250, (performance.now() - began) * 3)); };
      look();
    }).catch(() => { if (!gone) fail.current(); });
    return () => { gone = true; clearTimeout(timer); stream?.getTracks().forEach((t) => t.stop()); };
  }, []);
  const ok = check?.readable ?? false;
  return (
    <dialog ref={box} onCancel={onClose} aria-label="Camera" className="m-0 h-dvh max-h-none w-full max-w-none bg-black p-0 text-white">
      <div className="relative flex h-full flex-col">
        <video ref={video} playsInline muted className="min-h-0 flex-1 object-contain" />
        <div aria-hidden className={`pointer-events-none absolute inset-x-3 top-3 bottom-44 border-4 transition-colors duration-300 ${ok ? "border-[#3ddc97]" : "border-white/40"}`} />
        <p aria-live="polite" className={`absolute top-8 left-1/2 -translate-x-1/2 rounded-full px-5 pt-2.5 pb-1.5 text-lg font-bold whitespace-nowrap ${ok ? "bg-[#3ddc97] text-ink" : "bg-black/70"}`}>{!check ? "Starting camera…" : ok ? "Clear. Take it" : LIVE[check.problems[0]]}</p>
        <div className="flex h-40 shrink-0 items-center justify-between px-8">
          <button type="button" className="min-h-12 w-20 text-left font-semibold" onClick={onClose}>Cancel</button>
          <button type="button" aria-label="Take the photo" disabled={!check} onClick={() => void take(video.current!).then(onShot, onFail)} className={`size-20 rounded-full border-[6px] bg-white bg-clip-padding p-1 transition active:scale-90 disabled:opacity-40 ${ok ? "border-[#3ddc97]" : "border-white/40"}`} />
          <span className="w-20" />
        </div>
      </div>
    </dialog>
  );
}

export function PhotoPicker() {
  const [shot, setShot] = useState<Shot | null>(null);
  const [live, setLive] = useState(false);
  const [note, setNote] = useState("");
  const [state, run, saving] = useActionState(addDocument, null);
  const file = useRef<HTMLInputElement>(null);
  const url = shot?.url;
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);

  async function pick(f: File | undefined) {
    if (!f) return;
    setNote("");
    try { const b = await createImageBitmap(f, { imageOrientation: "from-image" }); setShot(await take(b)); b.close(); }
    catch { setShot(null); setNote("That file couldn't be opened as a photo. Use a JPEG, PNG or WebP picture."); }
  }
  const camera = () => { setNote(""); if (navigator.mediaDevices) setLive(true); else file.current?.click(); };

  return <>
    {live && <Camera onClose={() => setLive(false)} onShot={(s) => { setShot(s); setLive(false); }} onFail={() => { setLive(false); setNote("The camera didn't open. Allow it in your browser, or choose a photo instead."); }} />}
    <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-label="Choose a photo" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ""; }} />
    {!shot ? (
      <div className="flex flex-wrap gap-2"><button type="button" className="btn" onClick={camera}>Open camera</button><button type="button" className="btn btn-plain" onClick={() => file.current?.click()}>Choose a photo</button></div>
    ) : (
      <form className="grid gap-8 lg:grid-cols-[1.4fr_1fr]" onSubmit={(e) => { e.preventDefault(); const d = new FormData(e.currentTarget); d.set("photo", shot.blob, "photo.jpg"); startTransition(() => run(d)); }}>
        <div className="step-in relative self-start overflow-hidden">
          {/* eslint-disable-next-line @next/next/no-img-element -- local preview, not uploaded yet */}
          <img src={shot.url} alt="Your photo" className="block w-full" />
          <div aria-hidden className="absolute inset-0 grid grid-cols-6 grid-rows-4">{shot.check.tiles.map((t, i) => <span key={i} className={t === "blurred" ? "bg-alarm/40" : ""} />)}</div>
        </div>
        <div className="space-y-6">
          <div aria-live="polite">{shot.check.readable ? <h2 className="text-done">Clear and readable</h2> : <><h2 className="text-alarm">Take it again</h2>{shot.check.problems.map((p) => <p key={p} className="mt-2">{PROBLEMS[p]}</p>)}</>}</div>
          <fieldset><legend className="label">What is it?</legend><div className="flex flex-wrap gap-2">{Object.entries(DOC_KINDS).map(([k, v]) => <label key={k} className="chip"><input type="radio" name="kind" value={k} required className="sr-only" />{v.en}</label>)}</div></fieldset>
          <div className="flex flex-wrap gap-2"><button className={`btn ${shot.check.readable ? "" : "btn-plain"}`} disabled={saving}>{saving ? "Encrypting…" : shot.check.readable ? "Save" : "Save anyway"}</button><button type="button" className="btn btn-plain" onClick={() => { setShot(null); camera(); }}>Retake</button></div>
          {!shot.check.readable && <p className="hint">An unclear copy can&apos;t be used at a counter.</p>}
          {state?.error && <p role="alert" className="font-semibold text-alarm">{state.error}</p>}
        </div>
      </form>)}
    {note && <p role="alert" className="mt-4 font-semibold text-alarm">{note}</p>}
  </>;
}
