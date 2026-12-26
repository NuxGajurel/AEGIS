"use client";
import { useEffect, useState } from "react";
import { saveMemberPush, saveOwnerPush } from "@/app/actions/family";

/** Turns on notifications in this browser. Hidden where they can't work or are already on. */
export function Bell({ vapid, token, words }: { vapid: string; token?: string; words: { ask: string; on: string; no: string } }) {
  const [state, setState] = useState<"" | "ask" | "busy" | "on" | "no">("");
  const save = async (sub: PushSubscription) => (token ? saveMemberPush(token, sub.toJSON()) : saveOwnerPush(sub.toJSON()));
  useEffect(() => {
    if (!("serviceWorker" in navigator && "PushManager" in window)) return;
    void navigator.serviceWorker.register("/sw.js").then((r) => r.pushManager.getSubscription()).then((s) => setState(Notification.permission === "denied" ? "no" : s ? "on" : "ask")).catch(() => {});
  }, []);
  const turnOn = async () => {
    setState("busy");
    try {
      const r = await navigator.serviceWorker.ready;
      const sub = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: vapid });
      setState((await save(sub)) ? "on" : "no");
    } catch { setState("no"); }
  };
  if (!state) return null;
  if (state === "on") return <p className="text-mute" role="status">{words.on}</p>;
  if (state === "no") return <p className="text-mute" role="status">{words.no}</p>;
  return <button type="button" className="btn btn-plain" disabled={state === "busy"} onClick={turnOn}>{words.ask}</button>;
}
