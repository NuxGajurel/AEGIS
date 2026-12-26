"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Press and hold. The ring shows how far along it is, and letting go backs out, so an
 * important action can't happen by a stray tap. Keyboards and screen readers just press it.
 */
export function HoldButton({ children, label, onDone, onProgress, ms = 1500, className = "", disabled }: {
  children: ReactNode; label: string; onDone: () => void; onProgress?: (t: number) => void; ms?: number; className?: string; disabled?: boolean;
}) {
  const [t, setT] = useState(0);
  const run = useRef({ raf: 0, held: false, t: 0, last: 0 });
  useEffect(() => { const r = run.current; return () => cancelAnimationFrame(r.raf); }, []);

  function tick(now: number) {
    const r = run.current, d = (now - r.last) / ms;
    r.last = now;
    r.t = Math.min(1, Math.max(0, r.t + (r.held ? d : -d * 2.5)));
    setT(r.t); onProgress?.(r.t);
    if (r.t >= 1) { r.held = false; r.raf = 0; if (navigator.userActivation?.hasBeenActive) navigator.vibrate?.(40); onDone(); return; }
    r.raf = r.held || r.t > 0 ? requestAnimationFrame(tick) : 0;
  }
  const start = () => { const r = run.current; if (disabled || r.t >= 1) return; r.held = true; if (!r.raf) { r.last = performance.now(); r.raf = requestAnimationFrame(tick); } };
  const stop = () => { run.current.held = false; };

  return (
    <button type="button" aria-label={label} disabled={disabled}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); start(); }}
      onPointerUp={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => { if (e.detail === 0 && !disabled && run.current.t < 1) { run.current.t = 1; setT(1); onProgress?.(1); onDone(); } }}
      className={`relative flex size-36 shrink-0 touch-none items-center justify-center rounded-full text-center leading-tight font-bold transition-transform select-none [-webkit-touch-callout:none] ${t > 0 && t < 1 ? "scale-95" : ""} ${className}`}>
      <svg viewBox="0 0 100 100" aria-hidden className="absolute inset-0 -rotate-90">
        <circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" strokeWidth="3" opacity="0.25" />
        <circle cx="50" cy="50" r="46" fill="none" stroke="currentColor" strokeWidth="6" pathLength="1" strokeDasharray={`${t} 1`} opacity={t > 0 ? 1 : 0} />
      </svg>
      <span className="relative px-5 pt-1 text-lg">{children}</span>
    </button>
  );
}
