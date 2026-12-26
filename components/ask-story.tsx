"use client";
import { useEffect, useRef, useState } from "react";
import { Scene, type SceneRef } from "./scene";

type Step = "message" | "asking" | "no" | "yes" | "paid";
const SAY: Record<Step, [string, string]> = {
  message: ["Your sister Asha works abroad. This came from her real account.", "Would you pay?"],
  asking: ["The question goes to her own phone, outside the chat.", "Asking Asha…"],
  no: ["A thief had her account, but not her finger. Everyone in the family is warned at once.", "Rs 50,000 saved."],
  yes: ["She pressed yes with her fingerprint, for this amount only.", "Now you can send it."],
  paid: ["Asha never wrote it. Her account was hacked, and the thief wants more.", "Rs 50,000 is gone."],
};

/** The whole product in one choice. Nothing here is real or sent. */
export function AskStory({ answer = "no" }: { answer?: "no" | "yes" }) {
  const [step, setStep] = useState<Step>("message");
  const scene = useRef<SceneRef>(null), timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const go = (s: Step) => { clearTimeout(timer.current); setStep(s); scene.current?.show(s); if (s === "asking") timer.current = setTimeout(() => go(answer), 2900); };
  useEffect(() => () => clearTimeout(timer.current), []);
  const [text, head] = SAY[step];
  return <div className="flex h-full flex-col">
    <Scene ref={scene} name="ask" start="message" label="Two phones. One shows a message asking for Rs 50,000. The other belongs to the person it claims to be from." className="h-[21rem] w-full sm:h-[28rem] lg:h-auto lg:min-h-[30rem] lg:flex-1" />
    <div className="min-h-44 px-5 pb-6 sm:px-8" aria-live="polite"><div key={step} className="step-in"><p className={`text-2xl leading-tight font-semibold ${step === "paid" ? "text-alarm" : ""}`}>{head}</p><p className="mt-1 max-w-md leading-snug text-mute">{text}</p></div>
      <div className="mt-4 flex min-h-12 flex-wrap gap-2">{step === "message" ? <><button type="button" className="btn" onClick={() => go("asking")}>Ask Asha</button><button type="button" className="btn btn-plain" onClick={() => go("paid")}>Send Rs 50,000</button></>
        : step !== "asking" && <button type="button" className={`btn ${step === "paid" ? "" : "btn-plain"}`} onClick={() => go("message")}>{step === "paid" ? "Go back and ask" : "Play it again"}</button>}</div></div>
  </div>;
}
