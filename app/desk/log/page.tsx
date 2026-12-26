import { Page } from "@/components/bits";
import { requireOfficial } from "@/lib/auth";
import { when } from "@/lib/labels";
import { Event } from "@/lib/models";

export default async function Log() {
  await requireOfficial("triage");
  const events = await Event.find({ official: true }).sort({ at: -1 }).limit(200);
  return <Page title="Access log" intro="What officials opened or changed. It can't be edited here, and citizens see the entries about themselves.">
    <ul className="rows">{events.map((e) => <li key={String(e._id)} className="grid gap-x-4 py-3 leading-snug sm:grid-cols-[12rem_12rem_1fr]"><span className="text-mute">{when(e.at)}</span><span className="font-semibold">{e.actor}</span><span>{e.text}</span></li>)}</ul></Page>;
}
