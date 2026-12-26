"use client";
import { useEffect, useRef } from "react";

/** Carries the message over from the scam check, so nobody types it twice. */
export function DetailField() {
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { try { const t = sessionStorage.getItem("aegis-message"); if (t && box.current && !box.current.value) { box.current.value = `The message said:\n${t}`; sessionStorage.removeItem("aegis-message"); } } catch { /* private mode */ } }, []);
  return <textarea ref={box} name="detail" className="field" rows={5} maxLength={1500} placeholder="Optional. Only you see this until you send it." />;
}
