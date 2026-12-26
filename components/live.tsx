"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/**
 * Fetches fresh data while someone is watching. It stops after ten quiet minutes, so an
 * abandoned screen still gets signed out for being idle.
 */
export function Live({ every = 8000 }: { every?: number }) {
  const router = useRouter();
  useEffect(() => {
    let last = Date.now();
    const touch = () => { last = Date.now(); };
    const t = setInterval(() => { if (document.visibilityState === "visible" && Date.now() - last < 600_000) router.refresh(); }, every);
    const events = ["pointerdown", "keydown", "scroll", "focus"];
    events.forEach((e) => window.addEventListener(e, touch, { passive: true }));
    return () => { clearInterval(t); events.forEach((e) => window.removeEventListener(e, touch)); };
  }, [router, every]);
  return null;
}
