"use client";
import { useRef, useState } from "react";

/** Text the person can edit, then copy. */
export function CopyText({ text, label }: { text: string; label: string }) {
  const box = useRef<HTMLTextAreaElement>(null);
  const [said, setSaid] = useState("Copy");
  return <><textarea ref={box} aria-label={label} className="field text-[0.9375rem]!" rows={14} defaultValue={text} />
    <button type="button" className="btn mt-3" onClick={() => navigator.clipboard.writeText(box.current!.value).then(() => setSaid("Copied"), () => { box.current!.select(); setSaid("Selected. Copy it by hand"); })}>{said}</button></>;
}
