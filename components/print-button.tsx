"use client";
import { useSyncExternalStore } from "react";

const never = () => () => {};
/** The Android app can't print, so the button isn't shown there. */
export function PrintButton({ label }: { label: string }) {
  const app = useSyncExternalStore(never, () => navigator.userAgent.includes("AegisApp/"), () => false);
  return app ? null : <button type="button" className="btn btn-plain no-print" onClick={() => window.print()}>{label}</button>;
}
