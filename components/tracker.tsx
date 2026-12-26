import type { ReactNode } from "react";

export type Track = { state: "done" | "waiting" | "you"; title: string; text?: ReactNode; action?: ReactNode };

const LOOK = { done: ["Done", "text-done"], waiting: ["Waiting", "text-mute"], you: ["Your turn", "text-alarm"] } as const;

/** What SOS set in motion, and where each part stands. */
export function Tracker({ items }: { items: Track[] }) {
  return <ul className="ledger">{items.map((t) => (
    <li key={t.title} className="grid grid-cols-[5.5rem_1fr] gap-x-3 py-3.5">
      <span className={`pt-1 font-semibold ${LOOK[t.state][1]}`}>{LOOK[t.state][0]}</span>
      <div className="min-w-0 pt-1"><p className="leading-snug font-semibold">{t.title}</p>{t.text && <div className="leading-snug text-mute">{t.text}</div>}{t.action && <div className="mt-3 flex flex-wrap gap-2">{t.action}</div>}</div>
    </li>))}</ul>;
}
