"use client";
import { useRef, useState } from "react";
import { Scene, type SceneRef } from "./scene";

const MODES = [["right", "Right", "Flat, close, straight above."], ["blur", "Shaky", "Rest your elbows on the table."], ["glare", "Glare", "Turn the flash off and tilt away from the lamp."], ["far", "Too far", "Move in until the edges nearly touch the frame."]];

export function PhotoGuide() {
  const [i, setI] = useState(0);
  const scene = useRef<SceneRef>(null);
  return <div>
    <Scene ref={scene} name="photo" start="right" label="A phone held above a document" className="mat h-64 w-full sm:h-88" />
    <div role="group" aria-label="How to hold the phone" className="tabs">{MODES.map(([k, name], n) => <button key={k} type="button" aria-pressed={n === i} onClick={() => { setI(n); scene.current?.show(k); }} className="tab">{name}</button>)}</div>
    <p key={i} className="step-in mt-3 text-lg" aria-live="polite">{MODES[i][2]}</p>
  </div>;
}
