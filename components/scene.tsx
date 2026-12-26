"use client";
import { useEffect, useImperativeHandle, useRef, useState, type Ref } from "react";
import type { Handle, SceneName } from "./stage";

export type SceneRef = Pick<Handle, "show" | "progress" | "saved" | "lift">;

/** Loads the 3D code only when the scene is near the screen. Without WebGL it leaves a gap-free page. */
export function Scene({ name, label, start = "", className, onPick, ref }: { name: SceneName; label: string; start?: string; className: string; onPick?: (key: string) => void; ref?: Ref<SceneRef> }) {
  const [status, setStatus] = useState<"ready" | "none">("ready");
  const canvas = useRef<HTMLCanvasElement>(null);
  const handle = useRef<Handle | null>(null);
  const last = useRef(start);
  const pick = useRef(onPick);
  useEffect(() => { pick.current = onPick; });
  useImperativeHandle(ref, () => ({
    show: (m) => { last.current = m; handle.current?.show(m); },
    progress: (t) => { last.current = String(t); handle.current?.progress(t); },
    saved: (s) => { last.current = JSON.stringify(s); handle.current?.saved(s); },
    lift: (k) => handle.current?.lift(k),
  }), []);
  const picks = Boolean(onPick);

  useEffect(() => {
    const el = canvas.current!;
    let gone = false;
    const near = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      near.disconnect();
      Promise.all([import("./stage"), document.fonts.ready])
        .then(([m]) => { if (!gone) { handle.current = m.mountScene(el, name, last.current, picks ? (k) => pick.current?.(k) : undefined); } })
        .catch(() => { if (!gone) setStatus("none"); });
    }, { rootMargin: "200px" });
    near.observe(el);
    return () => { gone = true; near.disconnect(); handle.current?.dispose(); handle.current = null; };
  }, [name, picks]);

  return <canvas ref={canvas} role="img" aria-label={label} hidden={status === "none"}
    className={`touch-pan-y cursor-grab active:cursor-grabbing ${className}`} />;
}
