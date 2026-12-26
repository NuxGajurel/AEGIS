import type { Metadata } from "next";
import { startIncident } from "@/app/actions/citizen";
import { ActionForm } from "@/components/action-form";
import { Page } from "@/components/bits";
import { requireCitizen } from "@/lib/auth";
import { CATEGORIES } from "@/lib/labels";

export const metadata: Metadata = { title: "Report a problem" };

export default async function Report() {
  await requireCitizen();
  return <Page title="What happened?" back={{ href: "/home", label: "home" }}>
    <div className="max-w-xl"><ActionForm action={startIncident} submit="Start" busy="Starting…" className="space-y-8">
      <fieldset className="space-y-2"><legend className="sr-only">What happened?</legend>{Object.entries(CATEGORIES).filter(([k]) => k !== "stolen_phone").map(([k, v]) => <label key={k} className="chip min-h-14! w-full px-6! text-lg"><input type="radio" name="category" value={k} required className="sr-only" />{v}</label>)}</fieldset>
      <label className="block"><span className="label">What do you know so far?</span><textarea name="detail" className="field" rows={4} maxLength={1500} placeholder="Optional. Only you see this until you send it." /></label>
      <p className="text-mute">This also signs out your other devices and ends every shared link.</p>
    </ActionForm></div></Page>;
}
